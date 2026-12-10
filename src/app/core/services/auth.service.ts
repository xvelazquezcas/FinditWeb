import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthResponseDto, Comunidad, SEED_COMUNIDADES, SEED_USERS, User } from '../models/models';
import { NotificationService } from './notification.service';
import { StorageService } from './storage.service';

/**
 * Servicio global de autenticación y comunidades conectado a API-FindIt:
 * - GET  /api/Comunidades
 * - POST /api/Auth/registro-alumno
 * - POST /api/Auth/verificar-correo
 * - POST /api/Auth/login
 *
 * Incluye respaldo offline automático para seguir operando si no hay internet o el servidor API está apagado.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private storage = inject(StorageService);
  private notif = inject(NotificationService);

  user: User | null = null;
  users: User[] = SEED_USERS.map(u => ({ ...u }));
  comunidades: Comunidad[] = SEED_COMUNIDADES.map(c => ({ ...c }));
  selectedComunidadId: number = SEED_COMUNIDADES[0].id;

  apiConnected = false;
  campusOk = false; // verificación del campus con QR (en memoria)

  private recovery: { email: string; code: string; exp: number } | null = null;
  private pending: { email: string; code?: string; exp: number; viaApi: boolean } | null = null;
  private onPersistCallback: (() => Promise<void>) | null = null;

  registerPersistHook(fn: () => Promise<void>): void {
    this.onPersistCallback = fn;
  }

  private persist(): void {
    if (this.onPersistCallback) void this.onPersistCallback();
  }

  get isAdmin(): boolean {
    return this.user?.rol === 'admin';
  }

  get selectedComunidad(): Comunidad | undefined {
    return this.comunidades.find(c => c.id === this.selectedComunidadId) || this.comunidades[0];
  }

  get pendingEmail(): string | null {
    return this.pending?.email ?? null;
  }

  /** Devuelve código temporal en modo desarrollo/offline (vacío cuando se envía por correo real). */
  get pendingDemoCode(): string {
    return this.pending?.code ?? '';
  }

  get pendingViaApi(): boolean {
    return !!this.pending?.viaApi;
  }

  /** Carga comunidades desde API-FindIt y restaura la sesión y comunidad elegida desde StorageService. */
  async hydrate(savedUsers?: User[], savedComunidades?: Comunidad[]): Promise<void> {
    if (savedUsers?.length) this.users = savedUsers;
    if (savedComunidades?.length) this.comunidades = savedComunidades;

    const savedComId = this.storage.getSelectedComunidadId();
    if (savedComId) this.selectedComunidadId = savedComId;

    const savedEmail = this.storage.getSessionEmail();
    if (savedEmail) {
      this.user = this.users.find(u => u.email.toLowerCase() === savedEmail.toLowerCase()) || null;
      if (this.user?.comunidadId) {
        this.selectedComunidadId = this.user.comunidadId;
      }
    }

    // Actualizar comunidades desde la API si hay conexión (no bloquea el arranque si falla)
    await this.loadComunidadesFromApi();
  }

  selectComunidad(id: number): void {
    this.selectedComunidadId = id;
    this.storage.setSelectedComunidadId(id);
  }

  async loadComunidadesFromApi(): Promise<void> {
    if (!navigator.onLine) {
      this.apiConnected = false;
      return;
    }
    try {
      const list = await firstValueFrom(
        this.http.get<Comunidad[]>(`${environment.apiUrl}/Comunidades`)
      );
      if (Array.isArray(list) && list.length) {
        this.comunidades = list;
        if (!this.comunidades.some(c => c.id === this.selectedComunidadId)) {
          this.selectedComunidadId = this.comunidades[0].id;
        }
        this.persist();
      }
      this.apiConnected = true;
    } catch {
      this.apiConnected = false;
    }
  }

  /** SHA-256 local de "correo:contraseña" para respaldo offline. */
  async hash(email: string, pass: string): Promise<string> {
    const data = new TextEncoder().encode(email.trim().toLowerCase() + ':' + pass);
    const buf = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
  }

  private setSession(u: User | null, token?: string | null): void {
    this.user = u;
    this.storage.setSessionEmail(u ? u.email : null);
    if (token !== undefined) this.storage.setToken(token);
  }

  findUser(email: string): User | undefined {
    const e = email.trim().toLowerCase();
    return this.users.find(u => u.email.toLowerCase() === e);
  }

  private mapApiRole(apiRol: string): 'user' | 'admin' {
    return apiRol === 'AdministradorUniversidad' || apiRol === 'AdministradorSistema'
      ? 'admin'
      : 'user';
  }

  private extractApiError(err: unknown, fallback: string): string {
    if (err instanceof HttpErrorResponse) {
      const body = err.error;
      if (typeof body === 'string' && body.trim()) return body;
      if (body?.mensaje) return String(body.mensaje);
      if (Array.isArray(body?.errores) && body.errores.length) return String(body.errores[0]);
      if (body?.errors && typeof body.errors === 'object') {
        const first = Object.values(body.errors).flat()[0];
        if (first) return String(first);
      }
    }
    return fallback;
  }

  private isNetworkFailure(err: unknown): boolean {
    return err instanceof HttpErrorResponse && err.status === 0;
  }

  /**
   * Inicia sesión contra POST /api/Auth/login.
   * Si la API no responde (sin conexión / servidor apagado), usa respaldo local si está permitido.
   * Devuelve null si todo salió bien, 'NO_VERIFICADA' si falta confirmar correo, o mensaje de error.
   */
  async login(email: string, pass: string): Promise<string | null> {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !pass) return 'Completa correo y contraseña';

    if (navigator.onLine) {
      try {
        const res = await firstValueFrom(
          this.http.post<AuthResponseDto>(`${environment.apiUrl}/Auth/login`, {
            email: cleanEmail,
            password: pass,
            comunidadId: this.selectedComunidadId
          })
        );
        this.apiConnected = true;

        const mappedUser: User = {
          id: res.usuarioId,
          nombre: res.nombreCompleto,
          email: res.email.toLowerCase(),
          rol: this.mapApiRole(res.rol),
          apiRol: res.rol,
          comunidadId: res.comunidadId ?? this.selectedComunidadId,
          verificado: true,
          hash: await this.hash(res.email, pass)
        };

        // Guardar copia local para permitir abrir la PWA offline posteriormente
        this.users = this.users.filter(u => u.email.toLowerCase() !== mappedUser.email);
        this.users.push(mappedUser);
        if (mappedUser.comunidadId) this.selectComunidad(mappedUser.comunidadId);
        this.setSession(mappedUser, res.token);
        this.persist();
        return null;
      } catch (err) {
        if (err instanceof HttpErrorResponse && err.status === 403) {
          this.apiConnected = true;
          this.pending = { email: cleanEmail, exp: Date.now() + 10 * 60 * 1000, viaApi: true };
          return 'NO_VERIFICADA';
        }
        if (!this.isNetworkFailure(err) || !environment.allowOfflineFallback) {
          return this.extractApiError(err, 'Correo o contraseña incorrectos');
        }
        this.apiConnected = false;
      }
    }

    // Respaldo offline / demo
    const u = this.findUser(cleanEmail);
    if (!u || u.hash !== (await this.hash(u.email, pass))) {
      return 'Correo o contraseña incorrectos';
    }
    if (u.verificado === false) {
      this.startLocalVerification(u.email);
      return 'NO_VERIFICADA';
    }
    this.setSession(u, null);
    return null;
  }

  /**
   * Registra alumno contra POST /api/Auth/registro-alumno (envía código real por correo).
   * Con respaldo offline si el servidor no responde.
   */
  async register(nombre: string, email: string, pass: string, pass2: string): Promise<string | null> {
    nombre = nombre.trim();
    email = email.trim().toLowerCase();
    if (!nombre) return 'Escribe tu nombre';
    if (!/^\S+@\S+\.\S+$/.test(email)) return 'Escribe un correo válido';
    if (pass.length < 8) return 'La contraseña debe tener al menos 8 caracteres';
    if (pass !== pass2) return 'Las contraseñas no coinciden';

    if (navigator.onLine) {
      try {
        const res = await firstValueFrom(
          this.http.post<{ codigoDemo?: string }>(`${environment.apiUrl}/Auth/registro-alumno`, {
            nombreCompleto: nombre,
            email,
            password: pass,
            confirmarPassword: pass2,
            comunidadId: this.selectedComunidadId
          })
        );
        this.apiConnected = true;
        this.pending = {
          email,
          code: res?.codigoDemo,
          exp: Date.now() + 10 * 60 * 1000,
          viaApi: true
        };
        return null;
      } catch (err) {
        if (!this.isNetworkFailure(err) || !environment.allowOfflineFallback) {
          return this.extractApiError(err, 'No fue posible registrar la cuenta');
        }
        this.apiConnected = false;
      }
    }

    // Respaldo offline / demo
    const previa = this.findUser(email);
    if (previa && previa.verificado !== false) return 'Ya existe una cuenta con ese correo';
    this.users = this.users.filter(u => u.email.toLowerCase() !== email);
    this.users.push({
      nombre,
      email,
      rol: 'user',
      apiRol: 'Alumno',
      comunidadId: this.selectedComunidadId,
      verificado: false,
      hash: await this.hash(email, pass)
    });
    this.persist();
    this.startLocalVerification(email);
    return null;
  }

  startLocalVerification(email: string): string {
    const code = String(Math.floor(100000 + Math.random() * 900000));
    this.pending = {
      email: email.trim().toLowerCase(),
      code,
      exp: Date.now() + 10 * 60 * 1000,
      viaApi: false
    };
    return code;
  }

  /** Confirma el código de 6 dígitos en POST /api/Auth/verificar-correo o en modo local. */
  async verifyAccount(code: string): Promise<string | null> {
    const p = this.pending;
    if (!p) return 'Primero crea tu cuenta';
    const cleanCode = code.trim();
    if (!/^\d{6}$/.test(cleanCode)) return 'Escribe los 6 números del código';

    if (p.viaApi && navigator.onLine) {
      try {
        await firstValueFrom(
          this.http.post(`${environment.apiUrl}/Auth/verificar-correo`, {
            email: p.email,
            codigo: cleanCode
          })
        );
        this.apiConnected = true;
        this.pending = null;
        return null;
      } catch (err) {
        return this.extractApiError(err, 'El código de verificación es incorrecto');
      }
    }

    if (Date.now() > p.exp) return 'El código venció, solicita uno nuevo';
    if (cleanCode !== p.code) return 'Código incorrecto';
    const u = this.findUser(p.email);
    if (!u) return 'Cuenta no encontrada';
    u.verificado = true;
    this.persist();
    this.pending = null;
    return null;
  }

  logout(): void {
    this.setSession(null, null);
  }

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
    this.persist();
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
    this.persist();
    return null;
  }

  deleteUser(email: string): void {
    this.users = this.users.filter(u => u.email !== email);
    this.persist();
    this.notif.toast('Usuario eliminado');
  }
}
