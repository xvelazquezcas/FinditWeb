import { Injectable } from '@angular/core';
import { Comunidad, Item, Notif, User } from '../models/models';

export interface StoredState {
  items: Item[];
  queue: Item[];
  users: User[];
  categorias: string[];
  comunidades?: Comunidad[];
  notifs?: Notif[];
}

const DB_NAME = 'findit-db';
const DB_VERSION = 1;
const STORE_STATE = 'state';
const STORE_PHOTOS_FALLBACK = 'fotos';
const STATE_KEY = 'app-state';
const PHOTO_CACHE_NAME = 'findit-fotos-v1';
const DATA_CACHE_NAME = 'findit-datos-v1';
const DATA_CACHE_KEY = '/findit-cache/estado.json';

const KEY_SESSION = 'findit-session';
const KEY_TOKEN = 'findit-jwt';
const KEY_THEME = 'findit-tema';
const KEY_COMUNIDAD = 'findit-comunidad-id';
const KEY_LEGACY = 'findit';

/**
 * Adaptador único de almacenamiento PWA:
 * - Cache Storage (`findit-fotos-v1`): guarda imágenes binarias de reportes.
 * - IndexedDB (`findit-db`) + espejo Cache Storage (`findit-datos-v1`): guarda reportes, cola offline, comunidades y usuarios.
 * - Preferencias ligeras (sesión, token JWT, tema, comunidad seleccionada): encapsuladas aquí para que ningún componente acceda directo a localStorage.
 */
@Injectable({ providedIn: 'root' })
export class StorageService {
  private dbPromise: Promise<IDBDatabase> | null = null;
  private objectUrls = new Map<string, string>();

  get supportsCacheApi(): boolean {
    return typeof window !== 'undefined' && 'caches' in window;
  }

  // =================== PREFERENCIAS LIGERAS (SESIÓN / TOKEN / TEMA) ===================

  getPref(key: string): string | null {
    try { return localStorage.getItem(key); } catch { return null; }
  }

  setPref(key: string, value: string): void {
    try { localStorage.setItem(key, value); } catch { /* ignorar */ }
  }

  removePref(key: string): void {
    try { localStorage.removeItem(key); } catch { /* ignorar */ }
  }

  getSessionEmail(): string | null { return this.getPref(KEY_SESSION); }
  setSessionEmail(email: string | null): void {
    if (email) this.setPref(KEY_SESSION, email);
    else this.removePref(KEY_SESSION);
  }

  getToken(): string | null { return this.getPref(KEY_TOKEN); }
  setToken(token: string | null): void {
    if (token) this.setPref(KEY_TOKEN, token);
    else this.removePref(KEY_TOKEN);
  }
  clearAuthToken(): void { this.removePref(KEY_TOKEN); }

  getTheme(): string | null { return this.getPref(KEY_THEME); }
  setTheme(tema: string): void { this.setPref(KEY_THEME, tema); }

  getSelectedComunidadId(): number | null {
    const raw = this.getPref(KEY_COMUNIDAD);
    if (!raw) return null;
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? n : null;
  }

  setSelectedComunidadId(id: number | null): void {
    if (id) this.setPref(KEY_COMUNIDAD, String(id));
    else this.removePref(KEY_COMUNIDAD);
  }

  getLegacyRawState(): string | null { return this.getPref(KEY_LEGACY); }
  clearLegacyRawState(): void { this.removePref(KEY_LEGACY); }

  // =================== INDEXEDDB ===================

