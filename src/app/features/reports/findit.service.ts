import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { CAT, Item, SEED, SEED_COMUNIDADES, SEED_USERS, Tipo } from '../../core/models/models';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';
import { StorageService } from '../../core/services/storage.service';

interface ObjetoApiDto {
  id: number;
  tipo: string;
  titulo: string;
  desc: string;
  cat: string;
  lugar: string;
  fecha: string;
  latitud?: number | null;
  longitud?: number | null;
  foto?: string | null;
  autor?: string;
  autorId?: string;
  comunidadId?: number;
  estado?: string;
  moderacion?: string | null;
  solicitudes?: string[];
}

/**
 * Servicio de dominio de reportes de objetos perdidos y encontrados:
 * - Sincronizado con API-FindIt (`/api/Objetos` con multipart/form-data y JWT Bearer).
 * - Respaldo 100% offline-first: guarda reportes en IndexedDB (`findit-db`) y fotos en Cache Storage (`findit-fotos-v1`).
 * - Al recuperar conexión, envía automáticamente los reportes y fotos pendientes desde `queue` hacia la API.
 */
@Injectable({ providedIn: 'root' })
export class FinditService {
  private http = inject(HttpClient);
  private storage = inject(StorageService);
  private auth = inject(AuthService);
  private notif = inject(NotificationService);

  categorias: string[] = Object.keys(CAT);

  // Filtros de la pantalla de inicio
  filt: 'all' | Tipo = 'all';
  q = '';
  fCat = '';
  fLugar = '';
  fFecha = '';
  fEstado: 'activo' | 'recuperado' | 'todos' = 'activo';

  online = typeof navigator !== 'undefined' ? navigator.onLine : true;
  items: Item[] = SEED.slice();
  queue: Item[] = [];
  install = true;
  last: Item | null = null;
  cachedPhotosCount = 0;
  objetosApiConnected = false;

  private saveChain: Promise<void> = Promise.resolve();
  private initialized = false;
  private syncing = false;

  constructor() {
    this.auth.registerPersistHook(() => this.save());
    this.notif.registerPersistHook(() => this.save());

    if (typeof window !== 'undefined') {
      window.addEventListener('offline', () => { if (this.online) this.setOnline(false); });
      window.addEventListener('online', () => { if (!this.online) this.setOnline(true); });
    }
  }

  /**
   * Inicializa datos offline desde IndexedDB/Cache Storage, hidrata AuthService,
   * descarga objetos reales desde API-FindIt (si hay conexión) y reconstruye fotos cacheadas.
   */
  async init(): Promise<void> {
    if (this.initialized) return;
    this.initialized = true;

    try {
      let saved = await this.storage.loadState();

      // Migración automática única desde localStorage legado (si existía)
      if (!saved) {
        const legacyRaw = this.storage.getLegacyRawState();
        if (legacyRaw) {
          try {
            const legacy = JSON.parse(legacyRaw);
            if (legacy) {
              saved = {
                items: legacy.items || SEED.slice(),
                queue: legacy.queue || [],
                users: legacy.users?.length ? legacy.users : SEED_USERS.map(u => ({ ...u })),
                categorias: legacy.categorias?.length ? legacy.categorias : Object.keys(CAT),
                comunidades: SEED_COMUNIDADES.map(c => ({ ...c }))
              };
              await this.migrateBase64Photos(saved.items);
              await this.migrateBase64Photos(saved.queue);
              await this.storage.saveState({
                items: saved.items.map(i => this.serializeItem(i)),
                queue: saved.queue.map(i => this.serializeItem(i)),
                users: saved.users,
                categorias: saved.categorias,
                comunidades: saved.comunidades
              });
              this.storage.clearLegacyRawState();
            }
          } catch { /* ignorar datos corruptos */ }
        }
      }

      if (saved) {
        this.items = saved.items || this.items;
        this.queue = saved.queue || [];
        if (saved.categorias?.length) this.categorias = saved.categorias;
      }

      await this.auth.hydrate(saved?.users, saved?.comunidades);
      this.notif.hydrate(saved?.notifs);
      await this.hydratePhotos(this.items);
      await this.hydratePhotos(this.queue);

      // Si hay conexión, refrescar lista real desde API-FindIt y sincronizar pendientes
      if (this.online) {
        await this.loadObjetosFromApi();
        if (this.queue.length && this.storage.getToken()) {
          await this.sincronizarPendientes();
        }
        if (this.storage.getToken()) {
          await this.notif.loadFromApi();
          this.notif.startPolling();
        }
      }

      this.cachedPhotosCount = await this.storage.countPhotos();
    } catch { /* arrancar con datos locales si falla el almacenamiento */ }
  }

