import { CONFIG } from '../config.js';
import { PLACES, NEXT_SUMMER } from '../data/places.js';
import { createStoryStore } from './storage.js';

const store = createStoryStore(CONFIG);

const LAST_AUTHOR_KEY = '80veranos:last-author';
const SVG_NS = 'http://www.w3.org/2000/svg';
const DEFAULT_COMPOSER_ERROR =
  'No se pudo guardar la historia. Comprueba la conexión e inténtalo otra vez.';
const AUTHOR_LABELS = {
  ella: 'Esther',
  el: 'Pablo',
  ambos: 'Los dos',
};
const EDIT_ICON_PATH = 'M4 20h4l10-10-4-4L4 16v4Zm9.5-13.5 4 4';
const DELETE_ICON_PATH =
  'M5 7h14M9 7V5h6v2M7 7l1 13h8l1-13M10 11v6M14 11v6';
const SYNC_DOT_CLASSES = ['is-syncing', 'is-error', 'is-offline', 'is-local'];

const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
const prefersReducedMotion = () => reducedMotionQuery.matches;

const shortDateFormatter = (() => {
  try {
    return new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short' });
  } catch {
    return null;
  }
})();

const ui = {
  authScreen: document.getElementById('screen-auth'),
  authForm: document.getElementById('auth-form'),
  authInput: document.getElementById('auth-input'),
  authToggle: document.getElementById('auth-toggle-visibility'),
  authRemember: document.getElementById('auth-remember'),
  authError: document.getElementById('auth-error'),
  authSubmit: document.getElementById('auth-submit'),
  authLoading: document.getElementById('auth-loading'),

  coverScreen: document.getElementById('screen-cover'),
  coverKicker: document.getElementById('cover-kicker'),
  coverTitle: document.getElementById('cover-title'),
  coverSubtitle: document.getElementById('cover-subtitle'),
  coverYears: document.getElementById('cover-years'),
  coverCounter: document.getElementById('cover-counter'),
  coverOpenBtn: document.getElementById('cover-open-btn'),
  coverVersion: document.getElementById('cover-version'),

  mapScreen: document.getElementById('screen-map'),
  mapCounter: document.getElementById('map-counter'),
  mapSyncStatus: document.getElementById('map-sync-status'),
  mapSyncDot: document.getElementById('map-sync-dot'),
  mapSyncText: document.getElementById('map-sync-text'),
  mapRefreshBtn: document.getElementById('map-refresh-btn'),
  mapExportBtn: document.getElementById('map-export-btn'),
  mapLockBtn: document.getElementById('map-lock-btn'),
  mapNewTripBtn: document.getElementById('map-new-trip-btn'),
  mapCanvas: document.getElementById('map-canvas'),
  mapHint: document.getElementById('map-hint'),
  mapRecenterBtn: document.getElementById('map-recenter-btn'),
  mapViewWorld: document.getElementById('map-view-world'),
  mapViewTrips: document.getElementById('map-view-trips'),
  mapPickBanner: document.getElementById('map-pick-banner'),
  mapPickCancelBtn: document.getElementById('map-pick-cancel-btn'),
  placeStrip: document.getElementById('place-strip'),

  placeBackdrop: document.getElementById('place-sheet-backdrop'),
  placeSheet: document.getElementById('place-sheet'),
  sheetCloseBtn: document.getElementById('sheet-close-btn'),
  sheetRegion: document.getElementById('sheet-region'),
  sheetTitle: document.getElementById('sheet-title'),
  sheetDate: document.getElementById('sheet-date'),
  sheetCoords: document.getElementById('sheet-coords'),
  sheetCarouselWrap: document.getElementById('sheet-carousel-wrap'),
  sheetCarousel: document.getElementById('sheet-carousel'),
  sheetCarouselPrev: document.getElementById('sheet-carousel-prev'),
  sheetCarouselNext: document.getElementById('sheet-carousel-next'),
  sheetCarouselCounter: document.getElementById('sheet-carousel-counter'),
  sheetCarouselDots: document.getElementById('sheet-carousel-dots'),
  sheetCarouselThumbs: document.getElementById('sheet-carousel-thumbs'),
  sheetMemorySection: document.getElementById('sheet-memory-section'),
  sheetMemoryText: document.getElementById('sheet-memory-text'),
  sheetStoriesCount: document.getElementById('sheet-stories-count'),
  sheetStoriesList: document.getElementById('sheet-stories-list'),
  sheetStoriesEmpty: document.getElementById('sheet-stories-empty'),
  sheetAddFirstBtn: document.getElementById('sheet-add-first-btn'),
  sheetAddStoryBtn: document.getElementById('sheet-add-story-btn'),
  sheetQuickNoteBtn: document.getElementById('sheet-quick-note-btn'),
  sheetQuickPhotoBtn: document.getElementById('sheet-quick-photo-btn'),
  sheetCreateTripBtn: document.getElementById('sheet-create-trip-btn'),
  sheetPhotoInput: document.getElementById('sheet-photo-input'),
  sheetDeleteTripBtn: document.getElementById('sheet-delete-trip-btn'),

  lightbox: document.getElementById('lightbox'),
  lightboxCloseBtn: document.getElementById('lightbox-close-btn'),
  lightboxPrevBtn: document.getElementById('lightbox-prev-btn'),
  lightboxNextBtn: document.getElementById('lightbox-next-btn'),
  lightboxImg: document.getElementById('lightbox-img'),
  lightboxPlaceholder: document.getElementById('lightbox-placeholder'),
  lightboxCounter: document.getElementById('lightbox-counter'),
  lightboxCaption: document.getElementById('lightbox-caption'),

  composerSheet: document.getElementById('composer-sheet'),
  composerForm: document.getElementById('composer-form'),
  composerCancelBtn: document.getElementById('composer-cancel-btn'),
  composerTitle: document.getElementById('composer-title'),
  composerSaveBtn: document.getElementById('composer-save-btn'),
  composerAuthors: document.getElementById('composer-authors'),
  composerText: document.getElementById('composer-text'),
  composerError: document.getElementById('composer-error'),
  composerRetryBtn: document.getElementById('composer-retry-btn'),

  tripSheet: document.getElementById('trip-sheet'),
  tripForm: document.getElementById('trip-form'),
  tripCancelBtn: document.getElementById('trip-cancel-btn'),
  tripSaveBtn: document.getElementById('trip-save-btn'),
  tripName: document.getElementById('trip-name'),
  tripRegion: document.getElementById('trip-region'),
  tripYear: document.getElementById('trip-year'),
  tripAnnual: document.getElementById('trip-annual'),
  tripGeocodeBtn: document.getElementById('trip-geocode-btn'),
  tripPickMapBtn: document.getElementById('trip-pick-map-btn'),
  tripCoordsStatus: document.getElementById('trip-coords-status'),
  tripPhotosBtn: document.getElementById('trip-photos-btn'),
  tripPhotosInput: document.getElementById('trip-photos-input'),
  tripPhotosPreview: document.getElementById('trip-photos-preview'),
  tripNote: document.getElementById('trip-note'),
  tripError: document.getElementById('trip-error'),

  deleteModal: document.getElementById('delete-modal'),
  deleteCancelBtn: document.getElementById('delete-cancel-btn'),
  deleteConfirmBtn: document.getElementById('delete-confirm-btn'),

  toast: document.getElementById('toast'),
};

ui.sheetBody = ui.placeSheet.querySelector('.sheet__body');
ui.composerErrorText = ui.composerError.querySelector('p');
ui.delModalTitle = document.getElementById('delete-modal-title');
ui.sheetStoriesEmptyText = ui.sheetStoriesEmpty.querySelector('p');

const state = {
  storiesByPlace: {},
  syncedAt: null,
  customTrips: [],
  customPhotos: {},
  activePlaceId: null,
  carouselPhotos: [],
  carouselIndex: 0,
  lightboxIndex: 0,
  lightboxToken: 0,
  composer: null,
  composerAuthor: 'ella',
  tripDraft: { coords: null, coordsLabel: '', photos: [] },
  tripPicking: false,
  tripSaving: false,
  saving: false,
  pendingDelete: null,
  deleting: false,
  authenticating: false,
  refreshing: false,
  map: null,
  mapBaseLayer: null,
  mapFallbackActive: false,
  mapViewMode: 'trips',
  mapResizeObserver: null,
  mapFitted: false,
  markersById: new Map(),
  stripCardsById: new Map(),
  syncTimerId: null,
  toastTimer: null,
  carouselRaf: 0,
  carouselThumbIndex: -1,
  suppressPopstate: false,
  lightboxTouch: { active: false, x: 0, y: 0 },
};

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function createIcon(pathData) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', '17');
  svg.setAttribute('height', '17');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const path = document.createElementNS(SVG_NS, 'path');
  path.setAttribute('d', pathData);
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke', 'currentColor');
  path.setAttribute('stroke-width', '1.7');
  path.setAttribute('stroke-linecap', 'round');
  path.setAttribute('stroke-linejoin', 'round');
  svg.append(path);
  return svg;
}

function formatShortDate(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  let text;
  if (shortDateFormatter) {
    text = shortDateFormatter.format(date);
  } else {
    text = `${date.getDate()} ${date.getMonth() + 1}`;
  }
  return text.replace(/\./g, '').replace(/\s+/g, ' ').trim();
}

