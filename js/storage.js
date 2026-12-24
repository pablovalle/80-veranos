// Almacenamiento de historias: modo local (demo) y modo Gist (GitHub Gist privado).
import { decryptToken, verifyPassphrase } from './crypto.js';

const GIST_API = 'https://api.github.com/gists';
const API_HEADERS = {
  Accept: 'application/vnd.github+json',
  'X-GitHub-Api-Version': '2022-11-28',
};

const TOKEN_STORAGE_KEY = '80veranos:gist-token';
const CACHE_STORAGE_KEY = '80veranos:stories-cache';
const LOCAL_STORAGE_KEY = '80veranos:local-stories';
const UNLOCK_STORAGE_KEY = '80veranos:unlocked';

const MEDIA_DB_NAME = '80veranos-media';
const MEDIA_STORE_NAME = 'kv';
const CUSTOM_TRIPS_KEY = 'customTrips';
const CUSTOM_PHOTOS_KEY = 'customPhotos';
const TRIPS_FILENAME = 'viajes.json';
const PHOTOS_FILENAME = 'fotos-extra.json';

const VALID_AUTHORS = ['ella', 'el', 'ambos'];

function getStorage(kind) {
  try {
    return kind === 'session'
      ? globalThis.sessionStorage
      : globalThis.localStorage;
  } catch {
    return null;
  }
}