  private mapApiToItem(d: ObjetoApiDto): Item {
    const tipo: Tipo = d.tipo === 'found' ? 'found' : 'lost';
    return {
      id: d.id,
      tipo,
      titulo: d.titulo,
      desc: d.desc || '',
      cat: d.cat || 'Otros',
      lugar: d.lugar || '',
      fecha: d.fecha || '',
      coords: d.latitud != null && d.longitud != null
        ? { lat: d.latitud, lng: d.longitud }
        : undefined,
      foto: d.foto || undefined,
      autor: d.autor || undefined,
      autorId: d.autorId || undefined,
      comunidadId: d.comunidadId,
      estado: d.estado === 'recuperado' ? 'recuperado' : 'activo',
      moderacion: d.moderacion === 'revision' ? 'revision' : undefined,
      solicitudes: Array.isArray(d.solicitudes) ? d.solicitudes : [],
      sincronizado: true
    };
  }

  /** Obtiene la versión más reciente de un reporte desde GET /api/Objetos/{id} (solicitudes y estado actualizados). */
  async refreshItem(id: number): Promise<Item | undefined> {
    if (this.online) {
      try {
        const dto = await firstValueFrom(
          this.http.get<ObjetoApiDto>(`${environment.apiUrl}/Objetos/${id}`)
        );
        if (dto) {
          const updated = this.mapApiToItem(dto);
          const idx = this.items.findIndex(i => i.id === id);
          if (idx >= 0) {
            if (this.items[idx].fotoKey) {
              updated.fotoKey = this.items[idx].fotoKey;
              if (!updated.foto) updated.foto = this.items[idx].foto;
            }
            this.items[idx] = updated;
          } else {
            this.items.unshift(updated);
          }
          await this.save();
          return updated;
        }
      } catch { /* usar copia local */ }
    }
    return this.allItems().find(i => i.id === id);
  }

  /** Descarga reportes reales desde GET /api/Objetos y los guarda en caché offline. */
  async loadObjetosFromApi(): Promise<void> {
    if (!this.online) {
      this.objetosApiConnected = false;
      return;
    }

    try {
      const comId = this.auth.selectedComunidadId;
      const url = comId && !this.auth.isAdmin
        ? `${environment.apiUrl}/Objetos?comunidadId=${comId}`
        : `${environment.apiUrl}/Objetos`;

      const list = await firstValueFrom(this.http.get<ObjetoApiDto[]>(url));
      if (Array.isArray(list)) {
        const localById = new Map(this.items.map(i => [i.id, i]));
        this.items = list.map(dto => {
          const mapped = this.mapApiToItem(dto);
          const existing = localById.get(mapped.id);
          if (existing?.fotoKey) {
            mapped.fotoKey = existing.fotoKey;
            if (!mapped.foto && existing.foto) mapped.foto = existing.foto;
          }
          return mapped;
        });
        this.objetosApiConnected = true;
        this.auth.apiConnected = true;
        await this.save();
      }
    } catch {
      this.objetosApiConnected = false;
    }
  }