function getBasePlaces() {
  return [...PLACES, ...state.customTrips];
}

function getPlacePhotos(place) {
  const base = Array.isArray(place?.photos) ? place.photos : [];
  const extra = Array.isArray(state.customPhotos?.[place?.id])
    ? state.customPhotos[place.id]
    : [];
  return extra.length ? [...base, ...extra] : base;
}

function withCustomPhotos(place) {
  const photos = getPlacePhotos(place);
  if (photos === place.photos) return place;
  return { ...place, photos };
}

function getPlaceById(id) {
  if (id === NEXT_SUMMER.id) return NEXT_SUMMER;
  const place = getBasePlaces().find((item) => item.id === id) || null;
  return place ? withCustomPhotos(place) : null;
}

function formatCoordsLabel(coords) {
  const lat = Number(coords?.[0]);
  const lng = Number(coords?.[1]);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return '';
  const latPart = `${Math.abs(lat).toFixed(2)}° ${lat >= 0 ? 'N' : 'S'}`;
  const lngPart = `${Math.abs(lng).toFixed(2)}° ${lng >= 0 ? 'E' : 'W'}`;
  return `${latPart} · ${lngPart}`;
}

async function geocodeTripQuery(query) {
  if (!query) return null;
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(query)}`;
  const res = await fetch(url, {
    headers: { Accept: 'application/json' },
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  if (!Array.isArray(data) || data.length === 0) return null;
  const lat = Number(data[0]?.lat);
  const lng = Number(data[0]?.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return {
    coords: [lat, lng],
    displayName: typeof data[0]?.display_name === 'string' ? data[0].display_name : '',
  };
}

function toast(message) {
  ui.toast.textContent = message;
  if (state.toastTimer) window.clearTimeout(state.toastTimer);
  state.toastTimer = window.setTimeout(() => {
    ui.toast.textContent = '';
    state.toastTimer = null;
  }, 2800);
}

function setSyncStatus(kind, text) {
  ui.mapSyncDot.classList.remove(...SYNC_DOT_CLASSES);
  if (kind === 'syncing') ui.mapSyncDot.classList.add('is-syncing');
  else if (kind === 'error') ui.mapSyncDot.classList.add('is-error');
  else if (kind === 'offline') ui.mapSyncDot.classList.add('is-offline');
  else if (kind === 'local') ui.mapSyncDot.classList.add('is-local');
  ui.mapSyncText.textContent = text || '';
}

function updateSyncAfterMutation() {
  if (store.getMode() === 'local') {
    setSyncStatus('local', 'Guardado local');
  } else {
    setSyncStatus('ok', 'Guardado');
  }
}

function updateMapCounter() {
  const places = getBasePlaces();
  const total = places.length + 1;
  let count = 0;
  for (const place of places) {
    const list = state.storiesByPlace[place.id];
    if (Array.isArray(list) && list.length > 0) count += 1;
  }
  const nextList = state.storiesByPlace[NEXT_SUMMER.id];
  if (Array.isArray(nextList) && nextList.length > 0) count += 1;
  ui.mapCounter.textContent = `${count} de ${total} destinos`;
}

function getChristmasCount(now = new Date()) {
  const reached =
    now.getMonth() > 11 || (now.getMonth() === 11 && now.getDate() >= 20);
  return Math.max(1, now.getFullYear() - 2025 + (reached ? 1 : 0));
}

function getTogetherLabel(now = new Date()) {
  const startYear = 2025;
  const startMonth = 2; // Marzo
  const startDay = 26;
  const year = now.getFullYear();
  const month = now.getMonth();
  const day = now.getDate();
  const beforeAnniversary =
    month < startMonth || (month === startMonth && day < startDay);
  const anniversaryYear = beforeAnniversary ? year - 1 : year;
  const years = Math.max(0, anniversaryYear - startYear);
  if (years === 0) return 'Casi 1 año juntos';
  const nextAnniversary = new Date(anniversaryYear + 1, startMonth, startDay);
  const today = new Date(year, month, day);
  const daysToNext = Math.round(
    (nextAnniversary.getTime() - today.getTime()) / 86400000,
  );
  if (daysToNext <= 92) {
    return `Casi ${years + 1} años juntos`;
  }
  return years === 1 ? '1 año juntos' : `${years} años juntos`;
}

function updateCoverCounter() {
  const places = getBasePlaces();
  const totalPhotos = places.reduce(
    (total, place) => total + getPlacePhotos(place).length,
    0,
  );
  ui.coverCounter.textContent = `${places.length} destinos · ${totalPhotos} fotos · rumbo a los 80 veranos`;
}

function fillCoverTexts() {
  const couple = CONFIG.couple || {};
  ui.coverKicker.textContent = `Esther & Pablo · ${getChristmasCount()}ª Navidad`;
  if (couple.title) {
    ui.coverTitle.textContent = couple.title;
    document.title = couple.title;
  }
  if (couple.subtitle) ui.coverSubtitle.textContent = couple.subtitle;
  ui.coverYears.textContent = getTogetherLabel();
  const version =
    typeof couple.version === 'string' ? couple.version.trim() : '';
  if (version) {
    ui.coverVersion.textContent = version;
    ui.coverVersion.hidden = false;
  } else {
    ui.coverVersion.textContent = '';
    ui.coverVersion.hidden = true;
  }
  updateCoverCounter();
}

function applyModeUi() {
  const isGist = store.isGistConfigured();
  ui.mapSyncStatus.hidden = !isGist;
  ui.mapRefreshBtn.hidden = !isGist;
  ui.mapExportBtn.hidden = true;
  ui.mapLockBtn.hidden = !store.requiresAuth();
  if (!isGist) setSyncStatus('local', 'Guardado local');
  else setSyncStatus('ok', 'Guardado');
}

function showAuthScreen(message = '') {
  ui.authScreen.hidden = false;
  ui.coverScreen.hidden = true;
  ui.mapScreen.hidden = true;
  ui.authLoading.hidden = true;
  ui.authSubmit.disabled = false;
  ui.authInput.disabled = false;
  ui.authScreen.setAttribute('aria-busy', 'false');
  if (message) {
    ui.authError.textContent = message;
    ui.authError.hidden = false;
  } else {
    ui.authError.textContent = '';
    ui.authError.hidden = true;
  }
}

function showCoverScreen() {
  ui.authScreen.hidden = true;
  ui.coverScreen.hidden = false;
  ui.mapScreen.hidden = true;
}

function setAuthBusy(busy) {
  ui.authSubmit.disabled = busy;
  ui.authInput.disabled = busy;
  ui.authLoading.hidden = !busy;
  ui.authScreen.setAttribute('aria-busy', busy ? 'true' : 'false');
}

function handleAuthToggle() {
  const nextType = ui.authInput.type === 'text' ? 'password' : 'text';
  ui.authInput.type = nextType;
  const showing = nextType === 'text';
  ui.authToggle.setAttribute('aria-pressed', showing ? 'true' : 'false');
  ui.authToggle.setAttribute('aria-label', showing ? 'Ocultar contraseña' : 'Mostrar contraseña');
  ui.authToggle.title = showing ? 'Ocultar contraseña' : 'Mostrar contraseña';
}

async function loadStoriesFromStore({ silent = false, manual = false } = {}) {
  if (state.refreshing) return null;
  state.refreshing = true;
  const mode = store.getMode();
  if (mode === 'gist') setSyncStatus('syncing', 'Sincronizando…');
  try {
    const result = await store.loadStories();
    state.storiesByPlace =
      result && result.storiesByPlace && typeof result.storiesByPlace === 'object'
        ? result.storiesByPlace
        : {};
    state.syncedAt = result?.syncedAt || null;
    updateMapCounter();
    if (!ui.placeSheet.hidden && state.activePlaceId) {
      renderStoriesForActive();
    }
    if (result?.mode === 'local' || store.getMode() === 'local') {
      setSyncStatus('local', 'Guardado local');
    } else if (result?.stale) {
      const offline =
        typeof navigator !== 'undefined' && navigator.onLine === false;
      setSyncStatus(
        offline ? 'offline' : 'error',
        offline ? 'Sin conexión (caché)' : 'Sin sincronizar',
      );
      if (!silent || manual) {
        toast('Mostrando copia local: no se pudo sincronizar con GitHub');
      }
    } else {
      setSyncStatus('ok', 'Guardado');
    }
    return result;
  } catch (err) {
    const offline =
      typeof navigator !== 'undefined' && navigator.onLine === false;
    setSyncStatus(
      offline ? 'offline' : 'error',
      offline ? 'Sin conexión' : 'Error de sync',
    );
    if (!silent || manual) toast('No se pudieron actualizar las historias');
    throw err;
  } finally {
    state.refreshing = false;
  }
}

async function refreshCustomDataIfChanged() {
  if (store.getMode() !== 'gist') return false;
  let trips;
  let photos;
  try {
    [trips, photos] = await Promise.all([
      store.loadCustomTrips(),
      store.loadCustomPhotos(),
    ]);
  } catch {
    return false;
  }
  const nextTrips = Array.isArray(trips) ? trips : [];
  const nextPhotos =
    photos && typeof photos === 'object' && !Array.isArray(photos)
      ? photos
      : {};
  const previousSig = JSON.stringify({
    trips: state.customTrips,
    photos: state.customPhotos,
  });
  const nextSig = JSON.stringify({ trips: nextTrips, photos: nextPhotos });
  if (previousSig === nextSig) return false;
  const activeId = state.activePlaceId;
  const beforeActive = activeId
    ? JSON.stringify(getPlaceById(activeId))
    : null;
  state.customTrips = nextTrips;
  state.customPhotos = nextPhotos;
  if (state.map) mountAllMarkers();
  buildPlaceStrip();
  updateMapCounter();
  updateCoverCounter();
  if (activeId && !ui.placeSheet.hidden) {
    const updated = getPlaceById(activeId);
    if (updated && JSON.stringify(updated) !== beforeActive) {
      renderPlaceSheet(updated);
    }
  }
  return true;
}

function refreshSilently() {
  if (state.refreshing) return;
  loadStoriesFromStore({ silent: true })
    .then(() => refreshCustomDataIfChanged())
    .catch(() => {});
}

function startPassiveSync() {
  if (store.getMode() !== 'gist') return;
  if (state.syncTimerId !== null) return;
  state.syncTimerId = window.setInterval(() => {
    if (document.visibilityState !== 'visible') return;
    if (!store.hasSavedSession()) return;
    if (!ui.authScreen.hidden) return;
    refreshSilently();
  }, 20000);
}

async function handleAuthSubmit(event) {
  event.preventDefault();
  if (state.authenticating) return;
  const passphrase = ui.authInput.value;
  ui.authError.hidden = true;
  ui.authError.textContent = '';
  if (!passphrase) {
    ui.authError.textContent = 'Introduce la contraseña para entrar.';
    ui.authError.hidden = false;
    ui.authInput.focus();
    return;
  }
  state.authenticating = true;
  setAuthBusy(true);
  try {
    const result = await store.unlock(passphrase, ui.authRemember.checked);
    if (!result || !result.ok) {
      ui.authError.textContent =
        (result && result.error) || 'No se pudo desbloquear. Inténtalo de nuevo.';
      ui.authError.hidden = false;
      return;
    }
    try {
      await loadStoriesFromStore({ silent: true });
    } catch (err) {
      store.lock();
      ui.authError.textContent =
        err?.message || 'No se pudieron cargar las historias.';
      ui.authError.hidden = false;
      return;
    }
    await loadCustomData();
    if (state.map) mountAllMarkers();
    buildPlaceStrip();
    updateMapCounter();
    updateCoverCounter();
    ui.authInput.value = '';
    showCoverScreen();
    startPassiveSync();
  } finally {
    state.authenticating = false;
    setAuthBusy(false);
  }
}

async function handleManualRefresh() {
  if (state.refreshing) return;
  ui.mapRefreshBtn.disabled = true;
  try {
    await loadStoriesFromStore({ manual: true });
    await refreshCustomDataIfChanged();
  } catch {
    // El error ya se muestra en el estado y con toast.
  } finally {
    ui.mapRefreshBtn.disabled = false;
  }
}

function handleExport() {
  try {
    const json = store.exportJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const date = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `80-veranos-historias-${date}.json`;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    toast('Respaldo descargado');
  } catch {
    toast('No se pudo exportar el respaldo');
  }
}

function buildPlaceStrip() {
  ui.placeStrip.replaceChildren();
  state.stripCardsById.clear();
  for (const place of getBasePlaces()) {
    ui.placeStrip.append(createStripCard(place, false));
  }
  ui.placeStrip.append(createStripCard(NEXT_SUMMER, true));
  if (state.activePlaceId) updateActiveUi(state.activePlaceId);
}

function createStripCard(place, isNext) {
  const card = document.createElement('button');
  card.type = 'button';
  const cardClasses = ['strip-card'];
  if (isNext) cardClasses.push('strip-card--next');
  if (!isNext && place.isAnnual) cardClasses.push('strip-card--annual');
  card.className = cardClasses.join(' ');
  card.dataset.placeId = place.id;

  const dot = el('span', 'strip-card__dot');
  dot.setAttribute('aria-hidden', 'true');
  card.append(dot);

  const body = el('div', 'strip-card__body');
  body.append(el('strong', 'strip-card__title', place.name));
  const photoCount = getPlacePhotos(place).length;
  const row = el('div', 'strip-card__row');
  if (isNext) {
    row.append(el('small', 'strip-card__meta', 'Destino abierto'));
  } else {
    if (place.region) {
      row.append(el('small', 'strip-card__region', place.region));
    }
    if (place.shortTag) {
      row.append(
        el(
          'span',
          place.isAnnual
            ? 'strip-card__tag strip-card__tag--annual'
            : 'strip-card__tag',
          place.shortTag,
        ),
      );
    }
    row.append(el('small', 'strip-card__count', `${photoCount} fotos`));
  }
  body.append(row);
  card.append(body);

  card.addEventListener('click', () => selectPlace(place.id));
  state.stripCardsById.set(place.id, card);
  return card;
}

const PIN_LABEL_POS = {
  asturias: 'left',
  suances: 'right',
  peniscola: 'left',
  salou: 'right',
  roma: 'top',
  napoles: 'bottom',
};

function addPlaceMarker(place, { isNext = false } = {}) {
  const L = window.L;
  const classes = ['map-pin'];
  if (place.isHome) classes.push('map-pin--home');
  if (place.isAnnual) classes.push('map-pin--annual');
  if (isNext) classes.push('map-pin--next');
  const labelPos = PIN_LABEL_POS[place.id];
  if (labelPos) classes.push(`map-pin--label-${labelPos}`);

  const content = document.createElement('span');
  content.style.display = 'contents';
  content.append(el('span', 'map-pin__dot'));
  content.append(el('span', 'map-pin__name', place.name || ''));

  const icon = L.divIcon({
    className: classes.join(' '),
    html: content,
    iconSize: null,
  });
  const marker = L.marker(place.coords, {
    icon,
    alt: place.name,
    keyboard: true,
    riseOnHover: true,
  });
  marker.on('click', () => selectPlace(place.id));
  marker.on('add', () => {
    const markerEl = marker.getElement();
    if (markerEl) markerEl.setAttribute('aria-label', place.name);
  });
  marker.addTo(state.map);
  const markerEl = marker.getElement();
  if (markerEl) markerEl.setAttribute('aria-label', place.name);
  state.markersById.set(place.id, marker);
}

function removePlaceMarker(placeId) {
  const marker = state.markersById.get(placeId);
  if (marker && state.map) {
    try {
      state.map.removeLayer(marker);
    } catch {
      // Marcador ya eliminado.
    }
  }
  state.markersById.delete(placeId);
}

function mountAllMarkers() {
  if (!state.map) return;
  for (const placeId of [...state.markersById.keys()]) {
    removePlaceMarker(placeId);
  }
  for (const place of getBasePlaces()) addPlaceMarker(place);
  addPlaceMarker(NEXT_SUMMER, { isNext: true });
}

function ensureMap() {
  if (state.map) return state.map;
  if (!window.L) {
    toast('No se pudo cargar el mapa');
    return null;
  }
  const L = window.L;
  const map = L.map(ui.mapCanvas, {
    zoomControl: false,
    attributionControl: true,
    minZoom: 2,
    maxZoom: 18,
    worldCopyJump: true,
    zoomSnap: 0.5,
  });
  map.setView([36, -2], 3);

  const primaryLayer = L.tileLayer(
    'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    {
      attribution: '© OpenStreetMap contributors',
      maxZoom: 18,
    },
  );
  let tileErrors = 0;
  primaryLayer.on('tileerror', () => {
    if (state.mapFallbackActive) return;
    tileErrors += 1;
    if (tileErrors < 3) return;
    state.mapFallbackActive = true;
    map.removeLayer(primaryLayer);
    const esriLayer = L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
      {
        attribution: 'Tiles © Esri',
        maxZoom: 18,
      },
    );
    esriLayer.addTo(map);
    state.mapBaseLayer = esriLayer;
  });
  primaryLayer.addTo(map);
  state.mapBaseLayer = primaryLayer;

  state.map = map;
  state.markersById.clear();
  mountAllMarkers();
  map.on('click', handleMapClick);

  if (typeof ResizeObserver === 'function') {
    state.mapResizeObserver = new ResizeObserver(() => {
      if (state.map) state.map.invalidateSize();
    });
    state.mapResizeObserver.observe(ui.mapCanvas);
  }
  return map;
}

function fitAllBounds(animate = false) {
  if (!state.map || !window.L) return;
  const coords = [
    ...getBasePlaces().map((place) => place.coords),
    NEXT_SUMMER.coords,
  ];
  if (!coords.length) return;
  const bounds = window.L.latLngBounds(coords);
  const stripHeight = ui.placeStrip.offsetHeight || 148;
  const bottomPadding = Math.max(156, stripHeight + 28);
  state.map.fitBounds(bounds, {
    paddingTopLeft: [32, 52],
    paddingBottomRight: [32, bottomPadding],
    maxZoom: 5.5,
    animate: Boolean(animate) && !prefersReducedMotion(),
  });
  state.mapFitted = true;
}

function updateMapViewButtons() {
  const isWorld = state.mapViewMode === 'world';
  if (ui.mapViewWorld) {
    ui.mapViewWorld.classList.toggle('is-active', isWorld);
    ui.mapViewWorld.setAttribute('aria-pressed', isWorld ? 'true' : 'false');
  }
  if (ui.mapViewTrips) {
    ui.mapViewTrips.classList.toggle('is-active', !isWorld);
    ui.mapViewTrips.setAttribute('aria-pressed', !isWorld ? 'true' : 'false');
  }
}

function setMapViewMode(mode) {
  const nextMode = mode === 'world' ? 'world' : 'trips';
  state.mapViewMode = nextMode;
  updateMapViewButtons();
  if (!state.map) return;
  if (nextMode === 'world') {
    const zoom = window.innerWidth < 640 ? 2 : 2.5;
    if (prefersReducedMotion()) {
      state.map.setView([26, -4], zoom, { animate: false });
    } else {
      state.map.flyTo([26, -4], zoom, { duration: 1.1 });
    }
    state.mapFitted = false;
  } else {
    fitAllBounds(true);
  }
}

function openMapScreen() {
  ui.authScreen.hidden = true;
  ui.coverScreen.hidden = true;
  ui.mapScreen.hidden = false;
  const firstInit = !state.map;
  const map = ensureMap();
  updateMapViewButtons();
  requestAnimationFrame(() => {
    if (!map) return;
    map.invalidateSize();
    if (firstInit || !state.mapFitted) fitAllBounds(false);
  });
  window.setTimeout(() => {
    if (map) map.invalidateSize();
  }, 180);
  if (store.getMode() === 'local') {
    setSyncStatus('local', 'Guardado local');
  } else if (!state.refreshing) {
    setSyncStatus('ok', 'Guardado');
  }
}

function updateActiveUi(placeId) {
  for (const [id, marker] of state.markersById) {
    const markerEl = marker.getElement();
    if (markerEl) markerEl.classList.toggle('is-active', id === placeId);
  }
  for (const [id, card] of state.stripCardsById) {
    card.classList.toggle('is-active', id === placeId);
  }
}

function selectPlace(placeId) {
  if (state.tripPicking) return;
  const place = getPlaceById(placeId);
  if (!place) return;
  state.activePlaceId = placeId;
  ui.mapHint.hidden = true;
  updateActiveUi(placeId);
  if (state.map) {
    const zoom = Math.max(state.map.getZoom() || 5, 6);
    if (prefersReducedMotion()) {
      state.map.setView(place.coords, zoom, { animate: false });
    } else {
      state.map.flyTo(place.coords, zoom, { duration: 0.9 });
    }
  }
  openPlaceSheet(placeId);
}

function openPlaceSheet(placeId) {
  const place = getPlaceById(placeId);
  if (!place) return;
  const wasOpen = !ui.placeSheet.hidden;
  state.activePlaceId = placeId;
  ui.placeBackdrop.hidden = false;
  ui.placeSheet.hidden = false;
  renderPlaceSheet(place);
  if (ui.sheetBody) ui.sheetBody.scrollTop = 0;
  if (!wasOpen) pushOverlayState();
}

function closePlaceSheet(fromPop = false) {
  if (ui.placeSheet.hidden) return;
  ui.placeSheet.hidden = true;
  ui.placeBackdrop.hidden = true;
  maybePopOverlayHistory(fromPop);
}

function createCarouselPlaceholder(placeName, caption) {
  const box = el('div', 'carousel-placeholder');
  box.append(el('strong', 'carousel-placeholder__name', placeName));
  box.append(el('span', 'carousel-placeholder__caption', caption));
  return box;
}

function renderPlaceSheet(place) {
  const isNext = place.id === NEXT_SUMMER.id;
  ui.sheetQuickNoteBtn.hidden = false;
  ui.sheetQuickPhotoBtn.hidden = isNext;
  ui.sheetCreateTripBtn.hidden = !isNext;
  if (ui.sheetDeleteTripBtn) {
    ui.sheetDeleteTripBtn.hidden = place.isCustom !== true;
  }
  ui.sheetRegion.textContent = isNext ? 'Destino abierto' : place.region || '';
  ui.sheetTitle.textContent = place.name || '';
  ui.sheetDate.textContent = isNext ? 'Por elegir juntos' : place.dateLabel || '';
  ui.sheetCoords.textContent = isNext ? '¿Dónde será?' : place.coordsLabel || '';
  const memoryText = isNext
    ? place.message || ''
    : typeof place.memory === 'string'
      ? place.memory.trim()
      : '';
  ui.sheetMemoryText.textContent = memoryText;
  if (ui.sheetMemorySection) {
    ui.sheetMemorySection.hidden = !isNext && memoryText.length === 0;
  }
  if (ui.sheetStoriesEmptyText) {
    ui.sheetStoriesEmptyText.textContent = isNext
      ? 'Apuntemos aquí nuestras ideas para el próximo verano juntos.'
      : `Este rincón de ${place.name || ''} espera nuestras frases. Escribámoslo juntos.`;
  }
  if (isNext) {
    ui.sheetCarouselWrap.hidden = true;
    state.carouselPhotos = [];
    state.carouselIndex = 0;
    state.carouselThumbIndex = -1;
    ui.sheetCarousel.replaceChildren();
    ui.sheetCarouselDots.replaceChildren();
    ui.sheetCarouselThumbs.replaceChildren();
    ui.sheetCarouselThumbs.hidden = true;
    ui.sheetCarouselCounter.textContent = '00 / 00';
    ui.sheetCarouselPrev.hidden = true;
    ui.sheetCarouselNext.hidden = true;
  } else {
    ui.sheetCarouselWrap.hidden = false;
    renderCarousel(place);
  }
  renderStoriesForActive();
}

function formatCounter(index, total) {
  return `${String(index).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;
}