function readItem(kind, key) {
  const storage = getStorage(kind);
  if (!storage) return null;
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

function writeItem(kind, key, value) {
  const storage = getStorage(kind);
  if (!storage) return;
  try {
    storage.setItem(key, value);
  } catch {
    // Ignorar cuota/almacenamiento restringido.
  }
}

function removeItem(kind, key) {
  const storage = getStorage(kind);
  if (!storage) return;
  try {
    storage.removeItem(key);
  } catch {
    // Ignorar.
  }
}

function generateId() {
  if (globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID();
  }
  return `story-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function nowIso() {
  return new Date().toISOString();
}

function timestampMs(value) {
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : 0;
}

function nextTimestamp(previous) {
  const now = Date.now();
  const prev = timestampMs(previous);
  return new Date(now > prev ? now : prev + 1).toISOString();
}

function normalizeStory(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const { id, placeId, author, text, createdAt, updatedAt } = raw;
  if (typeof id !== 'string' || !id) return null;
  if (typeof placeId !== 'string' || !placeId) return null;
  if (!VALID_AUTHORS.includes(author)) return null;
  if (typeof text !== 'string') return null;
  const story = {
    id,
    placeId,
    author,
    text,
    createdAt: typeof createdAt === 'string' ? createdAt : nowIso(),
    updatedAt: typeof updatedAt === 'string' ? updatedAt : createdAt || nowIso(),
  };
  if (raw.deleted === true) story.deleted = true;
  return story;
}

function normalizeDoc(raw) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.stories)) {
    return { version: 1, stories: [] };
  }
  const seen = new Map();
  for (const item of raw.stories) {
    const story = normalizeStory(item);
    if (!story) continue;
    const prev = seen.get(story.id);
    if (!prev || timestampMs(story.updatedAt) > timestampMs(prev.updatedAt)) {
      seen.set(story.id, story);
    }
  }
  return { version: 1, stories: [...seen.values()] };
}

function mergeDocs(base, incoming) {
  const byId = new Map();
  for (const story of base?.stories ?? []) {
    const s = normalizeStory(story);
    if (s) byId.set(s.id, s);
  }
  for (const story of incoming?.stories ?? []) {
    const s = normalizeStory(story);
    if (!s) continue;
    const prev = byId.get(s.id);
    if (!prev || timestampMs(s.updatedAt) > timestampMs(prev.updatedAt)) {
      byId.set(s.id, s);
    }
  }
  return { version: 1, stories: [...byId.values()] };
}

function groupStories(stories) {
  const storiesByPlace = {};
  for (const story of stories) {
    if (!story || story.deleted) continue;
    if (!storiesByPlace[story.placeId]) {
      storiesByPlace[story.placeId] = [];
    }
    storiesByPlace[story.placeId].push({ ...story });
  }
  for (const list of Object.values(storiesByPlace)) {
    list.sort((a, b) => {
      const createdDiff = timestampMs(b.createdAt) - timestampMs(a.createdAt);
      if (createdDiff !== 0) return createdDiff;
      return timestampMs(b.updatedAt) - timestampMs(a.updatedAt);
    });
  }
  return storiesByPlace;
}

export function createStoryStore(config) {
  let memoryToken = null;
  let memoryUnlocked = false;
  let lastDoc = null;
  let lastSyncedAt = null;
  let mediaDbPromise = null;
  const mediaMemory = new Map();

  const gistId = typeof config?.gistId === 'string' ? config.gistId.trim() : '';
  const gistFilename =
    typeof config?.gistFilename === 'string' && config.gistFilename.trim()
      ? config.gistFilename.trim()
      : 'historias.json';
  const encryptedToken = config?.encryptedToken ?? null;

  const isGistConfigured = () => Boolean(gistId && encryptedToken);
  const hasPassphraseAuth = () => Boolean(config?.passphraseAuth?.hash);
  const getMode = () => (isGistConfigured() ? 'gist' : 'local');
  const requiresAuth = () => Boolean(isGistConfigured() || hasPassphraseAuth());

  function readSavedToken() {
    return (
      memoryToken ||
      readItem('session', TOKEN_STORAGE_KEY) ||
      readItem('local', TOKEN_STORAGE_KEY)
    );
  }

  function saveToken(token, rememberDevice) {
    memoryToken = token;
    removeItem('session', TOKEN_STORAGE_KEY);
    removeItem('local', TOKEN_STORAGE_KEY);
    if (rememberDevice) {
      writeItem('local', TOKEN_STORAGE_KEY, token);
    } else {
      writeItem('session', TOKEN_STORAGE_KEY, token);
    }
  }

  function hasSavedSession() {
    if (isGistConfigured()) {
      const saved =
        memoryToken ||
        readItem('session', TOKEN_STORAGE_KEY) ||
        readItem('local', TOKEN_STORAGE_KEY);
      return Boolean(saved);
    }
    if (hasPassphraseAuth()) {
      return Boolean(
        memoryUnlocked ||
          readItem('session', UNLOCK_STORAGE_KEY) ||
          readItem('local', UNLOCK_STORAGE_KEY),
      );
    }
    return false;
  }

  function lock() {
    memoryToken = null;
    memoryUnlocked = false;
    removeItem('session', TOKEN_STORAGE_KEY);
    removeItem('local', TOKEN_STORAGE_KEY);
    removeItem('local', CACHE_STORAGE_KEY);
    removeItem('session', UNLOCK_STORAGE_KEY);
    removeItem('local', UNLOCK_STORAGE_KEY);
  }

  // ---------- Viajes propios y fotos extra (IndexedDB 80veranos-media) ----------

  function openMediaDb() {
    if (mediaDbPromise) return mediaDbPromise;
    const idb = globalThis.indexedDB;
    if (!idb) {
      mediaDbPromise = Promise.resolve(null);
      return mediaDbPromise;
    }
    mediaDbPromise = new Promise((resolve) => {
      let request;
      try {
        request = idb.open(MEDIA_DB_NAME, 1);
      } catch {
        resolve(null);
        return;
      }
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(MEDIA_STORE_NAME)) {
          db.createObjectStore(MEDIA_STORE_NAME);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    });
    return mediaDbPromise;
  }

  async function mediaGet(key) {
    const db = await openMediaDb();
    if (!db) return mediaMemory.get(key);
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(MEDIA_STORE_NAME, 'readonly');
        const request = tx.objectStore(MEDIA_STORE_NAME).get(key);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => resolve(mediaMemory.get(key));
      } catch {
        resolve(mediaMemory.get(key));
      }
    });
  }

  async function mediaSet(key, value) {
    const db = await openMediaDb();
    if (!db) {
      mediaMemory.set(key, value);
      return;
    }
    await new Promise((resolve) => {
      try {
        const tx = db.transaction(MEDIA_STORE_NAME, 'readwrite');
        tx.objectStore(MEDIA_STORE_NAME).put(value, key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => {
          mediaMemory.set(key, value);
          resolve();
        };
        tx.onabort = () => {
          mediaMemory.set(key, value);
          resolve();
        };
      } catch {
        mediaMemory.set(key, value);
        resolve();
      }
    });
  }

  function normalizePhoto(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const src = typeof raw.src === 'string' ? raw.src.trim() : '';
    if (!src) return null;
    const photo = {
      src,
      caption: typeof raw.caption === 'string' ? raw.caption.trim() : '',
      alt: typeof raw.alt === 'string' ? raw.alt.trim() : '',
    };
    if (typeof raw.id === 'string' && raw.id.trim()) {
      photo.id = raw.id.trim();
    }
    return photo;
  }

  function mergePhotoLists(base, incoming) {
    const out = [];
    const seenSrc = new Set();
    const seenId = new Set();
    const push = (raw) => {
      const photo = normalizePhoto(raw);
      if (!photo) return;
      if (seenSrc.has(photo.src)) return;
      if (photo.id && seenId.has(photo.id)) return;
      seenSrc.add(photo.src);
      if (photo.id) seenId.add(photo.id);
      out.push(photo);
    };
    if (Array.isArray(base)) for (const item of base) push(item);
    if (Array.isArray(incoming)) for (const item of incoming) push(item);
    return out;
  }

  function normalizePhotos(list) {
    if (!Array.isArray(list)) return [];
    return mergePhotoLists(list, []);
  }

  function validateCoords(coords) {
    if (!Array.isArray(coords) || coords.length !== 2) {
      throw new Error('Las coordenadas deben ser [latitud, longitud].');
    }
    const lat = Number(coords[0]);
    const lng = Number(coords[1]);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      throw new Error('Las coordenadas deben ser números válidos.');
    }
    if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      throw new Error('Las coordenadas están fuera de rango.');
    }
    return [lat, lng];
  }

  function normalizeCustomTrip(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const id =
      typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : null;
    const name = typeof raw.name === 'string' ? raw.name.trim() : '';
    if (!id || !name) return null;
    let coords;
    try {
      coords = validateCoords(raw.coords);
    } catch {
      return null;
    }
    const year = Number(raw.year);
    const createdAt =
      typeof raw.createdAt === 'string' && raw.createdAt
        ? raw.createdAt
        : nowIso();
    const updatedAt =
      typeof raw.updatedAt === 'string' && raw.updatedAt
        ? raw.updatedAt
        : createdAt;
    return {
      id,
      name,
      region: typeof raw.region === 'string' ? raw.region.trim() : '',
      year: Number.isFinite(year) ? year : null,
      isAnnual: raw.isAnnual === true,
      dateLabel: typeof raw.dateLabel === 'string' ? raw.dateLabel.trim() : '',
      shortTag: typeof raw.shortTag === 'string' ? raw.shortTag.trim() : '',
      coords,
      coordsLabel:
        typeof raw.coordsLabel === 'string' ? raw.coordsLabel.trim() : '',
      cover: typeof raw.cover === 'string' ? raw.cover : '',
      memory: typeof raw.memory === 'string' ? raw.memory : '',
      photos: normalizePhotos(raw.photos),
      isCustom: true,
      createdAt,
      updatedAt,
    };
  }

  function normalizeTripRecord(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const id =
      typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : null;
    if (!id) return null;
    const createdAt =
      typeof raw.createdAt === 'string' && raw.createdAt
        ? raw.createdAt
        : nowIso();
    const updatedAt =
      typeof raw.updatedAt === 'string' && raw.updatedAt
        ? raw.updatedAt
        : createdAt;
    if (raw.deleted === true) {
      return { id, deleted: true, createdAt, updatedAt };
    }
    const trip = normalizeCustomTrip(raw);
    if (!trip) return null;
    trip.createdAt = createdAt;
    trip.updatedAt = updatedAt;
    return trip;
  }

  function normalizeTripRecords(raw) {
    const list = Array.isArray(raw)
      ? raw
      : raw && typeof raw === 'object' && Array.isArray(raw.trips)
        ? raw.trips
        : [];
    const seen = new Map();
    for (const item of list) {
      const record = normalizeTripRecord(item);
      if (!record) continue;
      const prev = seen.get(record.id);
      if (!prev || timestampMs(record.updatedAt) > timestampMs(prev.updatedAt)) {
        seen.set(record.id, record);
      }
    }
    return [...seen.values()];
  }

  function mergeTripRecords(base, incoming) {
    const byId = new Map();
    for (const record of normalizeTripRecords(base)) {
      byId.set(record.id, record);
    }
    for (const record of normalizeTripRecords(incoming)) {
      const prev = byId.get(record.id);
      if (!prev || timestampMs(record.updatedAt) > timestampMs(prev.updatedAt)) {
        byId.set(record.id, record);
      }
    }
    return [...byId.values()];
  }

  function activeTripsFromRecords(records) {
    return records.filter((record) => !record.deleted).map((record) => ({ ...record }));
  }

  function normalizeCustomPhotos(raw) {
    const source =
      raw && typeof raw === 'object' && !Array.isArray(raw) && raw.photos && typeof raw.photos === 'object' && !Array.isArray(raw.photos)
        ? raw.photos
        : raw;
    const map = {};
    if (!source || typeof source !== 'object' || Array.isArray(source)) return map;
    for (const [placeId, photos] of Object.entries(source)) {
      if (typeof placeId !== 'string' || !placeId.trim()) continue;
      const normalized = normalizePhotos(photos);
      if (normalized.length > 0) map[placeId] = normalized;
    }
    return map;
  }

  function mergePhotosMaps(base, incoming) {
    const out = {};
    const placeIds = new Set([
      ...Object.keys(base || {}),
      ...Object.keys(incoming || {}),
    ]);
    for (const placeId of placeIds) {
      const merged = mergePhotoLists(base?.[placeId], incoming?.[placeId]);
      if (merged.length > 0) out[placeId] = merged;
    }
    return out;
  }

  async function loadTripRecords() {
    if (getMode() === 'local') {
      const raw = await mediaGet(CUSTOM_TRIPS_KEY);
      return normalizeTripRecords(raw);
    }
    const token = requireToken();
    let records;
    try {
      const { data } = await fetchGistFileJson(token, TRIPS_FILENAME);
      const remote = normalizeTripRecords(data);
      const rawCache = await mediaGet(CUSTOM_TRIPS_KEY);
      const cached = normalizeTripRecords(rawCache);
      records = mergeTripRecords(remote, cached);
    } catch (err) {
      const rawCache = await mediaGet(CUSTOM_TRIPS_KEY);
      const cached = normalizeTripRecords(rawCache);
      if (cached.length > 0) return cached;
      throw err;
    }
    await mediaSet(CUSTOM_TRIPS_KEY, records);
    return records;
  }

  async function loadCustomTrips() {
    const records = await loadTripRecords();
    return activeTripsFromRecords(records);
  }

  async function saveCustomTrip(trip) {
    if (!trip || typeof trip !== 'object') {
      throw new Error('Faltan los datos del viaje.');
    }
    const name = typeof trip.name === 'string' ? trip.name.trim() : '';
    if (!name) {
      throw new Error('El viaje necesita un nombre.');
    }
    const coords = validateCoords(trip.coords);
    const id =
      typeof trip.id === 'string' && trip.id.trim()
        ? trip.id.trim()
        : `trip-${generateId()}`;

    let remoteRecords = [];
    let token = null;
    if (getMode() === 'gist') {
      token = requireToken();
      const { data } = await fetchGistFileJson(token, TRIPS_FILENAME);
      remoteRecords = normalizeTripRecords(data);
    }
    const rawCache = await mediaGet(CUSTOM_TRIPS_KEY);
    const records =
      getMode() === 'gist'
        ? mergeTripRecords(remoteRecords, normalizeTripRecords(rawCache))
        : normalizeTripRecords(rawCache);
    const existing = records.find((t) => t.id === id);
    const normalized = normalizeCustomTrip({
      ...trip,
      id,
      name,
      coords,
      createdAt: existing?.createdAt || trip.createdAt || nowIso(),
    });
    if (!normalized) {
      throw new Error('Los datos del viaje no son válidos.');
    }
    normalized.updatedAt = nextTimestamp(existing?.updatedAt);
    const index = records.findIndex((t) => t.id === id);
    if (index >= 0) {
      records[index] = normalized;
    } else {
      records.push(normalized);
    }
    if (getMode() === 'gist') {
      await patchGistFileJson(token, TRIPS_FILENAME, {
        version: 1,
        trips: records,
      });
    }
    await mediaSet(CUSTOM_TRIPS_KEY, records);
    return activeTripsFromRecords(records);
  }

  async function deleteCustomTrip(tripId) {
    if (typeof tripId !== 'string' || !tripId.trim()) {
      throw new Error('Falta el identificador del viaje.');
    }
    const id = tripId.trim();
    if (getMode() === 'local') {
      const raw = await mediaGet(CUSTOM_TRIPS_KEY);
      const records = normalizeTripRecords(raw);
      const next = records.filter((t) => t.id !== id);
      await mediaSet(CUSTOM_TRIPS_KEY, next);
      return activeTripsFromRecords(next);
    }
    const token = requireToken();
    const { data } = await fetchGistFileJson(token, TRIPS_FILENAME);
    const remote = normalizeTripRecords(data);
    const rawCache = await mediaGet(CUSTOM_TRIPS_KEY);
    const merged = mergeTripRecords(remote, normalizeTripRecords(rawCache));
    const existing = merged.find((t) => t.id === id);
    const createdAt = existing?.createdAt || nowIso();
    const tombstone = {
      id,
      deleted: true,
      createdAt,
      updatedAt: nextTimestamp(existing?.updatedAt || createdAt),
    };
    const records = existing
      ? merged.map((t) => (t.id === id ? tombstone : t))
      : [...merged, tombstone];
    await patchGistFileJson(token, TRIPS_FILENAME, {
      version: 1,
      trips: records,
    });
    await mediaSet(CUSTOM_TRIPS_KEY, records);
    return activeTripsFromRecords(records);
  }

  async function loadPhotoMap() {
    if (getMode() === 'local') {
      const raw = await mediaGet(CUSTOM_PHOTOS_KEY);
      return normalizeCustomPhotos(raw);
    }
    const token = requireToken();
    let map;
    try {
      const { data } = await fetchGistFileJson(token, PHOTOS_FILENAME);
      const remote = normalizeCustomPhotos(data);
      const rawCache = await mediaGet(CUSTOM_PHOTOS_KEY);
      const cached = normalizeCustomPhotos(rawCache);
      map = mergePhotosMaps(remote, cached);
    } catch (err) {
      const rawCache = await mediaGet(CUSTOM_PHOTOS_KEY);
      const cached = normalizeCustomPhotos(rawCache);
      if (Object.keys(cached).length > 0) return cached;
      throw err;
    }
    await mediaSet(CUSTOM_PHOTOS_KEY, map);
    return map;
  }

  async function loadCustomPhotos() {
    return loadPhotoMap();
  }

  async function addCustomPhotos(placeId, photos) {
    if (typeof placeId !== 'string' || !placeId.trim()) {
      throw new Error('Falta el lugar para las fotos.');
    }
    const incoming = normalizePhotos(photos);
    const key = placeId.trim();
    let map;
    let token = null;
    if (getMode() === 'gist') {
      token = requireToken();
      const { data } = await fetchGistFileJson(token, PHOTOS_FILENAME);
      const remote = normalizeCustomPhotos(data);
      const rawCache = await mediaGet(CUSTOM_PHOTOS_KEY);
      const cached = normalizeCustomPhotos(rawCache);
      map = mergePhotosMaps(remote, cached);
    } else {
      const rawCache = await mediaGet(CUSTOM_PHOTOS_KEY);
      map = normalizeCustomPhotos(rawCache);
    }
    const merged = mergePhotoLists(map[key], incoming);
    if (merged.length > 0) {
      map[key] = merged;
    }
    if (getMode() === 'gist') {
      await patchGistFileJson(token, PHOTOS_FILENAME, {
        version: 1,
        photos: map,
      });
    }
    await mediaSet(CUSTOM_PHOTOS_KEY, map);
    return map;
  }

  // ---------- Caché local (modo Gist) ----------

  function readCache() {
    const raw = readItem('local', CACHE_STORAGE_KEY);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw);
      if (!parsed || parsed.gistId !== gistId) return null;
      return {
        syncedAt:
          typeof parsed.syncedAt === 'string' ? parsed.syncedAt : nowIso(),
        doc: normalizeDoc(parsed.doc),
      };
    } catch {
      return null;
    }
  }

  function writeCache(doc, syncedAt) {
    writeItem(
      'local',
      CACHE_STORAGE_KEY,
      JSON.stringify({ gistId, syncedAt, doc: normalizeDoc(doc) }),
    );
  }

  // ---------- Modo local ----------

  function readLocalDoc() {
    const raw = readItem('local', LOCAL_STORAGE_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        const doc = normalizeDoc(parsed?.doc ?? parsed);
        const syncedAt =
          typeof parsed?.syncedAt === 'string' ? parsed.syncedAt : nowIso();
        return { doc, syncedAt };
      } catch {
        // Si está corrupto, se regenera abajo.
      }
    }
    const syncedAt = nowIso();
    const doc = { version: 1, stories: [] };
    writeItem(
      'local',
      LOCAL_STORAGE_KEY,
      JSON.stringify({ syncedAt, doc }),
    );
    return { doc, syncedAt };
  }

  function writeLocalDoc(doc, syncedAt) {
    writeItem(
      'local',
      LOCAL_STORAGE_KEY,
      JSON.stringify({ syncedAt, doc: normalizeDoc(doc) }),
    );
  }

  // ---------- GitHub Gist ----------

  function gistError(status, fallback) {
    if (status === 401 || status === 403) {
      return new Error(
        'GitHub rechazó el token. Comprueba que el Classic PAT tenga el permiso "gist" y siga activo.',
      );
    }
    if (status === 404) {
      return new Error(
        'No se encontró el Gist. Revisa el gistId en config.js (debe ser un Gist secreto tuyo).',
      );
    }
    return new Error(fallback || `Error de GitHub (HTTP ${status}).`);
  }

  async function fetchGistDoc(token) {
    const headers = {
      ...API_HEADERS,
      Authorization: `Bearer ${token}`,
    };
    let res;
    try {
      res = await fetch(`${GIST_API}/${encodeURIComponent(gistId)}`, {
        method: 'GET',
        headers,
        cache: 'no-store',
      });
    } catch {
      throw new Error(
        'No se pudo conectar con GitHub. Comprueba tu conexión e inténtalo de nuevo.',
      );
    }
    if (!res.ok) {
      throw gistError(res.status);
    }
    const data = await res.json();
    const file = data?.files?.[gistFilename];
    if (!file) {
      return { doc: { version: 1, stories: [] }, exists: false };
    }
    let content = typeof file.content === 'string' ? file.content : '';
    if (file.truncated && file.raw_url) {
      let rawRes;
      try {
        rawRes = await fetch(file.raw_url, {
          method: 'GET',
          headers,
          cache: 'no-store',
        });
      } catch {
        throw new Error(
          'No se pudo descargar el contenido completo del Gist (archivo truncado).',
        );
      }
      if (!rawRes.ok) {
        throw gistError(rawRes.status, 'No se pudo descargar el contenido del Gist.');
      }
      content = await rawRes.text();
    }
    if (!content.trim()) {
      return { doc: { version: 1, stories: [] }, exists: true };
    }
    let parsed;
    try {
      parsed = JSON.parse(content);
    } catch {
      throw new Error(
        `El archivo ${gistFilename} del Gist no contiene JSON válido.`,
      );
    }
    return { doc: normalizeDoc(parsed), exists: true };
  }

  async function patchGistDoc(token, doc) {
    const body = {
      files: {
        [gistFilename]: {
          content: JSON.stringify(normalizeDoc(doc), null, 2),
        },
      },
    };
    let res;
    try {
      res = await fetch(`${GIST_API}/${encodeURIComponent(gistId)}`, {
        method: 'PATCH',
        headers: {
          ...API_HEADERS,
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });
    } catch {
      throw new Error(
        'No se pudo guardar en GitHub. Comprueba tu conexión e inténtalo de nuevo.',
      );
    }
    if (!res.ok) {
      let detail = '';
      try {
        const err = await res.json();
        if (err?.message) detail = ` (${err.message})`;
      } catch {
        // Sin detalle.
      }
      throw gistError(res.status, `No se pudo actualizar el Gist (HTTP ${res.status})${detail}.`);
    }
  }

  async function fetchGistFileJson(token, filename) {
    const headers = {
      ...API_HEADERS,
      Authorization: `Bearer ${token}`,
    };
    let res;
    try {
      res = await fetch(`${GIST_API}/${encodeURIComponent(gistId)}`, {
        method: 'GET',
        headers,
        cache: 'no-store',
      });
    } catch {
      throw new Error(
        'No se pudo conectar con GitHub. Comprueba tu conexión e inténtalo de nuevo.',
      );
    }
    if (!res.ok) {
      throw gistError(res.status);
    }
    const data = await res.json();
    const file = data?.files?.[filename];
    if (!file) {
      return { data: null, exists: false };
    }
    let content = typeof file.content === 'string' ? file.content : '';
    if (file.truncated && file.raw_url) {
      let rawRes;
      try {
        rawRes = await fetch(file.raw_url, {
          method: 'GET',
          headers,
          cache: 'no-store',
        });
      } catch {
        throw new Error(
          'No se pudo descargar el contenido completo del Gist (archivo truncado).',
        );
      }
      if (!rawRes.ok) {
        throw gistError(rawRes.status, 'No se pudo descargar el contenido del Gist.');
      }
      content = await rawRes.text();
    }
    if (!content.trim()) {
      return { data: null, exists: true };
    }
    let parsed;
    try {
      parsed = JSON.parse(content);
    } catch {
      throw new Error(
        `El archivo ${filename} del Gist no contiene JSON válido.`,
      );
    }
    return { data: parsed, exists: true };
  }

  async function patchGistFileJson(token, filename, payload) {
    const body = {
      files: {
        [filename]: {
          content: JSON.stringify(payload, null, 2),
        },
      },
    };
    let res;
    try {
      res = await fetch(`${GIST_API}/${encodeURIComponent(gistId)}`, {
        method: 'PATCH',
        headers: {
          ...API_HEADERS,
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });
    } catch {
      throw new Error(
        'No se pudo guardar en GitHub. Comprueba tu conexión e inténtalo de nuevo.',
      );
    }
    if (!res.ok) {
      let detail = '';
      try {
        const err = await res.json();
        if (err?.message) detail = ` (${err.message})`;
      } catch {
        // Sin detalle.
      }
      throw gistError(
        res.status,
        `No se pudo actualizar el Gist (HTTP ${res.status})${detail}.`,
      );
    }
  }

  function requireToken() {
    const token = readSavedToken();
    if (!token) {
      throw new Error(
        'Sesión bloqueada. Desbloquea primero con tu contraseña.',
      );
    }
    return token;
  }

  // ---------- Sesión ----------

  async function unlock(passphrase, rememberDevice = false) {
    const mode = getMode();
    if (mode === 'local') {
      if (!hasPassphraseAuth()) {
        return { ok: true, mode: 'local' };
      }
      let valid = false;
      try {
        valid = await verifyPassphrase(config.passphraseAuth, passphrase);
      } catch (err) {
        return {
          ok: false,
          mode: 'local',
          error: err?.message || 'No se pudo verificar la contraseña.',
        };
      }
      if (!valid) {
        return {
          ok: false,
          mode: 'local',
          error: 'Contraseña incorrecta. Inténtalo de nuevo.',
        };
      }
      memoryUnlocked = true;
      removeItem('session', UNLOCK_STORAGE_KEY);
      removeItem('local', UNLOCK_STORAGE_KEY);
      if (rememberDevice) {
        writeItem('local', UNLOCK_STORAGE_KEY, '1');
      } else {
        writeItem('session', UNLOCK_STORAGE_KEY, '1');
      }
      return { ok: true, mode: 'local' };
    }
    if (typeof passphrase !== 'string' || passphrase.length === 0) {
      return {
        ok: false,
        mode: 'gist',
        error: 'Introduce la contraseña para descifrar el token.',
      };
    }
    let token;
    try {
      token = await decryptToken(encryptedToken, passphrase);
    } catch {
      return {
        ok: false,
        mode: 'gist',
        error: 'Contraseña incorrecta. No se pudo descifrar el token.',
      };
    }
    try {
      await fetchGistDoc(token);
    } catch (err) {
      return {
        ok: false,
        mode: 'gist',
        error: err?.message || 'No se pudo validar el acceso al Gist.',
      };
    }
    saveToken(token, Boolean(rememberDevice));
    return { ok: true, mode: 'gist' };
  }

  // ---------- Lectura / escritura ----------

  async function loadStories() {
    if (getMode() === 'local') {
      const { doc, syncedAt } = readLocalDoc();
      lastDoc = doc;
      lastSyncedAt = syncedAt;
      return {
        storiesByPlace: groupStories(doc.stories),
        syncedAt,
        mode: 'local',
      };
    }

    const token = requireToken();
    try {
      const { doc } = await fetchGistDoc(token);
      const syncedAt = nowIso();
      writeCache(doc, syncedAt);
      lastDoc = doc;
      lastSyncedAt = syncedAt;
      return {
        storiesByPlace: groupStories(doc.stories),
        syncedAt,
        mode: 'gist',
      };
    } catch (err) {
      const cached = readCache();
      if (cached) {
        lastDoc = cached.doc;
        lastSyncedAt = cached.syncedAt;
        return {
          storiesByPlace: groupStories(cached.doc.stories),
          syncedAt: cached.syncedAt,
          mode: 'gist',
          stale: true,
          error: err?.message || 'No se pudo sincronizar con GitHub.',
        };
      }
      throw err;
    }
  }

  function validateStoryInput(placeId, input) {
    if (typeof placeId !== 'string' || !placeId.trim()) {
      throw new Error('Falta el lugar de la historia.');
    }
    if (!input || typeof input !== 'object') {
      throw new Error('Faltan los datos de la historia.');
    }
    const author = input.author;
    if (!VALID_AUTHORS.includes(author)) {
      throw new Error('Autor no válido: debe ser "ella", "el" o "ambos".');
    }
    const text = typeof input.text === 'string' ? input.text.trim() : '';
    if (!text) {
      throw new Error('La historia no puede estar vacía.');
    }
    const id =
      typeof input.id === 'string' && input.id.trim()
        ? input.id.trim()
        : generateId();
    return { id, placeId: placeId.trim(), author, text };
  }

  function applyUpsert(doc, { id, placeId, author, text }) {
    const stories = doc.stories.map((s) => ({ ...s }));
    const index = stories.findIndex((s) => s.id === id);
    let story;
    if (index >= 0) {
      const existing = stories[index];
      story = {
        id,
        placeId,
        author,
        text,
        createdAt: existing.createdAt || nowIso(),
        updatedAt: nextTimestamp(existing.updatedAt),
      };
      if (existing.deleted === true) story.deleted = true;
      stories[index] = story;
    } else {
      const timestamp = nowIso();
      story = { id, placeId, author, text, createdAt: timestamp, updatedAt: timestamp };
      stories.push(story);
    }
    return { doc: { version: 1, stories }, story };
  }

  function applyDelete(doc, placeId, storyId) {
    const stories = doc.stories.map((s) => ({ ...s }));
    const index = stories.findIndex((s) => s.id === storyId);
    if (index < 0) {
      throw new Error('La historia que intentas borrar no existe.');
    }
    const existing = stories[index];
    if (placeId && existing.placeId !== placeId) {
      throw new Error('La historia no pertenece a ese lugar.');
    }
    const story = {
      ...existing,
      deleted: true,
      updatedAt: nextTimestamp(existing.updatedAt),
    };
    stories[index] = story;
    return { doc: { version: 1, stories }, story };
  }

  async function saveStory(placeId, input) {
    const data = validateStoryInput(placeId, input);

    if (getMode() === 'local') {
      const { doc } = readLocalDoc();
      const { doc: nextDoc, story } = applyUpsert(doc, data);
      const syncedAt = nowIso();
      writeLocalDoc(nextDoc, syncedAt);
      lastDoc = nextDoc;
      lastSyncedAt = syncedAt;
      return {
        story,
        storiesByPlace: groupStories(nextDoc.stories),
        syncedAt,
      };
    }

    const token = requireToken();
    const { doc: remoteDoc } = await fetchGistDoc(token);
    const cached = readCache();
    const merged = cached ? mergeDocs(remoteDoc, cached.doc) : remoteDoc;
    const { doc: nextDoc, story } = applyUpsert(merged, data);
    await patchGistDoc(token, nextDoc);
    const syncedAt = nowIso();
    writeCache(nextDoc, syncedAt);
    lastDoc = nextDoc;
    lastSyncedAt = syncedAt;
    return {
      story,
      storiesByPlace: groupStories(nextDoc.stories),
      syncedAt,
    };
  }

  async function deleteStory(placeId, storyId) {
    if (typeof placeId !== 'string' || !placeId.trim()) {
      throw new Error('Falta el lugar de la historia.');
    }
    if (typeof storyId !== 'string' || !storyId.trim()) {
      throw new Error('Falta el identificador de la historia.');
    }

    if (getMode() === 'local') {
      const { doc } = readLocalDoc();
      const { doc: nextDoc } = applyDelete(doc, placeId.trim(), storyId.trim());
      const syncedAt = nowIso();
      writeLocalDoc(nextDoc, syncedAt);
      lastDoc = nextDoc;
      lastSyncedAt = syncedAt;
      return { storiesByPlace: groupStories(nextDoc.stories), syncedAt };
    }

    const token = requireToken();
    const { doc: remoteDoc } = await fetchGistDoc(token);
    const cached = readCache();
    const merged = cached ? mergeDocs(remoteDoc, cached.doc) : remoteDoc;
    const { doc: nextDoc } = applyDelete(merged, placeId.trim(), storyId.trim());
    await patchGistDoc(token, nextDoc);
    const syncedAt = nowIso();
    writeCache(nextDoc, syncedAt);
    lastDoc = nextDoc;
    lastSyncedAt = syncedAt;
    return { storiesByPlace: groupStories(nextDoc.stories), syncedAt };
  }

  function exportJson() {
    const mode = getMode();
    let doc = lastDoc;
    let syncedAt = lastSyncedAt;
    if (!doc) {
      if (mode === 'local') {
        const local = readLocalDoc();
        doc = local.doc;
        syncedAt = local.syncedAt;
      } else {
        const cached = readCache();
        doc = cached?.doc ?? { version: 1, stories: [] };
        syncedAt = cached?.syncedAt ?? null;
      }
    }
    return JSON.stringify(
      {
        version: 1,
        mode,
        syncedAt,
        stories: doc.stories,
      },
      null,
      2,
    );
  }

  return {
    isGistConfigured,
    getMode,
    requiresAuth,
    hasSavedSession,
    unlock,
    lock,
    loadStories,
    saveStory,
    deleteStory,
    exportJson,
    loadCustomTrips,
    saveCustomTrip,
    deleteCustomTrip,
    loadCustomPhotos,
    addCustomPhotos,
  };
}
