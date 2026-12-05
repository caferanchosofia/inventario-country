import {
  DEFAULT_CATEGORIES,
  DEFAULT_PRODUCTS,
  DEFAULT_RECORDS,
} from './defaultCatalog';

const STORAGE_KEY = 'country_wings_pwa_v1';

// Tracks whether a real Node/Express backend is reachable (false on Netlify/Cloudflare static hosting)
let backendConnected = false;

export function isBackendConnected() {
  return backendConnected;
}

export function buildDefaultOfflineState() {
  const initialWeekId = 'week-2026-11-30';
  return {
    categories: DEFAULT_CATEGORIES,
    products: DEFAULT_PRODUCTS,
    activeWeekId: initialWeekId,
    weeks: [
      {
        id: initialWeekId,
        startDate: '2026-11-30',
        dateLabel: 'Lunes 30 Noviembre del 2026',
        status: 'open',
        notes: '',
        createdAt: new Date().toISOString(),
        records: { ...DEFAULT_RECORDS },
      },
    ],
    updatedAt: new Date().toISOString(),
  };
}

export function readLocalState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed?.products) && Array.isArray(parsed?.weeks)) {
      return parsed;
    }
  } catch (e) {
    console.warn('Could not parse local state:', e);
  }
  return null;
}

export function writeLocalState(state) {
  try {
    const payload = {
      ...state,
      updatedAt: new Date().toISOString(),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch (e) {
    console.warn('Could not save local state:', e);
  }
}

export async function fetchWithTimeout(url, options = {}, timeoutMs = 2000) {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    clearTimeout(id);
    return res;
  } catch (err) {
    clearTimeout(id);
    throw err;
  }
}

export async function loadInitialAppState() {
  const local = readLocalState();

  try {
    const res = await fetchWithTimeout('/api/state', {}, 2000);
    const contentType = res.headers.get('content-type') || '';
    if (!res.ok || !contentType.includes('application/json')) {
      throw new Error('Static/Offline mode');
    }
    const server = await res.json();
    backendConnected = true;

    if (
      local?.updatedAt &&
      server?.updatedAt &&
      new Date(local.updatedAt).getTime() > new Date(server.updatedAt).getTime() + 1000
    ) {
      try {
        await fetchWithTimeout(
          '/api/restore',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(local),
          },
          2500
        );
        return { state: local, isOffline: false };
      } catch {
        backendConnected = false;
        return { state: local, isOffline: true };
      }
    }

    writeLocalState(server);
    return { state: server, isOffline: false };
  } catch {
    backendConnected = false;
    const fallback = local || buildDefaultOfflineState();
    writeLocalState(fallback);
    return { state: fallback, isOffline: true };
  }
}