function renderCarousel(place) {
  const carousel = ui.sheetCarousel;
  carousel.replaceChildren();
  ui.sheetCarouselDots.replaceChildren();
  ui.sheetCarouselThumbs.replaceChildren();
  const photos = Array.isArray(place.photos) ? place.photos : [];
  state.carouselPhotos = photos;
  state.carouselIndex = 0;
  state.carouselThumbIndex = -1;

  if (photos.length === 0) {
    const figure = document.createElement('figure');
    figure.className = 'carousel-slide';
    const placeholderWrap = createCarouselPlaceholder(
      place.name || '',
      'Foto pendiente de añadir',
    );
    placeholderWrap.className = 'carousel-placeholder';
    figure.append(placeholderWrap);
    carousel.append(figure);
    ui.sheetCarouselPrev.hidden = true;
    ui.sheetCarouselNext.hidden = true;
    ui.sheetCarouselDots.hidden = true;
    ui.sheetCarouselThumbs.hidden = true;
    ui.sheetCarouselCounter.textContent = formatCounter(0, 0);
    return;
  }

  ui.sheetCarouselDots.hidden = photos.length <= 1;
  ui.sheetCarouselThumbs.hidden = photos.length <= 1;

  photos.forEach((rawPhoto, index) => {
    const photo = rawPhoto || {};
    const figure = document.createElement('figure');
    figure.className = 'carousel-slide';
    figure.dataset.index = String(index);
    const captionText = photo.caption || 'Foto pendiente de añadir';

    if (typeof photo.src === 'string' && photo.src.trim()) {
      const img = document.createElement('img');
      img.className = 'carousel-img';
      img.alt = photo.alt || photo.caption || place.name || '';
      img.loading = index === 0 ? 'eager' : 'lazy';
      img.decoding = 'async';
      img.addEventListener(
        'error',
        () => {
          if (img.parentNode !== figure) return;
          const placeholder = createCarouselPlaceholder(place.name || '', captionText);
          img.replaceWith(placeholder);
        },
        { once: true },
      );
      img.src = photo.src;
      figure.append(img);
      if (photo.caption) {
        figure.append(el('figcaption', 'carousel-caption', photo.caption));
      }
    } else {
      figure.append(createCarouselPlaceholder(place.name || '', captionText));
    }

    figure.addEventListener('click', () => openLightboxAt(index));
    carousel.append(figure);

    const dot = document.createElement('button');
    dot.type = 'button';
    dot.className = 'carousel-dot';
    dot.setAttribute('aria-label', `Ver foto ${index + 1}`);
    dot.addEventListener('click', () => goToSlide(index));
    ui.sheetCarouselDots.append(dot);

    const thumb = document.createElement('button');
    thumb.type = 'button';
    thumb.className = 'carousel-thumb';
    thumb.setAttribute('aria-label', `Ver foto ${index + 1} de ${photos.length}`);
    if (typeof photo.src === 'string' && photo.src.trim()) {
      const thumbImg = document.createElement('img');
      thumbImg.src = photo.src;
      thumbImg.alt = '';
      thumbImg.loading = 'lazy';
      thumbImg.decoding = 'async';
      thumb.append(thumbImg);
    }
    thumb.addEventListener('click', () => goToSlide(index));
    ui.sheetCarouselThumbs.append(thumb);
  });

  ui.sheetCarouselPrev.hidden = photos.length <= 1;
  ui.sheetCarouselNext.hidden = photos.length <= 1;
  carousel.scrollLeft = 0;
  updateCarouselUi(0);
}