  private buildObjetoFormData(it: Item, fotoBlob?: Blob | null): FormData {
    const fd = new FormData();
    fd.append('Tipo', it.tipo);
    fd.append('Titulo', it.titulo);
    fd.append('Desc', it.desc || '');
    fd.append('Cat', it.cat || 'Otros');
    fd.append('Lugar', it.lugar);
    fd.append('Fecha', it.fecha || new Date().toISOString().slice(0, 10));
    if (it.coords) {
      fd.append('Latitud', String(it.coords.lat));
      fd.append('Longitud', String(it.coords.lng));
    }
    if (it.comunidadId) {
      fd.append('ComunidadId', String(it.comunidadId));
    }
    if (fotoBlob) {
      const ext = fotoBlob.type === 'image/png' ? 'png' : fotoBlob.type === 'image/webp' ? 'webp' : 'jpg';
      fd.append('Foto', fotoBlob, `objeto-${it.id}.${ext}`);
    }
    return fd;
  }

  private async postItemToApi(it: Item, fotoBlob?: Blob | null): Promise<Item | null> {
    if (!this.online || !this.storage.getToken()) return null;
    const fd = this.buildObjetoFormData(it, fotoBlob);
    const res = await firstValueFrom(
      this.http.post<ObjetoApiDto>(`${environment.apiUrl}/Objetos`, fd)
    );
    const created = this.mapApiToItem(res);
    // Conservar copia en Cache Storage para que la foto siga visible sin conexión
    if (fotoBlob) {
      const { key, url } = await this.storage.savePhoto(created.id, fotoBlob);
      created.fotoKey = key;
      if (!created.foto) created.foto = url;
      if (it.fotoKey && it.fotoKey !== key) {
        await this.storage.deletePhoto(it.fotoKey);
      }
    }
    this.objetosApiConnected = true;
    this.auth.apiConnected = true;
    return created;
  }

  private async migrateBase64Photos(list: Item[]): Promise<void> {
    for (const it of list) {
      if (it.foto && it.foto.startsWith('data:image/') && !it.fotoKey) {
        const blob = this.storage.dataUrlToBlob(it.foto);
        if (blob) {
          const { key, url } = await this.storage.savePhoto(it.id, blob);
          it.fotoKey = key;
          it.foto = url;
        }
      }
    }
  }

  private async hydratePhotos(list: Item[]): Promise<void> {
    await Promise.all(list.map(async it => {
      if (it.fotoKey) {
        const url = await this.storage.getPhotoUrl(it.fotoKey);
        // Si estamos offline o no tiene URL remota, usar el Blob de Cache Storage
        if (url && (!it.foto || !this.online || it.foto.startsWith('blob:'))) {
          it.foto = url;
        }
      }
    }));
  }

  private serializeItem(it: Item): Item {
    const copy: Item = { ...it };
    if (copy.foto && copy.foto.startsWith('blob:')) {
      delete copy.foto;
    }
    return copy;
  }

  save(): Promise<void> {
    const snapshot = {
      items: this.items.map(i => this.serializeItem(i)),
      queue: this.queue.map(i => this.serializeItem(i)),
      users: this.auth.users.map(u => ({ ...u })),
      categorias: this.categorias.slice(),
      comunidades: this.auth.comunidades.map(c => ({ ...c })),
      notifs: this.notif.notifs.slice(0, 50)
    };
    this.saveChain = this.saveChain
      .then(() => this.storage.saveState(snapshot))
      .catch(() => { /* ignorar error de cuota */ });
    return this.saveChain;
  }

  // =================== REPORTES ===================

  allItems(): Item[] {
    return this.queue.concat(this.items);
  }

  esAutor(it: Item): boolean {
    return !!this.auth.user && it.autor?.toLowerCase() === this.auth.user.email.toLowerCase();
  }

  visibles(): Item[] {
    return this.allItems().filter(
      i => i.moderacion !== 'revision' || this.auth.isAdmin || this.esAutor(i)
    );
  }

