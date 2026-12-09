import { Injectable, inject } from '@angular/core';
import { CAT, Item, Notif, SEED, SEED_USERS, Tipo, User } from './models';
import { StorageService } from './storage.service';

/** Estado global de la app. */
@Injectable({ providedIn: 'root' })
export class FinditService {
  user: User | null = null;
  users: User[] = SEED_USERS.map(u => ({ ...u }));
  categorias: string[] = Object.keys(CAT);
  notifs: Notif[] = [
    { t: 'Posible coincidencia: Termo azul', s: 'Hace 5 min', u: 1 },
    { t: 'Tu solicitud de recuperación fue aprobada', s: 'Ayer', u: 0 }
  ];

  // Filtros de la pantalla de inicio
  filt: 'all' | Tipo = 'all';
  q = '';
  fCat = '';
  fLugar = '';
  fFecha = '';
  fEstado: 'activo' | 'recuperado' | 'todos' = 'activo';

  online = navigator.onLine;
  items: Item[] = SEED.slice();
  queue: Item[] = [];
  install = true;
  push = false;
  last: Item | null = null;
  toastMsg = '';
  private toastTimer: any;
  private storage = inject(StorageService);
  private saveChain: Promise<void> = Promise.resolve();
  private initialized = false;

  cachedPhotosCount = 0;
  tema: 'auto' | 'claro' | 'oscuro' = 'auto';   // apariencia elegida
  campusOk = false;     // verificación del campus con QR (solo en memoria)
  private recovery: { email: string; code: string; exp: number } | null = null;
  private pending: { email: string; code: string; exp: number } | null = null;   // verificación de cuenta nueva

  constructor() {
    try {
      const t = localStorage.getItem('findit-tema');
      if (t === 'claro' || t === 'oscuro') this.tema = t;
    } catch { /* ignorar */ }
    this.aplicarTema();

    window.addEventListener('offline', () => { if (this.online) this.setOnline(false); });
    window.addEventListener('online', () => { if (!this.online) this.setOnline(true); });
  }