function updateCarouselUi(index) {
  const total = state.carouselPhotos.length;
  if (!total) {
    ui.sheetCarouselCounter.textContent = formatCounter(0, 0);
    return;
  }
  let current = Number.isFinite(index) ? Math.round(index) : 0;
  current = Math.min(Math.max(current, 0), total - 1);
  state.carouselIndex = current;
  ui.sheetCarouselCounter.textContent = formatCounter(current + 1, total);
  const dots = ui.sheetCarouselDots.children;
  for (let i = 0; i < dots.length; i += 1) {
    const active = i === current;
    dots[i].classList.toggle('is-active', active);
    if (active) dots[i].setAttribute('aria-current', 'true');
    else dots[i].removeAttribute('aria-current');
  }
  const thumbs = ui.sheetCarouselThumbs.children;
  for (let i = 0; i < thumbs.length; i += 1) {
    const active = i === current;
    thumbs[i].classList.toggle('is-active', active);
    if (active) thumbs[i].setAttribute('aria-current', 'true');
    else thumbs[i].removeAttribute('aria-current');
  }
  if (thumbs[current] && state.carouselThumbIndex !== current) {
    state.carouselThumbIndex = current;
    try {
      thumbs[current].scrollIntoView({
        inline: 'center',
        block: 'nearest',
        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
      });
    } catch {
      // Sin scroll disponible.
    }
  }
}