  get stats(): { activos: number; revision: number; recuperados: number; usuarios: number } {
    const todos = this.allItems();
    return {
      activos: todos.filter(i => i.moderacion !== 'revision' && (i.estado || 'activo') === 'activo').length,
      revision: todos.filter(i => i.moderacion === 'revision').length,
      recuperados: todos.filter(i => i.estado === 'recuperado').length,
      usuarios: this.auth.users.length
    };
  }

  /** Marca publicación para revisión en API-FindIt (`/api/Objetos/{id}/revision`) y reporta al usuario si aplica. */
  async marcarRevision(it: Item, motivo = 'Publicación inapropiada o falsa'): Promise<void> {
    it.moderacion = 'revision';
    await this.save();

    if (this.online && this.storage.getToken() && it.sincronizado) {
      try {
        await firstValueFrom(this.http.patch(`${environment.apiUrl}/Objetos/${it.id}/revision`, {}));
      } catch { /* mantener registro local */ }

      if (it.autorId && it.autorId !== this.auth.user?.id) {
        try {
          await firstValueFrom(
            this.http.post(`${environment.apiUrl}/ReportesUsuarios`, {
              usuarioReportadoId: it.autorId,
              motivo,
              descripcion: `Reporte sobre publicación "${it.titulo}" en ${it.lugar}.`
            })
          );
        } catch { /* ignorar */ }
      }
    }

    this.notif.toast('Gracias. Un administrador revisará la publicación');
  }

  aprobar(it: Item): void {
    delete it.moderacion;
    void this.save();
    if (this.online && this.storage.getToken() && it.sincronizado) {
      void firstValueFrom(this.http.patch(`${environment.apiUrl}/Objetos/${it.id}/aprobar`, {})).catch(() => {});
    }
    this.notif.toast('Publicación aprobada');
  }

  solicitar(it: Item): void {
    const em = this.auth.user?.email?.toLowerCase();
    if (!em) return;
    it.solicitudes = it.solicitudes || [];
    if (!it.solicitudes.some(s => s.toLowerCase() === em)) it.solicitudes.push(em);
    void this.save();
    if (this.online && this.storage.getToken() && it.sincronizado) {
      void firstValueFrom(this.http.post(`${environment.apiUrl}/Objetos/${it.id}/solicitar`, {})).catch(() => {});
    }
    this.notif.toast(
      it.tipo === 'found'
        ? 'Solicitud de recuperación enviada al autor'
        : 'Aviso enviado: notificamos al dueño que lo encontraste'
    );
  }

  contactar(it: Item): void {
    if (this.online && this.storage.getToken() && it.sincronizado) {
      void firstValueFrom(this.http.post(`${environment.apiUrl}/Objetos/${it.id}/contactar`, {})).catch(() => {});
    }
    this.notif.toast('Mensaje enviado de forma segura. Tus datos no se comparten');
  }

  confirmarRecuperacion(it: Item): void {
    it.estado = 'recuperado';
    void this.save();
    if (this.online && this.storage.getToken() && it.sincronizado) {
      void firstValueFrom(this.http.patch(`${environment.apiUrl}/Objetos/${it.id}/recuperar`, {})).catch(() => {});
    }
    this.notif.toast('Objeto marcado como recuperado');
  }

  eliminarItem(id: number): void {
    const target = this.allItems().find(i => i.id === id);
    this.items = this.items.filter(i => i.id !== id);
    this.queue = this.queue.filter(i => i.id !== id);
    if (this.last && this.last.id === id) this.last = null;

    if (target?.fotoKey) {
      void this.storage.deletePhoto(target.fotoKey).then(async () => {
        this.cachedPhotosCount = await this.storage.countPhotos();
      });
    }
    if (this.online && this.storage.getToken() && target?.sincronizado) {
      void firstValueFrom(this.http.delete(`${environment.apiUrl}/Objetos/${id}`)).catch(() => {});
    }
    void this.save();
    this.notif.toast('Publicación eliminada');
  }