  /**
   * Inicializa el estado desde IndexedDB y Cache Storage (ejecutado en APP_INITIALIZER).
   * También migra automáticamente cualquier dato previo guardado en localStorage.
   */
  async init(): Promise<void> {
    if (this.initialized) return;
    this.initialized = true;

    try {
      let saved = await this.storage.loadState();

      // Migración única desde localStorage legado (si existía)
      if (!saved) {
        const legacyRaw = localStorage.getItem('findit');
        if (legacyRaw) {
          try {
            const legacy = JSON.parse(legacyRaw);
            if (legacy) {
              saved = {
                items: legacy.items || SEED.slice(),
                queue: legacy.queue || [],
                users: (legacy.users && legacy.users.length) ? legacy.users : SEED_USERS.map(u => ({ ...u })),
                categorias: (legacy.categorias && legacy.categorias.length) ? legacy.categorias : Object.keys(CAT)
              };
              await this.migrateBase64Photos(saved.items);
              await this.migrateBase64Photos(saved.queue);
              await this.storage.saveState({
                items: saved.items.map(i => this.serializeItem(i)),
                queue: saved.queue.map(i => this.serializeItem(i)),
                users: saved.users,
                categorias: saved.categorias
              });
              localStorage.removeItem('findit');
            }
          } catch { /* ignorar datos corruptos */ }
        }
      }

      if (saved) {
        this.items = saved.items || this.items;
        this.queue = saved.queue || [];
        if (saved.users && saved.users.length) this.users = saved.users;
        if (saved.categorias && saved.categorias.length) this.categorias = saved.categorias;
      }

      await this.hydratePhotos(this.items);
      await this.hydratePhotos(this.queue);
      this.cachedPhotosCount = await this.storage.countPhotos();

      const em = localStorage.getItem('findit-session');
      if (em) this.user = this.users.find(u => u.email === em) || null;
    } catch { /* iniciar con datos semilla si falla el almacenamiento */ }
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
        if (url) it.foto = url;
      }
    }));
  }

  /** Prepara un Item para persistir sin guardar URLs temporales blob: ni Base64 pesados. */
  private serializeItem(it: Item): Item {
    const copy: Item = { ...it };
    if (copy.fotoKey || (copy.foto && copy.foto.startsWith('blob:'))) {
      delete copy.foto;
    }
    return copy;
  }

  save(): Promise<void> {
    const snapshot = {
      items: this.items.map(i => this.serializeItem(i)),
      queue: this.queue.map(i => this.serializeItem(i)),
      users: this.users.map(u => ({ ...u })),
      categorias: this.categorias.slice()
    };
    this.saveChain = this.saveChain
      .then(() => this.storage.saveState(snapshot))
      .catch(() => { /* ignorar error de cuota */ });
    return this.saveChain;
  }

  toast(m: string): void {
    this.toastMsg = m;
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => (this.toastMsg = ''), 2600);
  }

  // =================== APARIENCIA (claro / oscuro) ===================

  /** true si ahora mismo se está viendo en modo oscuro */
  get esOscuro(): boolean {
    return this.tema === 'oscuro' || (this.tema === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  }

  alternarTema(): void {
    this.tema = this.esOscuro ? 'claro' : 'oscuro';
    try { localStorage.setItem('findit-tema', this.tema); } catch { /* ignorar */ }
    this.aplicarTema();
  }

  private aplicarTema(): void {
    const raiz = document.documentElement;
    if (this.tema === 'auto') raiz.removeAttribute('data-theme');
    else raiz.setAttribute('data-theme', this.tema === 'oscuro' ? 'dark' : 'light');
  }

  // =================== CUENTAS ===================

  get isAdmin(): boolean { return this.user?.rol === 'admin'; }

  /** SHA-256 de "correo:contraseña" (la contraseña nunca se guarda). */
  async hash(email: string, pass: string): Promise<string> {
    const data = new TextEncoder().encode(email.trim().toLowerCase() + ':' + pass);
    const buf = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
  }

  private setSession(u: User | null): void {
    this.user = u;
    try {
      if (u) localStorage.setItem('findit-session', u.email);
      else localStorage.removeItem('findit-session');
    } catch { /* ignorar */ }
  }

  findUser(email: string): User | undefined {
    const e = email.trim().toLowerCase();
    return this.users.find(u => u.email.toLowerCase() === e);
  }

  /** Devuelve null si todo salió bien, o el mensaje de error.
   *  Devuelve 'NO_VERIFICADA' si la contraseña es correcta pero la cuenta aún no confirmó su código. */
  async login(email: string, pass: string): Promise<string | null> {
    if (!email.trim() || !pass) return 'Completa correo y contraseña';
    const u = this.findUser(email);
    if (!u || u.hash !== (await this.hash(u.email, pass))) return 'Correo o contraseña incorrectos';
    if (u.verificado === false) {
      this.startVerification(u.email);
      return 'NO_VERIFICADA';
    }
    this.setSession(u);
    return null;
  }

  /** Crea la cuenta (sin iniciar sesión) y genera el código de 6 dígitos. */
  async register(nombre: string, email: string, pass: string, pass2: string): Promise<string | null> {
    nombre = nombre.trim();
    email = email.trim().toLowerCase();
    if (!nombre) return 'Escribe tu nombre';
    if (!/^\S+@\S+\.\S+$/.test(email)) return 'Escribe un correo válido';
    if (pass.length < 8) return 'La contraseña debe tener al menos 8 caracteres';
    if (pass !== pass2) return 'Las contraseñas no coinciden';
    const previa = this.findUser(email);
    if (previa && previa.verificado !== false) return 'Ya existe una cuenta con ese correo';
    // Si quedó una cuenta sin verificar con ese correo, se reemplaza
    this.users = this.users.filter(u => u.email.toLowerCase() !== email);
    this.users.push({ nombre, email, rol: 'user', verificado: false, hash: await this.hash(email, pass) });
    this.save();
    this.startVerification(email);
    return null;
  }

  // ---------- Verificación de cuenta (código de 6 dígitos) ----------

  /** Correo de la cuenta que está esperando su código (null si no hay). */
  get pendingEmail(): string | null { return this.pending?.email ?? null; }

  /** Código vigente (modo demostración: no hay servidor de correo, así que se muestra en pantalla). */
  get pendingCode(): string { return this.pending?.code ?? ''; }

  /** Genera y guarda un código nuevo de 6 dígitos para la cuenta. */
  startVerification(email: string): string {
    const code = String(Math.floor(100000 + Math.random() * 900000));
    this.pending = { email: email.trim().toLowerCase(), code, exp: Date.now() + 10 * 60 * 1000 };
    return code;
  }

  /** Confirma el código. Devuelve null si fue correcto, o el mensaje de error. */
  verifyAccount(code: string): string | null {
    const p = this.pending;
    if (!p) return 'Primero crea tu cuenta';
    if (!/^\d{6}$/.test(code.trim())) return 'Escribe los 6 números del código';
    if (Date.now() > p.exp) return 'El código venció, solicita uno nuevo';
    if (code.trim() !== p.code) return 'Código incorrecto';
    const u = this.findUser(p.email);
    if (!u) return 'Cuenta no encontrada';
    u.verificado = true;
    this.save();
    this.pending = null;
    return null;
  }

  logout(): void { this.setSession(null); }

  /** Recuperación de contraseña. Sin servidor de correo, el código se muestra en pantalla (demo). */
  startRecovery(email: string): string | null {
    const u = this.findUser(email);
    if (!u) return null;
    const code = String(Math.floor(100000 + Math.random() * 900000));
    this.recovery = { email: u.email, code, exp: Date.now() + 10 * 60 * 1000 };
    return code;
  }

  async finishRecovery(code: string, pass: string, pass2: string): Promise<string | null> {
    const r = this.recovery;
    if (!r || Date.now() > r.exp) return 'El código venció, solicita uno nuevo';
    if (code.trim() !== r.code) return 'Código incorrecto';
    if (pass.length < 8) return 'La contraseña debe tener al menos 8 caracteres';
    if (pass !== pass2) return 'Las contraseñas no coinciden';
    const u = this.findUser(r.email);
    if (!u) return 'Cuenta no encontrada';
    u.hash = await this.hash(u.email, pass);
    this.save();
    this.recovery = null;
    return null;
  }

  async updateProfile(nombre: string, mat: string, pass: string, pass2: string): Promise<string | null> {
    const u = this.user;
    if (!u) return 'Sin sesión';
    if (!nombre.trim()) return 'El nombre no puede estar vacío';
    if (pass || pass2) {
      if (pass.length < 8) return 'La contraseña debe tener al menos 8 caracteres';
      if (pass !== pass2) return 'Las contraseñas no coinciden';
      u.hash = await this.hash(u.email, pass);
    }
    u.nombre = nombre.trim();
    u.mat = mat.trim() || undefined;
    this.save();
    return null;
  }

  deleteUser(email: string): void {
    this.users = this.users.filter(u => u.email !== email);
    this.save();
    this.toast('Usuario eliminado');
  }

  // =================== REPORTES ===================

  allItems(): Item[] { return this.queue.concat(this.items); }

  get hasUnread(): boolean { return this.notifs.some(n => n.u); }

  esAutor(it: Item): boolean { return !!this.user && it.autor === this.user.email; }

  /** Publicaciones que el usuario actual puede ver (las "por revisar" solo las ve su autor o un admin). */
  visibles(): Item[] {
    return this.allItems().filter(i => i.moderacion !== 'revision' || this.isAdmin || this.esAutor(i));
  }

  /** Números del panel de administración. */
  get stats(): { activos: number; revision: number; recuperados: number; usuarios: number } {
    const todos = this.allItems();
    return {
      activos: todos.filter(i => i.moderacion !== 'revision' && (i.estado || 'activo') === 'activo').length,
      revision: todos.filter(i => i.moderacion === 'revision').length,
      recuperados: todos.filter(i => i.estado === 'recuperado').length,
      usuarios: this.users.length
    };
  }

  /** Un usuario marca una publicación como inapropiada o falsa. */
  marcarRevision(it: Item): void {
    it.moderacion = 'revision';
    this.save();
    this.toast('Gracias. Un administrador revisará la publicación');
  }

  /** El administrador aprueba una publicación en revisión. */
  aprobar(it: Item): void {
    delete it.moderacion;
    this.save();
    this.toast('Publicación aprobada');
  }

  solicitar(it: Item): void {
    const em = this.user?.email;
    if (!em) return;
    it.solicitudes = it.solicitudes || [];
    if (!it.solicitudes.includes(em)) it.solicitudes.push(em);
    this.save();
    this.toast('Solicitud de recuperación enviada');
  }

  contactar(_it: Item): void {
    this.toast('Mensaje enviado de forma segura. Tus datos no se comparten');
  }

  confirmarRecuperacion(it: Item): void {
    it.estado = 'recuperado';
    this.save();
    this.toast('Objeto marcado como recuperado');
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
    void this.save();
    this.toast('Publicación eliminada');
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
    if (this.categorias.some(c => c !== ignorar && c.toLowerCase() === n.toLowerCase())) return 'Esa categoría ya existe';
    return null;
  }

  addCat(nombre: string): boolean {
    const n = nombre.trim();
    const err = this.validaCat(n);
    if (err) { this.toast(err); return false; }
    this.categorias.push(n);
    this.save();
    this.toast('Categoría agregada');
    return true;
  }

  renameCat(viejo: string, nuevo: string): boolean {
    const n = nuevo.trim();
    const err = this.validaCat(n, viejo);
    if (err) { this.toast(err); return false; }
    this.categorias = this.categorias.map(c => (c === viejo ? n : c));
    this.allItems().forEach(i => { if (i.cat === viejo) i.cat = n; });
    this.save();
    this.toast('Categoría actualizada');
    return true;
  }

  deleteCat(nombre: string): void {
    if (nombre === 'Otros') return;
    this.categorias = this.categorias.filter(c => c !== nombre);
    if (!this.categorias.includes('Otros')) this.categorias.push('Otros');
    this.allItems().forEach(i => { if (i.cat === nombre) i.cat = 'Otros'; });
    this.save();
    this.toast('Categoría eliminada');
  }

  // =================== COINCIDENCIAS, NOTIFICACIONES, CONEXIÓN ===================

  private words(s: string): string[] {
    return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/\W+/).filter(w => w.length > 3);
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

  notify(title: string, body?: string): void {
    this.notifs.unshift({ t: title + (body ? ' · ' + body : ''), s: 'Ahora', u: 1 });
    try {
      if (this.push && 'Notification' in window && Notification.permission === 'granted') {
        if (navigator.serviceWorker && navigator.serviceWorker.getRegistration) {
          navigator.serviceWorker.getRegistration().then(r => {
            if (r) r.showNotification(title, { body, icon: 'icons/icon-192.png' });
            else new Notification(title, { body });
          });
        } else {
          new Notification(title, { body });
        }
      }
    } catch { /* ignorar */ }
  }

  askPush(): void {
    this.push = true;
    this.toast('Notificaciones activadas');
    try {
      if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission();
    } catch { /* ignorar */ }
  }

  setOnline(v: boolean): void {
    this.online = v;
    if (v) {
      const n = this.sincronizarPendientes();
      this.notify('Conexión restablecida', n ? n + ' reporte(s) enviado(s)' : '');
      this.toast(n ? 'Conexión restablecida · ' + n + ' reporte(s) enviado(s)' : 'Conexión restablecida');
    } else {
      this.toast('Sin conexión: tus reportes se guardarán en el dispositivo');
    }
  }

  sincronizarPendientes(): number {
    const n = this.queue.length;
    if (!n) return 0;
    this.items = this.queue.concat(this.items);
    this.queue = [];
    void this.save();
    return n;
  }

  async addReport(it: Item, fotoBlob?: Blob | null): Promise<string> {
    // Asegurar ID único incluso si se crean varios reportes muy rápido
    const existingIds = new Set(this.allItems().map(i => i.id));
    while (existingIds.has(it.id)) {
      it.id += 1;
    }

    // Guardar imagen en Cache Storage (findit-fotos-v1)
    if (fotoBlob) {
      const { key, url } = await this.storage.savePhoto(it.id, fotoBlob);
      it.fotoKey = key;
      it.foto = url;
      this.cachedPhotosCount = await this.storage.countPhotos();
    } else if (it.foto && it.foto.startsWith('data:image/')) {
      const blob = this.storage.dataUrlToBlob(it.foto);
      if (blob) {
        const { key, url } = await this.storage.savePhoto(it.id, blob);
        it.fotoKey = key;
        it.foto = url;
        this.cachedPhotosCount = await this.storage.countPhotos();
      }
    }

    if (this.online) {
      this.items.unshift(it);
      this.last = it;
      await this.save();
      this.toast('Reporte publicado');
      if (this.matches(it).length) this.notifs.unshift({ t: 'Posible coincidencia: ' + it.titulo, s: 'Ahora', u: 1 });
      return '/coincidencias';
    }
    this.queue.unshift(it);
    await this.save();
    this.toast(`Guardado sin conexión (${this.queue.length} pendiente${this.queue.length === 1 ? '' : 's'})`);
    return '/inicio';
  }

  async resetDemo(): Promise<void> {
    await this.storage.clearPhotos();
    this.cachedPhotosCount = 0;
    this.items = SEED.slice();
    this.queue = [];
    this.last = null;
    this.categorias = Object.keys(CAT);
    await this.save();
    try { localStorage.removeItem('findit'); } catch { /* ignorar */ }
    this.toast('Datos reiniciados');
  }
}