function handleCarouselScroll() {
  if (state.carouselPhotos.length === 0) return;
  if (state.carouselRaf) return;
  state.carouselRaf = requestAnimationFrame(() => {
    state.carouselRaf = 0;
    const width = ui.sheetCarousel.clientWidth;
    if (!width) return;
    const index = Math.round(ui.sheetCarousel.scrollLeft / width);
    updateCarouselUi(index);
  });
}

function goToSlide(index) {
  const total = state.carouselPhotos.length || ui.sheetCarousel.children.length;
  if (!total) return;
  let target = index % total;
  if (target < 0) target += total;
  const width = ui.sheetCarousel.clientWidth || 1;
  ui.sheetCarousel.scrollTo({
    left: target * width,
    behavior: prefersReducedMotion() ? 'auto' : 'smooth',
  });
  updateCarouselUi(target);
}

function openLightboxAt(index) {
  const total = state.carouselPhotos.length;
  if (!total) return;
  let target = index % total;
  if (target < 0) target += total;
  state.lightboxIndex = target;
  ui.lightbox.hidden = false;
  pushOverlayState();
  renderLightbox();
  try {
    ui.lightboxCloseBtn.focus();
  } catch {
    // Sin foco disponible.
  }
}

function renderLightbox() {
  const photos = state.carouselPhotos;
  const total = photos.length;
  if (!total) return;
  const photo = photos[state.lightboxIndex] || {};
  const token = (state.lightboxToken += 1);
  ui.lightboxCounter.textContent = formatCounter(state.lightboxIndex + 1, total);
  ui.lightboxCaption.textContent = photo.caption || '';
  ui.lightboxPrevBtn.hidden = total <= 1;
  ui.lightboxNextBtn.hidden = total <= 1;
  const img = ui.lightboxImg;
  const placeholder = ui.lightboxPlaceholder;
  const showPlaceholder = () => {
    if (state.lightboxToken !== token) return;
    img.hidden = true;
    img.removeAttribute('src');
    img.alt = '';
    placeholder.hidden = false;
  };
  if (typeof photo.src === 'string' && photo.src.trim()) {
    placeholder.hidden = true;
    img.hidden = false;
    img.alt = photo.alt || photo.caption || '';
    img.onload = () => {
      if (state.lightboxToken !== token) return;
      img.hidden = false;
      placeholder.hidden = true;
    };
    img.onerror = showPlaceholder;
    img.src = photo.src;
  } else {
    img.onload = null;
    img.onerror = null;
    showPlaceholder();
  }
}

function closeLightbox(fromPop = false) {
  if (ui.lightbox.hidden) return;
  ui.lightbox.hidden = true;
  state.lightboxToken += 1;
  ui.lightboxImg.onload = null;
  ui.lightboxImg.onerror = null;
  maybePopOverlayHistory(fromPop);
}

function stepLightbox(delta) {
  const total = state.carouselPhotos.length;
  if (total <= 1) return;
  state.lightboxIndex =
    (state.lightboxIndex + delta + total) % total;
  renderLightbox();
}

function renderStoriesForActive() {
  const placeId = state.activePlaceId;
  if (!placeId) return;
  const stories = Array.isArray(state.storiesByPlace[placeId])
    ? state.storiesByPlace[placeId]
    : [];
  ui.sheetStoriesCount.textContent = `(${stories.length})`;
  ui.sheetStoriesList.replaceChildren();
  ui.sheetStoriesEmpty.hidden = stories.length > 0;
  for (const story of stories) {
    ui.sheetStoriesList.append(createStoryCard(story, placeId));
  }
}

function createStoryCard(story, placeId) {
  const card = document.createElement('article');
  card.className = 'story-card';
  card.dataset.storyId = story.id;

  const meta = document.createElement('div');
  meta.className = 'story-meta';
  const author = Object.prototype.hasOwnProperty.call(AUTHOR_LABELS, story.author)
    ? story.author
    : 'ambos';
  meta.append(
    el('span', `author-chip author-chip--${author}`, AUTHOR_LABELS[author]),
  );
  const dateText = formatShortDate(story.createdAt || story.updatedAt);
  if (dateText) {
    const dateEl = document.createElement('small');
    dateEl.className = 'story-date';
    dateEl.textContent = dateText;
    meta.append(dateEl);
  }

  const text = document.createElement('p');
  text.textContent = story.text;

  const actions = el('div', 'story-actions');
  const editBtn = document.createElement('button');
  editBtn.type = 'button';
  editBtn.className = 'story-action-btn';
  editBtn.setAttribute('aria-label', 'Editar historia');
  editBtn.append(createIcon(EDIT_ICON_PATH), el('span', null, 'Editar'));
  editBtn.addEventListener('click', () => openComposer({ story }));

  const deleteBtn = document.createElement('button');
  deleteBtn.type = 'button';
  deleteBtn.className = 'story-action-btn';
  deleteBtn.setAttribute('aria-label', 'Borrar historia');
  deleteBtn.append(createIcon(DELETE_ICON_PATH), el('span', null, 'Borrar'));
  deleteBtn.addEventListener('click', () =>
    openDeleteModal({ placeId, storyId: story.id }),
  );

  actions.append(editBtn, deleteBtn);
  card.append(meta, text, actions);
  return card;
}

function highlightStoryCard(storyId) {
  if (!storyId) return;
  const cards = ui.sheetStoriesList.querySelectorAll('.story-card');
  for (const card of cards) {
    if (card.dataset.storyId !== storyId) continue;
    card.classList.remove('is-highlight');
    void card.offsetWidth;
    card.classList.add('is-highlight');
    try {
      card.scrollIntoView({
        block: 'nearest',
        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
      });
    } catch {
      // Sin scroll disponible.
    }
    window.setTimeout(() => card.classList.remove('is-highlight'), 2000);
    break;
  }
}

function readLastAuthor() {
  try {
    const value = window.localStorage.getItem(LAST_AUTHOR_KEY);
    if (value && Object.prototype.hasOwnProperty.call(AUTHOR_LABELS, value)) {
      return value;
    }
  } catch {
    // Almacenamiento no disponible.
  }
  return 'ella';
}

function writeLastAuthor(author) {
  try {
    window.localStorage.setItem(LAST_AUTHOR_KEY, author);
  } catch {
    // Ignorar cuota/almacenamiento restringido.
  }
}

function applyAuthorSelection(author, { persist = true } = {}) {
  const valid = Object.prototype.hasOwnProperty.call(AUTHOR_LABELS, author)
    ? author
    : 'ella';
  state.composerAuthor = valid;
  const buttons = ui.composerAuthors.querySelectorAll('.author-chip');
  for (const btn of buttons) {
    const active = btn.dataset.author === valid;
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    btn.classList.toggle('is-active', active);
  }
  if (persist) writeLastAuthor(valid);
}

function setComposerError(message, showRetry = true) {
  if (ui.composerErrorText) {
    ui.composerErrorText.textContent = message || DEFAULT_COMPOSER_ERROR;
  }
  ui.composerRetryBtn.hidden = !showRetry;
  ui.composerError.hidden = false;
}

function hideComposerError() {
  ui.composerError.hidden = true;
}

function openComposer({ story = null } = {}) {
  if (!state.activePlaceId) return;
  state.composer = {
    placeId: state.activePlaceId,
    storyId: story?.id || null,
  };
  ui.composerTitle.textContent = story ? 'Editar historia' : 'Nueva historia';
  ui.composerText.value = story?.text || '';
  ui.composerSaveBtn.disabled = false;
  ui.composerSaveBtn.textContent = 'Guardar';
  hideComposerError();
  const author =
    story?.author && Object.prototype.hasOwnProperty.call(AUTHOR_LABELS, story.author)
      ? story.author
      : readLastAuthor();
  applyAuthorSelection(author, { persist: false });
  ui.composerSheet.hidden = false;
  pushOverlayState();
  requestAnimationFrame(() => {
    try {
      ui.composerText.focus();
      const length = ui.composerText.value.length;
      ui.composerText.setSelectionRange(length, length);
    } catch {
      // Sin foco disponible.
    }
  });
}

function closeComposer(fromPop = false) {
  if (ui.composerSheet.hidden) return;
  ui.composerSheet.hidden = true;
  hideComposerError();
  state.composer = null;
  maybePopOverlayHistory(fromPop);
}