  limpiarFiltros(): void {
    this.q = '';
    this.filt = 'all';
    this.fCat = '';
    this.fLugar = '';
    this.fFecha = '';
    this.fEstado = 'activo';
  }

  // =================== CATEGORÍAS ===================

  private validaCat(n: string, ignorar = ''): string | null {
    if (!n) return 'Escribe un nombre';
    if (this.categorias.some(c => c !== ignorar && c.toLowerCase() === n.toLowerCase())) {
      return 'Esa categoría ya existe';
    }
    return null;
  }

  addCat(nombre: string): boolean {
    const n = nombre.trim();
    const err = this.validaCat(n);
    if (err) { this.notif.toast(err); return false; }
    this.categorias.push(n);
    void this.save();
    this.notif.toast('Categoría agregada');
    return true;
  }

  renameCat(viejo: string, nuevo: string): boolean {
    const n = nuevo.trim();
    const err = this.validaCat(n, viejo);
    if (err) { this.notif.toast(err); return false; }
    this.categorias = this.categorias.map(c => (c === viejo ? n : c));
    this.allItems().forEach(i => { if (i.cat === viejo) i.cat = n; });
    void this.save();
    this.notif.toast('Categoría actualizada');
    return true;
  }

  deleteCat(nombre: string): void {
    if (nombre === 'Otros') return;
    this.categorias = this.categorias.filter(c => c !== nombre);
    if (!this.categorias.includes('Otros')) this.categorias.push('Otros');
    this.allItems().forEach(i => { if (i.cat === nombre) i.cat = 'Otros'; });
    void this.save();
    this.notif.toast('Categoría eliminada');
  }

  // =================== COINCIDENCIAS Y SINCRONIZACIÓN OFFLINE ===================

  private words(s: string): string[] {
    return s
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .split(/\W+/)
      .filter(w => w.length > 3);
  }

  matches(it: Item): { o: Item; sc: number }[] {
    return this.items
      .filter(o => o.tipo !== it.tipo && o.cat === it.cat && o.estado !== 'recuperado' && o.moderacion !== 'revision')
      .map(o => {
        const a = this.words(it.titulo + ' ' + it.desc);
        const b = this.words(o.titulo + ' ' + o.desc);
        const sh = a.filter(w => b.includes(w)).length;
        const sc = 55 + sh * 12 + (o.lugar.toLowerCase() === it.lugar.toLowerCase() ? 15 : 0);
        return { o, sc: Math.min(sc, 98) };
      })
      .sort((x, y) => y.sc - x.sc);
  }

  setOnline(v: boolean): void {
    this.online = v;
    if (v) {
      void this.reconcileOnReconnect();
    } else {
      void this.hydratePhotos(this.items);
      this.notif.toast('Sin conexión: tus reportes se guardarán en el dispositivo');
    }
  }

  private async reconcileOnReconnect(): Promise<void> {
    await this.auth.loadComunidadesFromApi();
    const n = await this.sincronizarPendientes();
    await this.loadObjetosFromApi();
    await this.notif.loadFromApi();
    this.notif.notify('Conexión restablecida', n ? n + ' reporte(s) sincronizado(s)' : '');
    this.notif.toast(n ? 'Conexión restablecida · ' + n + ' reporte(s) sincronizado(s)' : 'Conexión restablecida');
  }

