import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { CAT, Item, SEED, SEED_COMUNIDADES, SEED_USERS, Tipo } from '../../core/models/models';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';
import { StorageService } from '../../core/services/storage.service';

/** DTO exacto devuelto por GET/POST https://api-findit.onrender.com/api/Reportes */
interface ReporteApiDto {
  id: number;
  titulo: string;
  descripcion: string;
  tipo: number | string;            // 1 = Perdido | 2 = Encontrado
  imagenUrl?: string | null;
  lugar: string;
  fechaObjeto: string;
  fechaPublicacion?: string;
  estado: number | string;          // 1 = Activo | 2 = Recuperado | 3 = Entregado | 4 = Cerrado
  usuarioId?: string;
  nombreUsuario?: string;
  comunidadId?: number;
}

/**
 * Servicio de dominio de reportes de objetos perdidos y encontrados:
 * - Conectado a API-FindIt hosteada en Render (`/api/Reportes` con `multipart/form-data` y JWT Bearer).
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
   * descarga reportes reales desde Render (`/api/Reportes`) y reconstruye fotos cacheadas.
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

      // Si hay conexión y token JWT, sincronizar con Render
      if (this.online && this.storage.getToken()) {
        await this.loadObjetosFromApi();
        if (this.queue.length) {
          await this.sincronizarPendientes();
        }
        await this.notif.loadFromApi();
        this.notif.startPolling();
      }

      this.cachedPhotosCount = await this.storage.countPhotos();
    } catch { /* arrancar con datos locales si falla el almacenamiento */ }
  }

  private inferCategory(titulo: string, desc: string): string {
    const txt = `${titulo} ${desc}`.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    if (/audifon|airpod|auricular|diadema|earbud/.test(txt)) return 'Audífonos';
    if (/termo|botella|cilindro|vaso|cantimplora/.test(txt)) return 'Termos';
    if (/llave|llavero/.test(txt)) return 'Llaves';
    if (/credencial|ine|identificacion|licencia|tarjeta/.test(txt)) return 'Identificaciones';
    if (/cartera|billetera|monedero/.test(txt)) return 'Cartera';
    if (/laptop|celular|telefono|iphone|samsung|cargador|tablet|ipad|usb|computadora|mouse|reloj/.test(txt)) return 'Electrónicos';
    return 'Otros';
  }

  private mapApiToItem(d: ReporteApiDto, existing?: Item): Item {
    const tipoStr = String(d.tipo ?? '').toLowerCase();
    const tipo: Tipo = d.tipo === 2 || tipoStr === 'encontrado' || tipoStr === 'found' ? 'found' : 'lost';

    const estStr = String(d.estado ?? '').toLowerCase();
    const esRecuperado =
      d.estado === 2 ||
      d.estado === 3 ||
      d.estado === 4 ||
      ['recuperado', 'entregado', 'cerrado'].includes(estStr);

    const esMio = !!this.auth.user?.id && !!d.usuarioId && d.usuarioId === this.auth.user.id;
    const autor = esMio ? this.auth.user!.email : (d.nombreUsuario || existing?.autor || d.usuarioId || undefined);

    return {
      id: d.id,
      tipo,
      titulo: d.titulo,
      desc: d.descripcion || '',
      cat: existing?.cat || this.inferCategory(d.titulo, d.descripcion || ''),
      lugar: d.lugar || '',
      fecha: d.fechaObjeto ? String(d.fechaObjeto).slice(0, 10) : (existing?.fecha || ''),
      coords: existing?.coords,
      foto: d.imagenUrl || existing?.foto || undefined,
      fotoKey: existing?.fotoKey,
      autor,
      autorId: d.usuarioId || existing?.autorId,
      comunidadId: d.comunidadId ?? existing?.comunidadId,
      estado: esRecuperado ? 'recuperado' : 'activo',
      moderacion: existing?.moderacion,
      solicitudes: existing?.solicitudes || [],
      sincronizado: true
    };
  }

  /** Obtiene la versión más reciente de un reporte desde GET /api/Reportes/{id}. */
  async refreshItem(id: number): Promise<Item | undefined> {
    if (this.online && this.storage.getToken()) {
      try {
        const dto = await firstValueFrom(
          this.http.get<ReporteApiDto>(`${environment.apiUrl}/Reportes/${id}`)
        );
        if (dto) {
          const idx = this.items.findIndex(i => i.id === id);
          const existing = idx >= 0 ? this.items[idx] : undefined;
          const updated = this.mapApiToItem(dto, existing);
          if (idx >= 0) this.items[idx] = updated;
          else this.items.unshift(updated);
          await this.save();
          return updated;
        }
      } catch { /* usar copia local */ }
    }
    return this.allItems().find(i => i.id === id);
  }

  /** Descarga reportes reales de la comunidad desde GET /api/Reportes y los guarda en caché offline. */
  async loadObjetosFromApi(): Promise<void> {
    if (!this.online || !this.storage.getToken()) {
      this.objetosApiConnected = false;
      return;
    }

    try {
      const list = await firstValueFrom(
        this.http.get<ReporteApiDto[]>(`${environment.apiUrl}/Reportes`)
      );
      if (Array.isArray(list)) {
        const localById = new Map(this.items.map(i => [i.id, i]));
        this.items = list.map(dto => this.mapApiToItem(dto, localById.get(dto.id)));
        this.objetosApiConnected = true;
        this.auth.apiConnected = true;
        await this.save();
      }
    } catch {
      this.objetosApiConnected = false;
    }
  }

  private buildReporteFormData(it: Item, fotoBlob?: Blob | null): FormData {
    const fd = new FormData();
    const fechaBase = it.fecha && /^\d{4}-\d{2}-\d{2}$/.test(it.fecha)
      ? it.fecha
      : new Date().toISOString().slice(0, 10);

    fd.append('Titulo', it.titulo.slice(0, 100));
    fd.append('Descripcion', (it.desc.trim() || `${it.cat} — ${it.titulo}`).slice(0, 1000));
    // TipoReporte enum en API-FindIt: 1 = Perdido, 2 = Encontrado
    fd.append('Tipo', it.tipo === 'found' ? '2' : '1');
    fd.append('Lugar', it.lugar.slice(0, 200));
    // ISO UTC para compatibilidad directa con PostgreSQL (timestamp with time zone)
    fd.append('FechaObjeto', `${fechaBase}T12:00:00Z`);

    if (fotoBlob) {
      const ext = fotoBlob.type === 'image/png' ? 'png' : fotoBlob.type === 'image/webp' ? 'webp' : 'jpg';
      const mime = ['image/jpeg', 'image/png', 'image/webp'].includes(fotoBlob.type)
        ? fotoBlob.type
        : 'image/jpeg';
      const file = new File([fotoBlob], `reporte-${it.id}.${ext}`, { type: mime });
      fd.append('Imagen', file, file.name);
    }
    return fd;
  }

  private async postItemToApi(it: Item, fotoBlob?: Blob | null): Promise<Item | null> {
    if (!this.online || !this.storage.getToken()) return null;
    const fd = this.buildReporteFormData(it, fotoBlob);
    const res = await firstValueFrom(
      this.http.post<ReporteApiDto>(`${environment.apiUrl}/Reportes`, fd)
    );
    const created = this.mapApiToItem(res, it);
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
    if (!this.auth.user) return false;
    if (it.autorId && this.auth.user.id && it.autorId === this.auth.user.id) return true;
    return !!it.autor && it.autor.toLowerCase() === this.auth.user.email.toLowerCase();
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

  /** Marca publicación para revisión y reporta al usuario mediante POST /api/ReportesUsuarios en Render. */
  async marcarRevision(it: Item, motivo = 'Publicación inapropiada o falsa'): Promise<void> {
    it.moderacion = 'revision';
    await this.save();

    if (this.online && this.storage.getToken() && it.autorId && it.autorId !== this.auth.user?.id) {
      try {
        await firstValueFrom(
          this.http.post(`${environment.apiUrl}/ReportesUsuarios`, {
            usuarioReportadoId: it.autorId,
            motivo,
            descripcion: `Reporte sobre publicación "${it.titulo}" en ${it.lugar}.`
          })
        );
      } catch { /* mantener registro local */ }
    }

    this.notif.toast('Gracias. Un administrador revisará la publicación');
  }

  aprobar(it: Item): void {
    delete it.moderacion;
    void this.save();
    this.notif.toast('Publicación aprobada');
  }

  solicitar(it: Item): void {
    const em = this.auth.user?.email?.toLowerCase();
    if (!em) return;
    it.solicitudes = it.solicitudes || [];
    if (!it.solicitudes.some(s => s.toLowerCase() === em)) it.solicitudes.push(em);
    void this.save();
    this.notif.toast(
      it.tipo === 'found'
        ? 'Solicitud de recuperación enviada al autor'
        : 'Aviso enviado: notificamos al dueño que lo encontraste'
    );
  }

  contactar(_it: Item): void {
    this.notif.toast('Mensaje enviado de forma segura. Tus datos no se comparten');
  }

  /** Cambia estado del reporte a Recuperado (EstadoReporte = 2) vía PATCH /api/Reportes/{id}/estado. */
  confirmarRecuperacion(it: Item): void {
    it.estado = 'recuperado';
    void this.save();
    if (this.online && this.storage.getToken() && it.sincronizado) {
      void firstValueFrom(
        this.http.patch(`${environment.apiUrl}/Reportes/${it.id}/estado`, { estado: 2 })
      ).catch(() => {});
    }
    this.notif.notify(`Objeto recuperado: ${it.titulo}`, 'El reporte se cerró correctamente.', it.id);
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
      void firstValueFrom(this.http.delete(`${environment.apiUrl}/Reportes/${id}`)).catch(() => {});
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
    const a = this.words(it.titulo + ' ' + it.desc);
    return this.items
      .filter(o => o.id !== it.id && o.tipo !== it.tipo && o.estado !== 'recuperado' && o.moderacion !== 'revision')
      .map(o => {
        const b = this.words(o.titulo + ' ' + o.desc);
        const sh = a.filter(w => b.includes(w)).length;
        const sameCat = o.cat === it.cat;
        if (!sameCat && sh === 0) return null;
        const sc = (sameCat ? 55 : 45) + sh * 12 + (o.lugar.toLowerCase() === it.lugar.toLowerCase() ? 15 : 0);
        return { o, sc: Math.min(sc, 98) };
      })
      .filter((x): x is { o: Item; sc: number } => x !== null)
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
   * hacia `POST https://api-findit.onrender.com/api/Reportes` cuando hay conexión + JWT.
   */
  async sincronizarPendientes(): Promise<number> {
    if (this.syncing || !this.queue.length) return 0;
    this.syncing = true;
    try {
      const hasToken = !!this.storage.getToken();
      if (!this.online || !hasToken) {
        if (!this.online) return 0;
        const n = this.queue.length;
        const synced: Item[] = this.queue.map(i => ({ ...i, sincronizado: true }));
        this.items = synced.concat(this.items);
        this.queue = [];
        await this.save();
        return n;
      }

      let enviados = 0;
      const pendientes = this.queue.slice().reverse();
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

    // 2. Si hay conexión y JWT, enviar a API-FindIt en Render (POST /api/Reportes)
    if (this.online && this.storage.getToken()) {
      try {
        const creado = await this.postItemToApi(it, fotoBlob);
        if (creado) {
          this.items.unshift(creado);
          this.last = creado;
          this.cachedPhotosCount = await this.storage.countPhotos();
          await this.save();
          const m = this.matches(creado);
          if (m.length) {
            this.notif.notify(
              `Posible coincidencia: ${creado.titulo}`,
              `Encontramos ${m.length} reporte(s) similar(es) en tu comunidad.`,
              m[0].o.id
            );
          }
          this.notif.toast('Reporte publicado en el servidor');
          return '/coincidencias';
        }
      } catch (err) {
        if (err instanceof HttpErrorResponse && err.status >= 400 && err.status < 500 && err.status !== 401) {
          const msg = err.error?.mensaje || 'Revisa los datos del reporte (imagen máx. 5 MB)';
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
    const m = this.matches(it);
    if (m.length) {
      this.notif.notify(`Posible coincidencia: ${it.titulo}`, 'Revisa la pestaña de coincidencias.', m[0].o.id);
    }
    this.notif.toast('Reporte publicado (modo local)');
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