async function saveComposer() {
  if (state.saving) return;
  const comp = state.composer;
  if (!comp) return;
  const text = ui.composerText.value.trim();
  if (!text) {
    setComposerError('Escribe algo antes de guardar.', false);
    ui.composerText.focus();
    return;
  }
  const author = Object.prototype.hasOwnProperty.call(
    AUTHOR_LABELS,
    state.composerAuthor,
  )
    ? state.composerAuthor
    : 'ella';
  writeLastAuthor(author);
  state.saving = true;
  const wasEdit = Boolean(comp.storyId);
  const originalLabel = ui.composerSaveBtn.textContent;
  ui.composerSaveBtn.disabled = true;
  ui.composerSaveBtn.textContent = 'Guardando…';
  hideComposerError();
  try {
    const input = { author, text };
    if (comp.storyId) input.id = comp.storyId;
    const result = await store.saveStory(comp.placeId, input);
    state.storiesByPlace = result?.storiesByPlace || state.storiesByPlace;
    state.syncedAt = result?.syncedAt || state.syncedAt;
    const savedId = result?.story?.id || null;
    closeComposer(false);
    updateSyncAfterMutation();
    updateMapCounter();
    if (state.activePlaceId === comp.placeId) renderStoriesForActive();
    highlightStoryCard(savedId);
    toast(wasEdit ? 'Historia actualizada' : 'Historia guardada');
  } catch (err) {
    setComposerError(
      err && typeof err.message === 'string' && err.message
        ? err.message
        : DEFAULT_COMPOSER_ERROR,
      true,
    );
  } finally {
    state.saving = false;
    ui.composerSaveBtn.disabled = false;
    ui.composerSaveBtn.textContent = originalLabel || 'Guardar';
  }
}

function openDeleteModal({ placeId, storyId }) {
  if (!placeId || !storyId) return;
  if (ui.delModalTitle) {
    ui.delModalTitle.textContent = '¿Borrar esta historia? Desaparecerá para los dos.';
  }
  state.pendingDelete = { kind: 'story', placeId, storyId };
  ui.deleteConfirmBtn.disabled = false;
  ui.deleteCancelBtn.disabled = false;
  ui.deleteModal.hidden = false;
  pushOverlayState();
  requestAnimationFrame(() => {
    try {
      ui.deleteCancelBtn.focus();
    } catch {
      // Sin foco disponible.
    }
  });
}

function openTripDeleteModal(placeId) {
  if (!placeId) return;
  if (ui.delModalTitle) {
    ui.delModalTitle.textContent = '¿Borrar este viaje? Desaparecerá para los dos.';
  }
  state.pendingDelete = { kind: 'trip', placeId };
  ui.deleteConfirmBtn.disabled = false;
  ui.deleteCancelBtn.disabled = false;
  ui.deleteModal.hidden = false;
  pushOverlayState();
  requestAnimationFrame(() => {
    try {
      ui.deleteCancelBtn.focus();
    } catch {
      // Sin foco disponible.
    }
  });
}

function closeDeleteModal(fromPop = false) {
  if (ui.deleteModal.hidden) return;
  ui.deleteModal.hidden = true;
  state.pendingDelete = null;
  maybePopOverlayHistory(fromPop);
}

async function confirmDelete() {
  if (state.deleting) return;
  const target = state.pendingDelete;
  if (!target) return;
  state.deleting = true;
  ui.deleteConfirmBtn.disabled = true;
  ui.deleteCancelBtn.disabled = true;
  try {
    if (target.kind === 'trip') {
      const trips = await store.deleteCustomTrip(target.placeId);
      state.customTrips = Array.isArray(trips)
        ? trips
        : state.customTrips.filter((trip) => trip.id !== target.placeId);
      removePlaceMarker(target.placeId);
      if (state.activePlaceId === target.placeId) state.activePlaceId = null;
      closeDeleteModal(false);
      closePlaceSheet(false);
      buildPlaceStrip();
      updateMapCounter();
      updateCoverCounter();
      updateActiveUi(null);
      updateSyncAfterMutation();
      toast('Viaje borrado');
      return;
    }
    const result = await store.deleteStory(target.placeId, target.storyId);
    state.storiesByPlace = result?.storiesByPlace || state.storiesByPlace;
    state.syncedAt = result?.syncedAt || state.syncedAt;
    closeDeleteModal(false);
    updateSyncAfterMutation();
    updateMapCounter();
    if (state.activePlaceId === target.placeId) renderStoriesForActive();
    toast('Historia borrada');
  } catch {
    toast(target.kind === 'trip' ? 'No se pudo borrar el viaje' : 'No se pudo borrar la historia');
  } finally {
    state.deleting = false;
    ui.deleteConfirmBtn.disabled = false;
    ui.deleteCancelBtn.disabled = false;
  }
}

// ---------- Fotos comprimidas y nuevo viaje ----------

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error('No se pudo leer la foto.'));
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('No se pudo abrir la foto.'));
    img.src = src;
  });
}

