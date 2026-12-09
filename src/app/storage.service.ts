import { Injectable } from '@angular/core';
import { Item, User } from './models';

export interface StoredState {
  items: Item[];
  queue: Item[];
  users: User[];
  categorias: string[];
}

const DB_NAME = 'findit-db';
const DB_VERSION = 1;
const STORE_STATE = 'state';
const STORE_PHOTOS_FALLBACK = 'fotos';
const STATE_KEY = 'app-state';
const PHOTO_CACHE_NAME = 'findit-fotos-v1';
const DATA_CACHE_NAME = 'findit-datos-v1';
const DATA_CACHE_KEY = '/findit-cache/estado.json';

/**
 * Almacenamiento PWA sin conexión:
 * - Cache Storage (`findit-fotos-v1`) guarda las imágenes binarias de los reportes.
 * - IndexedDB (`findit-db`) guarda múltiples reportes, cola offline, usuarios y categorías.
 * - Si algún navegador/contexto no soporta Cache API (ej. HTTP en red local sin HTTPS),
 *   usa IndexedDB como respaldo transparente para las imágenes.
 */
@Injectable({ providedIn: 'root' })
export class StorageService {
  private dbPromise: Promise<IDBDatabase> | null = null;
  private objectUrls = new Map<string, string>();

  get supportsCacheApi(): boolean {
    return typeof window !== 'undefined' && 'caches' in window;
  }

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

  // =================== ESTADO (REPORTES, COLA OFFLINE, USUARIOS) ===================

  async saveState(state: StoredState): Promise<void> {
    // Guardar en IndexedDB (principal)
    try {
      await this.idbPut(STORE_STATE, STATE_KEY, state);
    } catch { /* intentar respaldo en Cache Storage */ }

    // Espejo en Cache Storage para disponibilidad offline inmediata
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
    // 1. Intentar leer desde IndexedDB
    try {
      const state = await this.idbGet<StoredState>(STORE_STATE, STATE_KEY);
      if (state) return state;
    } catch { /* probar Cache Storage */ }

    // 2. Respaldo desde Cache Storage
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

  /** Guarda una imagen (Blob) en Cache Storage y devuelve su llave y Object URL lista para <img>. */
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

  /** Recupera una imagen desde Cache Storage (o respaldo IndexedDB) y devuelve su Object URL. */
  async getPhotoUrl(key: string): Promise<string | undefined> {
    if (!key) return undefined;
    const cachedUrl = this.objectUrls.get(key);
    if (cachedUrl) return cachedUrl;

    let blob: Blob | undefined;

    if (this.supportsCacheApi) {
      try {
        const cache = await caches.open(PHOTO_CACHE_NAME);
        const res = await cache.match(key);
        if (res) blob = await res.blob();
      } catch { /* probar respaldo IndexedDB */ }
    }

    if (!blob) {
      try {
        blob = await this.idbGet<Blob>(STORE_PHOTOS_FALLBACK, key);
      } catch { /* ignorar */ }
    }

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
      try {
        await caches.delete(PHOTO_CACHE_NAME);
      } catch { /* ignorar */ }
    }
    try {
      await this.idbClear(STORE_PHOTOS_FALLBACK);
    } catch { /* ignorar */ }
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
      return await new Promise<number>((resolve) => {
        const tx = db.transaction(STORE_PHOTOS_FALLBACK, 'readonly');
        const req = tx.objectStore(STORE_PHOTOS_FALLBACK).count();
        req.onsuccess = () => resolve(req.result || 0);
        req.onerror = () => resolve(0);
      });
    } catch {
      return 0;
    }
  }

  // =================== UTILIDADES DE IMAGEN ===================

  /**
   * Comprime y redimensiona imágenes grandes (máx. 1280px) para ahorrar caché y
   * acelerar el renderizado offline sin perder calidad visual apreciable.
   */
  async optimizeImage(file: File, maxDim = 1280, quality = 0.82): Promise<Blob> {
    try {
      const imgUrl = URL.createObjectURL(file);
      try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = () => reject(new Error('No se pudo leer la imagen'));
          el.src = imgUrl;
        });

        let { width, height } = img;
        if (width <= maxDim && height <= maxDim && file.size <= 500 * 1024) {
          return file;
        }
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return file;
        ctx.drawImage(img, 0, 0, width, height);

        const mime = file.type === 'image/png' ? 'image/webp' : file.type;
        const compressed = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(b => resolve(b), mime, quality)
        );
        return compressed && compressed.size < file.size ? compressed : file;
      } finally {
        URL.revokeObjectURL(imgUrl);
      }
    } catch {
      return file;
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
      for (let i = 0; i < bin.length; i++) {
        bytes[i] = bin.charCodeAt(i);
      }
      return new Blob([bytes], { type: mime });
    } catch {
      return null;
    }
  }
}