  private openDb(): Promise<IDBDatabase> {
    if (this.dbPromise) return this.dbPromise;
    this.dbPromise = new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('IndexedDB no disponible'));
        return;
      }
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_STATE)) {
          db.createObjectStore(STORE_STATE);
        }
        if (!db.objectStoreNames.contains(STORE_PHOTOS_FALLBACK)) {
          db.createObjectStore(STORE_PHOTOS_FALLBACK);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('No se pudo abrir IndexedDB'));
    });
    return this.dbPromise;
  }

  private async idbGet<T>(storeName: string, key: string): Promise<T | undefined> {
    const db = await this.openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).get(key);
      req.onsuccess = () => resolve(req.result as T | undefined);
      req.onerror = () => reject(req.error);
    });
  }

  private async idbPut(storeName: string, key: string, value: unknown): Promise<void> {
    const db = await this.openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  private async idbDelete(storeName: string, key: string): Promise<void> {
    const db = await this.openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  private async idbClear(storeName: string): Promise<void> {
    const db = await this.openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  // =================== ESTADO OFFLINE (REPORTES, COLA, COMUNIDADES, USUARIOS) ===================

  async saveState(state: StoredState): Promise<void> {
    try {
      await this.idbPut(STORE_STATE, STATE_KEY, state);
    } catch { /* intentar espejo en Cache Storage */ }

    if (this.supportsCacheApi) {
      try {
        const cache = await caches.open(DATA_CACHE_NAME);
        const res = new Response(JSON.stringify(state), {
          headers: { 'Content-Type': 'application/json' }
        });
        await cache.put(DATA_CACHE_KEY, res);
      } catch { /* ignorar */ }
    }
  }

  async loadState(): Promise<StoredState | null> {
    try {
      const state = await this.idbGet<StoredState>(STORE_STATE, STATE_KEY);
      if (state) return state;
    } catch { /* probar respaldo Cache Storage */ }

    if (this.supportsCacheApi) {
      try {
        const cache = await caches.open(DATA_CACHE_NAME);
        const res = await cache.match(DATA_CACHE_KEY);
        if (res) return (await res.json()) as StoredState;
      } catch { /* ignorar */ }
    }
    return null;
  }

  // =================== FOTOS EN CACHE STORAGE ===================

  photoKeyFor(itemId: number): string {
    return `/findit-cache/fotos/item-${itemId}`;
  }

  async savePhoto(itemId: number, blob: Blob): Promise<{ key: string; url: string }> {
    const key = this.photoKeyFor(itemId);
    let saved = false;

    if (this.supportsCacheApi) {
      try {
        const cache = await caches.open(PHOTO_CACHE_NAME);
        const response = new Response(blob, {
          headers: {
            'Content-Type': blob.type || 'image/jpeg',
            'Cache-Control': 'max-age=31536000'
          }
        });
        await cache.put(key, response);
        saved = true;
      } catch { /* usar respaldo IndexedDB */ }
    }

    if (!saved) {
      await this.idbPut(STORE_PHOTOS_FALLBACK, key, blob);
    }

    const prev = this.objectUrls.get(key);
    if (prev) URL.revokeObjectURL(prev);
    const url = URL.createObjectURL(blob);
    this.objectUrls.set(key, url);
    return { key, url };
  }

  async getPhotoBlob(key: string): Promise<Blob | undefined> {
    if (!key) return undefined;
    if (this.supportsCacheApi) {
      try {
        const cache = await caches.open(PHOTO_CACHE_NAME);
        const res = await cache.match(key);
        if (res) return await res.blob();
      } catch { /* probar respaldo IndexedDB */ }
    }
    try {
      return await this.idbGet<Blob>(STORE_PHOTOS_FALLBACK, key);
    } catch {
      return undefined;
    }
  }

  async getPhotoUrl(key: string): Promise<string | undefined> {
    if (!key) return undefined;
    const cachedUrl = this.objectUrls.get(key);
    if (cachedUrl) return cachedUrl;
    const blob = await this.getPhotoBlob(key);
    if (!blob) return undefined;
    const url = URL.createObjectURL(blob);
    this.objectUrls.set(key, url);
    return url;
  }

  async deletePhoto(key?: string): Promise<void> {
    if (!key) return;
    const existing = this.objectUrls.get(key);
    if (existing) {
      URL.revokeObjectURL(existing);
      this.objectUrls.delete(key);
    }
    if (this.supportsCacheApi) {
      try {
        const cache = await caches.open(PHOTO_CACHE_NAME);
        await cache.delete(key);
      } catch { /* ignorar */ }
    }
    try {
      await this.idbDelete(STORE_PHOTOS_FALLBACK, key);
    } catch { /* ignorar */ }
  }

  async clearPhotos(): Promise<void> {
    for (const url of this.objectUrls.values()) {
      URL.revokeObjectURL(url);
    }
    this.objectUrls.clear();
    if (this.supportsCacheApi) {
      try { await caches.delete(PHOTO_CACHE_NAME); } catch { /* ignorar */ }
    }
    try { await this.idbClear(STORE_PHOTOS_FALLBACK); } catch { /* ignorar */ }
  }

  async countPhotos(): Promise<number> {
    if (this.supportsCacheApi) {
      try {
        const cache = await caches.open(PHOTO_CACHE_NAME);
        const keys = await cache.keys();
        if (keys.length) return keys.length;
      } catch { /* ignorar */ }
    }
    try {
      const db = await this.openDb();
      return await new Promise<number>(resolve => {
        const tx = db.transaction(STORE_PHOTOS_FALLBACK, 'readonly');
        const req = tx.objectStore(STORE_PHOTOS_FALLBACK).count();
        req.onsuccess = () => resolve(req.result || 0);
        req.onerror = () => resolve(0);
      });
    } catch {
      return 0;
    }
  }

  /** Convierte un Data URL legado (de localStorage) a Blob para migrarlo a Cache Storage. */
  dataUrlToBlob(dataUrl: string): Blob | null {
    try {
      const [header, b64] = dataUrl.split(',');
      if (!header || !b64) return null;
      const mimeMatch = header.match(/data:([^;]+);base64/);
      const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return new Blob([bytes], { type: mime });
    } catch {
      return null;
    }
  }
}