async function compressImageFile(file, { maxSide = 1000, quality = 0.8 } = {}) {
  if (!file || typeof file.type !== 'string' || !file.type.startsWith('image/')) {
    throw new Error('El archivo no es una imagen.');
  }
  const dataUrl = await readFileAsDataUrl(file);
  const img = await loadImageElement(dataUrl);
  const width = img.naturalWidth || img.width;
  const height = img.naturalHeight || img.height;
  if (!width || !height) throw new Error('La foto no es válida.');
  const scale = Math.min(1, maxSide / Math.max(width, height));
  const outW = Math.max(1, Math.round(width * scale));
  const outH = Math.max(1, Math.round(height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No se pudo procesar la foto.');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, outW, outH);
  ctx.drawImage(img, 0, 0, outW, outH);
  const src = canvas.toDataURL('image/jpeg', quality);
  if (!src) throw new Error('No se pudo comprimir la foto.');
  return { src, caption: '', alt: '' };
}

async function handleSheetPhotoChange(event) {
  const files = Array.from(event.target.files || []);
  event.target.value = '';
  if (!files.length) return;
  const placeId = state.activePlaceId;
  if (!placeId) return;
  const place = getPlaceById(placeId);
  if (!place || place.id === NEXT_SUMMER.id) return;
  const label = place.name || 'viaje';
  const newPhotos = [];
  for (const file of files) {
    try {
      const photo = await compressImageFile(file);
      photo.alt = `Foto de ${label}`;
      newPhotos.push(photo);
    } catch {
      // Archivo no válido: se omite.
    }
  }
  if (!newPhotos.length) {
    toast('No se pudieron añadir las fotos');
    return;
  }
  try {
    const previousCount = getPlacePhotos(place).length;
    const map = await store.addCustomPhotos(placeId, newPhotos);
    if (map && typeof map === 'object') {
      state.customPhotos = map;
    } else {
      state.customPhotos = {
        ...state.customPhotos,
        [placeId]: [...(state.customPhotos[placeId] || []), ...newPhotos],
      };
    }
    buildPlaceStrip();
    updateCoverCounter();
    const updated = getPlaceById(placeId);
    if (updated && state.activePlaceId === placeId && !ui.placeSheet.hidden) {
      renderPlaceSheet(updated);
      requestAnimationFrame(() => {
        try {
          goToSlide(previousCount);
        } catch {
          // Carrusel aún no disponible.
        }
      });
    }
    toast('Foto añadida');
  } catch {
    toast('No se pudieron guardar las fotos');
  }
}

function hideTripError() {
  ui.tripError.hidden = true;
  ui.tripError.textContent = '';
}

function setTripError(message) {
  ui.tripError.textContent = message || 'No se pudo guardar el viaje.';
  ui.tripError.hidden = false;
}

function renderTripPhotosPreview() {
  ui.tripPhotosPreview.replaceChildren();
  const photos = Array.isArray(state.tripDraft.photos)
    ? state.tripDraft.photos
    : [];
  ui.tripPhotosPreview.hidden = photos.length === 0;
  photos.forEach((photo, index) => {
    const item = el('div', 'trip-photo');
    const img = document.createElement('img');
    img.src = photo.src;
    img.alt = photo.alt || `Foto ${index + 1}`;
    img.loading = 'lazy';
    img.decoding = 'async';
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'trip-photo__remove';
    remove.setAttribute('aria-label', `Quitar foto ${index + 1}`);
    remove.textContent = '×';
    remove.addEventListener('click', () => {
      state.tripDraft.photos.splice(index, 1);
      renderTripPhotosPreview();
    });
    item.append(img, remove);
    ui.tripPhotosPreview.append(item);
  });
}

function openTripSheet() {
  state.tripDraft = { coords: null, coordsLabel: '', photos: [] };
  state.tripPicking = false;
  ui.tripName.value = '';
  ui.tripRegion.value = '';
  ui.tripYear.value = '2026';
  ui.tripAnnual.checked = false;
  ui.tripNote.value = '';
  ui.tripPhotosInput.value = '';
  ui.tripCoordsStatus.textContent = 'Sin ubicación todavía';
  ui.tripSaveBtn.disabled = false;
  ui.tripSaveBtn.textContent = 'Guardar';
  hideTripError();
  renderTripPhotosPreview();
  ui.tripSheet.hidden = false;
  pushOverlayState();
  requestAnimationFrame(() => {
    try {
      ui.tripName.focus();
    } catch {
      // Sin foco disponible.
    }
  });
}

function closeTripSheet(fromPop = false) {
  if (ui.tripSheet.hidden) return;
  ui.tripSheet.hidden = true;
  state.tripPicking = false;
  ui.mapPickBanner.hidden = true;
  ui.mapScreen.classList.remove('is-picking');
  hideTripError();
  maybePopOverlayHistory(fromPop);
}

function startMapPick() {
  if (!state.map) ensureMap();
  if (!state.map) {
    setTripError('El mapa todavía no está listo. Inténtalo de nuevo.');
    return;
  }
  state.tripPicking = true;
  ui.tripSheet.hidden = true;
  ui.placeSheet.hidden = true;
  ui.placeBackdrop.hidden = true;
  ui.mapPickBanner.hidden = false;
  ui.mapScreen.classList.add('is-picking');
  state.map.invalidateSize();
  window.setTimeout(() => {
    if (state.map) state.map.invalidateSize();
  }, 80);
}

function cancelMapPick({ reopenSheet = true } = {}) {
  if (!state.tripPicking) return;
  state.tripPicking = false;
  ui.mapPickBanner.hidden = true;
  ui.mapScreen.classList.remove('is-picking');
  if (reopenSheet) {
    ui.tripSheet.hidden = false;
    hideTripError();
  }
}

function finishMapPick(coords) {
  state.tripDraft.coords = [Number(coords[0]), Number(coords[1])];
  state.tripDraft.coordsLabel = formatCoordsLabel(state.tripDraft.coords);
  ui.tripCoordsStatus.textContent = `Ubicación: ${state.tripDraft.coordsLabel}`;
  cancelMapPick({ reopenSheet: true });
}

function handleMapClick(event) {
  if (!state.tripPicking) return;
  const latlng = event?.latlng;
  if (!latlng) return;
  finishMapPick([latlng.lat, latlng.lng]);
}

async function handleTripGeocode() {
  const name = ui.tripName.value.trim();
  const region = ui.tripRegion.value.trim();
  if (!name && !region) {
    ui.tripCoordsStatus.textContent = 'Escribe el nombre del viaje para buscarlo.';
    try {
      ui.tripName.focus();
    } catch {
      // Sin foco disponible.
    }
    return;
  }
  ui.tripGeocodeBtn.disabled = true;
  ui.tripCoordsStatus.textContent = 'Buscando en el mapa…';
  hideTripError();
  try {
    const query = [name, region].filter(Boolean).join(', ');
    const hit = await geocodeTripQuery(query);
    if (!hit) {
      ui.tripCoordsStatus.textContent =
        'No encontramos el sitio. Prueba con más datos o elige tocando el mapa.';
      return;
    }
    state.tripDraft.coords = hit.coords;
    state.tripDraft.coordsLabel = formatCoordsLabel(hit.coords);
    ui.tripCoordsStatus.textContent = `Ubicación: ${state.tripDraft.coordsLabel}`;
  } catch {
    ui.tripCoordsStatus.textContent =
      'No se pudo buscar ahora. Elige tocando el mapa.';
  } finally {
    ui.tripGeocodeBtn.disabled = false;
  }
}

async function handleTripPhotosChange(event) {
  const files = Array.from(event.target.files || []);
  event.target.value = '';
  if (!files.length) return;
  let added = 0;
  for (const file of files) {
    try {
      const photo = await compressImageFile(file);
      state.tripDraft.photos.push(photo);
      added += 1;
    } catch {
      // Archivo no válido: se omite.
    }
  }
  if (added > 0) {
    renderTripPhotosPreview();
    hideTripError();
  } else {
    toast('No se pudieron añadir las fotos');
  }
}

async function saveTrip() {
  if (state.tripSaving) return;
  const name = ui.tripName.value.trim();
  const region = ui.tripRegion.value.trim();
  const note = ui.tripNote.value.trim();
  const isAnnual = ui.tripAnnual.checked;
  const yearDigits = ui.tripYear.value.replace(/[^0-9]/g, '');
  const year = Number.parseInt(yearDigits, 10) || 2026;
  if (!name) {
    setTripError('Ponle un nombre al viaje.');
    try {
      ui.tripName.focus();
    } catch {
      // Sin foco disponible.
    }
    return;
  }
  hideTripError();
  state.tripSaving = true;
  const originalLabel = ui.tripSaveBtn.textContent;
  ui.tripSaveBtn.disabled = true;
  ui.tripSaveBtn.textContent = 'Guardando…';
  try {
    let coords = state.tripDraft.coords;
    let coordsLabel = state.tripDraft.coordsLabel;
    if (!coords) {
      const query = [name, region].filter(Boolean).join(', ');
      try {
        const hit = await geocodeTripQuery(query);
        if (hit) {
          coords = hit.coords;
          coordsLabel = formatCoordsLabel(hit.coords);
        }
      } catch {
        // Se pedirá marcar en el mapa.
      }
    }
    if (!coords) {
      setTripError(
        'No encontramos el sitio. Pulsa "Elegir tocando el mapa" para marcar el punto exacto.',
      );
      return;
    }
    const photos = state.tripDraft.photos.map((photo) => ({ ...photo }));
    const slug =
      name
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'viaje';
    const id = `custom-${slug}-${Date.now().toString(36)}`;
    const trip = {
      id,
      name,
      region,
      year,
      isAnnual,
      cover: photos[0]?.src || '',
      shortTag: isAnnual ? 'Cada año' : `'${String(year).slice(-2)}`,
      dateLabel: isAnnual ? 'Todos los años' : String(year),
      coords,
      coordsLabel: coordsLabel || formatCoordsLabel(coords),
      memory: '',
      photos,
      isCustom: true,
    };
    const trips = await store.saveCustomTrip(trip);
    state.customTrips = Array.isArray(trips)
      ? trips
      : [...state.customTrips, trip];
    if (note) {
      try {
        const result = await store.saveStory(id, {
          author: readLastAuthor(),
          text: note,
        });
        state.storiesByPlace = result?.storiesByPlace || state.storiesByPlace;
        state.syncedAt = result?.syncedAt || state.syncedAt;
      } catch {
        // El viaje ya está guardado aunque falle la primera nota.
      }
    }
    closeTripSheet(false);
    buildPlaceStrip();
    updateMapCounter();
    updateCoverCounter();
    const storedTrip = getPlaceById(id) || withCustomPhotos(trip);
    if (state.map) addPlaceMarker(storedTrip);
    updateSyncAfterMutation();
    state.activePlaceId = id;
    ui.mapHint.hidden = true;
    if (state.map) {
      const zoom = Math.max(state.map.getZoom() || 5, 6);
      if (prefersReducedMotion()) {
        state.map.setView(coords, zoom, { animate: false });
      } else {
        state.map.flyTo(coords, zoom, { duration: 0.9 });
      }
    }
    openPlaceSheet(id);
    toast('Nuevo viaje añadido');
  } catch (err) {
    setTripError(
      err && typeof err.message === 'string' && err.message
        ? err.message
        : 'No se pudo guardar el viaje.',
    );
  } finally {
    state.tripSaving = false;
    ui.tripSaveBtn.disabled = false;
    ui.tripSaveBtn.textContent = originalLabel || 'Guardar';
  }
}

function pushOverlayState() {
  try {
    const current =
      window.history.state && typeof window.history.state === 'object'
        ? window.history.state
        : {};
    window.history.pushState({ ...current, __frogakOverlay: true }, '');
  } catch {
    // History API no disponible.
  }
}

function maybePopOverlayHistory(fromPop) {
  if (fromPop) return;
  try {
    if (window.history.state && window.history.state.__frogakOverlay) {
      state.suppressPopstate = true;
      window.history.back();
    }
  } catch {
    state.suppressPopstate = false;
  }
}

function closeTopOverlay(fromPop) {
  if (!ui.lightbox.hidden) {
    closeLightbox(fromPop);
    return;
  }
  if (!ui.deleteModal.hidden) {
    closeDeleteModal(fromPop);
    return;
  }
  if (!ui.composerSheet.hidden) {
    closeComposer(fromPop);
    return;
  }
  if (!ui.tripSheet.hidden && !state.tripPicking) {
    closeTripSheet(fromPop);
    return;
  }
  if (!ui.placeSheet.hidden) {
    closePlaceSheet(fromPop);
  }
}

function handlePopstate() {
  if (state.suppressPopstate) {
    state.suppressPopstate = false;
    return;
  }
  if (state.tripPicking) {
    cancelMapPick({ reopenSheet: true });
    return;
  }
  closeTopOverlay(true);
}

function forceCloseOverlays() {
  ui.lightbox.hidden = true;
  state.lightboxToken += 1;
  ui.lightboxImg.onload = null;
  ui.lightboxImg.onerror = null;
  ui.deleteModal.hidden = true;
  ui.composerSheet.hidden = true;
  hideComposerError();
  if (ui.tripSheet) ui.tripSheet.hidden = true;
  state.tripPicking = false;
  state.tripDraft = { coords: null, coordsLabel: '', photos: [] };
  if (ui.mapPickBanner) ui.mapPickBanner.hidden = true;
  if (ui.mapScreen) ui.mapScreen.classList.remove('is-picking');
  hideTripError();
  ui.placeSheet.hidden = true;
  ui.placeBackdrop.hidden = true;
  state.composer = null;
  state.pendingDelete = null;
  state.suppressPopstate = false;
  try {
    window.history.replaceState({}, '');
  } catch {
    // History API no disponible.
  }
}

function resetCustomData() {
  state.customTrips = [];
  state.customPhotos = {};
  if (state.map) mountAllMarkers();
  if (ui.placeStrip) buildPlaceStrip();
  updateMapCounter();
  updateCoverCounter();
}

function handleLock() {
  store.lock();
  forceCloseOverlays();
  state.storiesByPlace = {};
  state.syncedAt = null;
  state.activePlaceId = null;
  state.carouselPhotos = [];
  state.carouselIndex = 0;
  resetCustomData();
  updateActiveUi(null);
  updateMapCounter();
  showAuthScreen();
  ui.authInput.value = '';
  ui.authError.hidden = true;
  ui.authError.textContent = '';
}

function handleGlobalKeydown(event) {
  if (!ui.lightbox.hidden) {
    if (event.key === 'Escape') {
      event.preventDefault();
      closeLightbox(false);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      stepLightbox(-1);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      stepLightbox(1);
    }
    return;
  }
  if (event.key !== 'Escape') return;
  if (!ui.deleteModal.hidden) {
    event.preventDefault();
    closeDeleteModal(false);
  } else if (!ui.composerSheet.hidden) {
    event.preventDefault();
    closeComposer(false);
  } else if (state.tripPicking) {
    event.preventDefault();
    cancelMapPick({ reopenSheet: true });
  } else if (!ui.tripSheet.hidden) {
    event.preventDefault();
    closeTripSheet(false);
  } else if (!ui.placeSheet.hidden) {
    event.preventDefault();
    closePlaceSheet(false);
  }
}

function handleVisibilityChange() {
  if (document.visibilityState !== 'visible') return;
  if (store.getMode() !== 'gist') return;
  if (!store.hasSavedSession()) return;
  if (!ui.authScreen.hidden) return;
  refreshSilently();
}

function handleOnline() {
  if (store.getMode() !== 'gist') return;
  if (!store.hasSavedSession()) return;
  if (!ui.authScreen.hidden) return;
  refreshSilently();
}

function handleOffline() {
  if (store.getMode() !== 'gist') return;
  setSyncStatus('offline', 'Sin conexión');
}

function bindEvents() {
  ui.authToggle.addEventListener('click', handleAuthToggle);
  ui.authForm.addEventListener('submit', handleAuthSubmit);
  ui.authInput.addEventListener('input', () => {
    if (!ui.authError.hidden) {
      ui.authError.hidden = true;
      ui.authError.textContent = '';
    }
  });

  ui.coverOpenBtn.addEventListener('click', openMapScreen);

  ui.mapRecenterBtn.addEventListener('click', () => setMapViewMode('trips'));
  ui.mapViewWorld.addEventListener('click', () => setMapViewMode('world'));
  ui.mapViewTrips.addEventListener('click', () => setMapViewMode('trips'));
  ui.mapRefreshBtn.addEventListener('click', handleManualRefresh);
  ui.mapLockBtn.addEventListener('click', handleLock);
  ui.mapExportBtn.addEventListener('click', handleExport);
  ui.mapNewTripBtn.addEventListener('click', openTripSheet);
  ui.mapPickCancelBtn.addEventListener('click', () =>
    cancelMapPick({ reopenSheet: true }),
  );

  ui.placeBackdrop.addEventListener('click', () => closePlaceSheet(false));
  ui.sheetCloseBtn.addEventListener('click', () => closePlaceSheet(false));
  ui.sheetAddStoryBtn.addEventListener('click', () => openComposer({ story: null }));
  ui.sheetAddFirstBtn.addEventListener('click', () => openComposer({ story: null }));
  ui.sheetQuickNoteBtn.addEventListener('click', () =>
    openComposer({ story: null }),
  );
  ui.sheetQuickPhotoBtn.addEventListener('click', () => {
    try {
      ui.sheetPhotoInput.click();
    } catch {
      // Sin selector de archivos disponible.
    }
  });
  ui.sheetPhotoInput.addEventListener('change', handleSheetPhotoChange);
  ui.sheetCreateTripBtn.addEventListener('click', openTripSheet);
  ui.sheetDeleteTripBtn.addEventListener('click', () => {
    if (state.activePlaceId) openTripDeleteModal(state.activePlaceId);
  });

  ui.sheetCarouselPrev.addEventListener('click', () =>
    goToSlide(state.carouselIndex - 1),
  );
  ui.sheetCarouselNext.addEventListener('click', () =>
    goToSlide(state.carouselIndex + 1),
  );
  ui.sheetCarousel.addEventListener('scroll', handleCarouselScroll, {
    passive: true,
  });
  ui.sheetCarousel.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      goToSlide(state.carouselIndex - 1);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      goToSlide(state.carouselIndex + 1);
    }
  });

  ui.lightboxCloseBtn.addEventListener('click', () => closeLightbox(false));
  ui.lightboxPrevBtn.addEventListener('click', () => stepLightbox(-1));
  ui.lightboxNextBtn.addEventListener('click', () => stepLightbox(1));
  ui.lightbox.addEventListener(
    'touchstart',
    (event) => {
      if (event.touches.length !== 1) {
        state.lightboxTouch.active = false;
        return;
      }
      state.lightboxTouch.active = true;
      state.lightboxTouch.x = event.touches[0].clientX;
      state.lightboxTouch.y = event.touches[0].clientY;
    },
    { passive: true },
  );
  ui.lightbox.addEventListener(
    'touchend',
    (event) => {
      if (!state.lightboxTouch.active) return;
      state.lightboxTouch.active = false;
      const touch = event.changedTouches && event.changedTouches[0];
      if (!touch) return;
      const dx = touch.clientX - state.lightboxTouch.x;
      const dy = touch.clientY - state.lightboxTouch.y;
      if (Math.abs(dx) < 40 || Math.abs(dx) <= Math.abs(dy)) return;
      if (dx < 0) stepLightbox(1);
      else stepLightbox(-1);
    },
    { passive: true },
  );
  ui.lightbox.addEventListener(
    'touchcancel',
    () => {
      state.lightboxTouch.active = false;
    },
    { passive: true },
  );

  ui.composerForm.addEventListener('submit', (event) => {
    event.preventDefault();
    saveComposer();
  });
  ui.composerCancelBtn.addEventListener('click', () => closeComposer(false));
  ui.composerRetryBtn.addEventListener('click', () => saveComposer());
  ui.composerAuthors.addEventListener('click', (event) => {
    const target = event.target instanceof Element
      ? event.target.closest('.author-chip')
      : null;
    if (!target) return;
    const author = target.dataset.author;
    if (author) applyAuthorSelection(author, { persist: true });
  });
  ui.composerText.addEventListener('input', () => {
    if (!ui.composerError.hidden) hideComposerError();
  });

  ui.tripForm.addEventListener('submit', (event) => {
    event.preventDefault();
    saveTrip();
  });
  ui.tripCancelBtn.addEventListener('click', () => closeTripSheet(false));
  ui.tripGeocodeBtn.addEventListener('click', handleTripGeocode);
  ui.tripPickMapBtn.addEventListener('click', startMapPick);
  ui.tripPhotosBtn.addEventListener('click', () => {
    try {
      ui.tripPhotosInput.click();
    } catch {
      // Sin selector de archivos disponible.
    }
  });
  ui.tripPhotosInput.addEventListener('change', handleTripPhotosChange);
  ui.tripName.addEventListener('input', () => {
    if (!ui.tripError.hidden) hideTripError();
  });

  ui.deleteCancelBtn.addEventListener('click', () => closeDeleteModal(false));
  ui.deleteConfirmBtn.addEventListener('click', confirmDelete);

  document.addEventListener('keydown', handleGlobalKeydown);
  window.addEventListener('popstate', handlePopstate);
  document.addEventListener('visibilitychange', handleVisibilityChange);
  window.addEventListener('online', handleOnline);
  window.addEventListener('offline', handleOffline);
}