  /**
   * Envía todos los reportes acumulados en `queue` (con sus fotos desde Cache Storage)
   * hacia `POST /api/Objetos` cuando hay conexión + JWT, o los consolida localmente en modo demo.
   */
  async sincronizarPendientes(): Promise<number> {
    if (this.syncing || !this.queue.length) return 0;
    this.syncing = true;
    try {
      const hasToken = !!this.storage.getToken();
      if (!this.online || !hasToken) {
        // Modo demo/sin JWT: consolidar localmente si estamos online
        if (!this.online) return 0;
        const n = this.queue.length;
        const synced: Item[] = this.queue.map(i => ({ ...i, sincronizado: true }));
        this.items = synced.concat(this.items);
        this.queue = [];
        await this.save();
        return n;
      }

      let enviados = 0;
      const pendientes = this.queue.slice().reverse(); // enviar en orden cronológico
      const restantes: Item[] = [];

      for (const it of pendientes) {
        try {
          const blob = it.fotoKey ? await this.storage.getPhotoBlob(it.fotoKey) : null;
          const creado = await this.postItemToApi(it, blob);
          if (creado) {
            this.items.unshift(creado);
            enviados += 1;
          } else {
            restantes.unshift(it);
          }
        } catch {
          restantes.unshift(it);
        }
      }

      this.queue = restantes;
      this.cachedPhotosCount = await this.storage.countPhotos();
      await this.save();
      return enviados;
    } finally {
      this.syncing = false;
    }
  }

  async addReport(it: Item, fotoBlob?: Blob | null): Promise<string> {
    const existingIds = new Set(this.allItems().map(i => i.id));
    while (existingIds.has(it.id)) it.id += 1;

    it.autor = it.autor || this.auth.user?.email;
    it.autorId = it.autorId || this.auth.user?.id;
    it.comunidadId = it.comunidadId ?? this.auth.selectedComunidadId;

    // 1. Siempre guardar foto en Cache Storage primero (respaldo offline inmediato)
    if (fotoBlob) {
      const { key, url } = await this.storage.savePhoto(it.id, fotoBlob);
      it.fotoKey = key;
      it.foto = url;
      this.cachedPhotosCount = await this.storage.countPhotos();
    }

    // 2. Si hay conexión y JWT, enviar a API-FindIt (POST /api/Objetos)
    if (this.online && this.storage.getToken()) {
      try {
        const creado = await this.postItemToApi(it, fotoBlob);
        if (creado) {
          this.items.unshift(creado);
          this.last = creado;
          this.cachedPhotosCount = await this.storage.countPhotos();
          await this.save();
          await this.notif.loadFromApi();
          this.notif.toast('Reporte publicado en el servidor');
          return '/coincidencias';
        }
      } catch (err) {
        // Si el error es de red (API caída o sin señal), guardar en cola offline sin perder nada
        if (err instanceof HttpErrorResponse && err.status !== 0 && err.status < 500) {
          const msg = err.error?.mensaje || 'No se pudo publicar el reporte';
          this.notif.toast(msg);
          throw err;
        }
        this.objetosApiConnected = false;
        it.sincronizado = false;
        this.queue.unshift(it);
        await this.save();
        this.notif.toast(`Sin conexión con la API: guardado en cola (${this.queue.length} pendiente${this.queue.length === 1 ? '' : 's'})`);
        return '/inicio';
      }
    }

    // 3. Sin conexión: acumular en cola offline (IndexedDB + Cache Storage)
    if (!this.online) {
      it.sincronizado = false;
      this.queue.unshift(it);
      await this.save();
      this.notif.toast(`Guardado sin conexión (${this.queue.length} pendiente${this.queue.length === 1 ? '' : 's'})`);
      return '/inicio';
    }

    // 4. Modo demo local (sesión offline sin JWT)
    it.sincronizado = false;
    this.items.unshift(it);
    this.last = it;
    await this.save();
    this.notif.toast('Reporte publicado (modo local)');
    if (this.matches(it).length) {
      this.notif.addInApp('Posible coincidencia: ' + it.titulo);
    }
    return '/coincidencias';
  }

  async resetDemo(): Promise<void> {
    await this.storage.clearPhotos();
    this.cachedPhotosCount = 0;
    this.items = SEED.slice();
    this.queue = [];
    this.last = null;
    this.categorias = Object.keys(CAT);
    await this.save();
    this.storage.clearLegacyRawState();
    this.notif.toast('Datos reiniciados');
  }
}
