// Almacenamiento de historias: modo local (demo) y modo Gist (GitHub Gist privado).
import { decryptToken } from './crypto.js';

const GIST_API = 'https://api.github.com/gists';
const API_HEADERS = {
  Accept: 'application/vnd.github+json',
  'X-GitHub-Api-Version': '2022-11-28',
};

const TOKEN_STORAGE_KEY = '80veranos:gist-token';
const CACHE_STORAGE_KEY = '80veranos:stories-cache';
const LOCAL_STORAGE_KEY = '80veranos:local-stories';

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
  let lastDoc = null;
  let lastSyncedAt = null;

  const gistId = typeof config?.gistId === 'string' ? config.gistId.trim() : '';
  const gistFilename =
    typeof config?.gistFilename === 'string' && config.gistFilename.trim()
      ? config.gistFilename.trim()
      : 'historias.json';
  const encryptedToken = config?.encryptedToken ?? null;

  const isGistConfigured = () => Boolean(gistId && encryptedToken);
  const getMode = () => (isGistConfigured() ? 'gist' : 'local');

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
    if (!isGistConfigured()) return false;
    const saved =
      memoryToken ||
      readItem('session', TOKEN_STORAGE_KEY) ||
      readItem('local', TOKEN_STORAGE_KEY);
    return Boolean(saved);
  }

  function lock() {
    memoryToken = null;
    removeItem('session', TOKEN_STORAGE_KEY);
    removeItem('local', TOKEN_STORAGE_KEY);
    removeItem('local', CACHE_STORAGE_KEY);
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
    hasSavedSession,
    unlock,
    lock,
    loadStories,
    saveStory,
    deleteStory,
    exportJson,
  };
}