async function loadCustomData() {
  try {
    const [trips, photos] = await Promise.all([
      store.loadCustomTrips(),
      store.loadCustomPhotos(),
    ]);
    state.customTrips = Array.isArray(trips) ? trips : [];
    state.customPhotos =
      photos && typeof photos === 'object' && !Array.isArray(photos)
        ? photos
        : {};
  } catch {
    state.customTrips = [];
    state.customPhotos = {};
  }
}

async function init() {
  fillCoverTexts();
  await loadCustomData();
  buildPlaceStrip();
  applyModeUi();
  state.composerAuthor = readLastAuthor();
  applyAuthorSelection(state.composerAuthor, { persist: false });
  updateMapCounter();
  updateCoverCounter();
  bindEvents();

  if (store.requiresAuth()) {
    if (store.hasSavedSession()) {
      try {
        await loadStoriesFromStore({ silent: true });
        await refreshCustomDataIfChanged();
        showCoverScreen();
        startPassiveSync();
      } catch (err) {
        store.lock();
        showAuthScreen(
          err?.message || 'Vuelve a introducir la contraseña para entrar.',
        );
      }
    } else {
      showAuthScreen();
    }
  } else {
    try {
      await loadStoriesFromStore({ silent: true });
    } catch {
      // Sin sesión guardada no debería fallar; la portada sigue disponible.
    }
    showCoverScreen();
  }
}

init().catch(() => {
  showCoverScreen();
});
