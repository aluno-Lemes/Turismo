import { STORAGE_KEYS } from '../config.js';
import { getSeedData, getSeedUsers } from './seed.js';

/**
 * Adaptador de persistência local.
 * Quando migrar para Firebase Firestore ou Supabase, basta substituir
 * a implementação deste arquivo e do auth.service.js.
 */
let state = null;

function ensureLoaded() {
  if (state) return state;
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.DB);
    state = raw ? JSON.parse(raw) : getSeedData();
    if (!state.clientes) state.clientes = [];
    if (!state.viagens) state.viagens = [];
    if (!state.reservas) state.reservas = [];
    if (!raw) save();
  } catch {
    state = getSeedData();
    save();
  }
  return state;
}

function save() {
  localStorage.setItem(STORAGE_KEYS.DB, JSON.stringify(state));
}

export const store = {
  load() {
    return ensureLoaded();
  },
  reset() {
    state = getSeedData();
    save();
    return state;
  },
  getCollection(name) {
    return ensureLoaded()[name] || [];
  },
  commit() {
    save();
  },
  getUsers() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.USERS);
      if (!raw) {
        const seed = getSeedUsers();
        localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(seed));
        return seed;
      }
      return JSON.parse(raw);
    } catch {
      return getSeedUsers();
    }
  },
  saveUsers(list) {
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(list));
  }
};