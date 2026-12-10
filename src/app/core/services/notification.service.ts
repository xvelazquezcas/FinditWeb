import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Notif } from '../models/models';
import { StorageService } from './storage.service';

interface NotificacionApiDto {
  id: number;
  titulo: string;
  mensaje: string;
  tipo: string;
  objetoId?: number | null;
  leida: boolean;
  fechaCreacion: string;
}

/**
 * Servicio global de notificaciones conectado a API-FindIt (`/api/Notificaciones`):
 * - Toasts en pantalla.
 * - Centro de alertas sincronizado con PostgreSQL y cacheado offline en IndexedDB.
 * - Polling ligero cada 15s para detectar notificaciones de otros usuarios y lanzar
 *   Web Notifications / Service Worker Push nativas en el dispositivo.
 */
@Injectable({ providedIn: 'root' })
export class NotificationService {
  private http = inject(HttpClient);
  private storage = inject(StorageService);

  notifs: Notif[] = [];
  push = typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted';
  toastMsg = '';

  private toastTimer: ReturnType<typeof setTimeout> | undefined;
  private pollTimer: ReturnType<typeof setInterval> | undefined;
  private seenIds = new Set<number>();
  private hasLoadedOnce = false;
  private apiInboxAvailable = true;
  private onPersistCallback: (() => Promise<void>) | null = null;

  registerPersistHook(fn: () => Promise<void>): void {
    this.onPersistCallback = fn;
  }

  private persist(): void {
    if (this.onPersistCallback) void this.onPersistCallback();
  }

  get hasUnread(): boolean {
    return this.notifs.some(n => n.u);
  }

  get unreadCount(): number {
    return this.notifs.filter(n => n.u).length;
  }

  get permissionState(): string {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return Notification.permission;
  }

  hydrate(savedNotifs?: Notif[]): void {
    if (savedNotifs?.length) {
      this.notifs = savedNotifs;
      for (const n of savedNotifs) {
        if (n.id) this.seenIds.add(n.id);
      }
    }
  }

  toast(message: string): void {
    this.toastMsg = message;
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => (this.toastMsg = ''), 2800);
  }

  private formatRelativeTime(isoDate?: string): string {
    if (!isoDate) return 'Ahora';
    const d = new Date(isoDate);
    if (Number.isNaN(d.getTime())) return 'Ahora';
    const diffMin = Math.floor((Date.now() - d.getTime()) / 60000);
    if (diffMin < 1) return 'Ahora';
    if (diffMin < 60) return `Hace ${diffMin} min`;
    const diffH = Math.floor(diffMin / 60);
    if (diffH < 24) return `Hace ${diffH} h`;
    const diffD = Math.floor(diffH / 24);
    if (diffD === 1) return 'Ayer';
    return `Hace ${diffD} días`;
  }

  private mapDto(d: NotificacionApiDto): Notif {
    return {
      id: d.id,
      t: d.titulo,
      body: d.mensaje || undefined,
      s: this.formatRelativeTime(d.fechaCreacion),
      u: d.leida ? 0 : 1,
      tipo: d.tipo,
      objetoId: d.objetoId ?? undefined,
      fecha: d.fechaCreacion
    };
  }

  /** Descarga las notificaciones del usuario si la API soporta GET /api/Notificaciones. */
  async loadFromApi(): Promise<void> {
    if (!this.apiInboxAvailable || !navigator.onLine || !this.storage.getToken()) return;
    try {
      const list = await firstValueFrom(
        this.http.get<NotificacionApiDto[]>(`${environment.apiUrl}/Notificaciones`)
      );
      if (!Array.isArray(list)) return;

      const mapped = list.map(d => this.mapDto(d));

      // Si ya habíamos cargado antes, disparar notificación nativa del navegador por cada nueva alerta sin leer
      if (this.hasLoadedOnce) {
        for (const n of mapped) {
          if (n.id && n.u && !this.seenIds.has(n.id)) {
            this.showNativeNotification(n.t, n.body);
          }
        }
      }

      for (const n of mapped) {
        if (n.id) this.seenIds.add(n.id);
      }

      this.hasLoadedOnce = true;
      this.notifs = mapped;
      this.persist();
    } catch (err) {
      // Si la API desplegada usa Notificaciones solo para tokens de dispositivos (404/405), operar en modo local sin spam
      if (err instanceof HttpErrorResponse && (err.status === 404 || err.status === 405)) {
        this.apiInboxAvailable = false;
        this.stopPolling();
      }
    }
  }

  /** Inicia sondeo automático cada 15s para recibir alertas de otros usuarios sin recargar. */
  startPolling(): void {
    this.stopPolling();
    if (typeof window === 'undefined') return;
    this.pollTimer = setInterval(() => {
      if (navigator.onLine && this.storage.getToken()) {
        void this.loadFromApi();
      }
    }, 15000);
  }

  stopPolling(): void {
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = undefined;
    }
  }

  clearOnLogout(): void {
    this.stopPolling();
    this.notifs = [];
    this.seenIds.clear();
    this.hasLoadedOnce = false;
    this.persist();
  }

  markAllRead(): void {
    const hadUnread = this.hasUnread;
    this.notifs.forEach(n => (n.u = 0));
    if (hadUnread) {
      this.persist();
      if (navigator.onLine && this.storage.getToken()) {
        void firstValueFrom(
          this.http.patch(`${environment.apiUrl}/Notificaciones/leer-todas`, {})
        ).catch(() => {});
      }
    }
  }

  markOneRead(n: Notif): void {
    if (!n.u) return;
    n.u = 0;
    this.persist();
    if (n.id && navigator.onLine && this.storage.getToken()) {
      void firstValueFrom(
        this.http.patch(`${environment.apiUrl}/Notificaciones/${n.id}/leer`, {})
      ).catch(() => {});
    }
  }

  addInApp(title: string, body?: string, objetoId?: number): void {
    this.notifs.unshift({ t: title, body, s: 'Ahora', u: 1, objetoId });
    this.persist();
  }

  notify(title: string, body?: string, objetoId?: number): void {
    this.notifs.unshift({ t: title, body, s: 'Ahora', u: 1, objetoId });
    this.persist();
    this.showNativeNotification(title, body);
  }

  private showNativeNotification(title: string, body?: string): void {
    try {
      if (this.push && 'Notification' in window && Notification.permission === 'granted') {
        if (navigator.serviceWorker?.getRegistration) {
          void navigator.serviceWorker.getRegistration().then(reg => {
            if (reg) void reg.showNotification(title, { body, icon: 'icons/icon-192.png' });
            else new Notification(title, { body, icon: 'icons/icon-192.png' });
          });
        } else {
          new Notification(title, { body, icon: 'icons/icon-192.png' });
        }
      }
    } catch { /* ignorar si el navegador bloquea notificaciones */ }
  }

  async askPush(): Promise<void> {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      this.push = false;
      this.toast('Tu navegador no soporta notificaciones nativas');
      return;
    }
    try {
      if (Notification.permission === 'default') {
        const perm = await Notification.requestPermission();
        this.push = perm === 'granted';
        if (this.push) {
          this.toast('Notificaciones activadas');
          this.showNativeNotification('Findit', 'Las notificaciones push quedaron activadas.');
        } else {
          this.toast('Permiso de notificaciones denegado');
        }
      } else {
        this.push = Notification.permission === 'granted';
        this.toast(this.push ? 'Notificaciones ya están activadas' : 'Activa el permiso desde el candado de la barra de direcciones');
      }
    } catch {
      this.toast('No se pudo solicitar el permiso de notificaciones');
    }
  }

  /** Envía una notificación de prueba (a API si existe /prueba o directamente como notificación PWA local). */
  async sendTestNotification(): Promise<void> {
    if (this.apiInboxAvailable && navigator.onLine && this.storage.getToken()) {
      try {
        const dto = await firstValueFrom(
          this.http.post<NotificacionApiDto>(`${environment.apiUrl}/Notificaciones/prueba`, {})
        );
        const n = this.mapDto(dto);
        if (n.id) this.seenIds.add(n.id);
        this.notifs.unshift(n);
        this.persist();
        this.showNativeNotification(n.t, n.body);
        this.toast('Notificación de prueba guardada y enviada');
        return;
      } catch (err) {
        if (err instanceof HttpErrorResponse && (err.status === 404 || err.status === 405)) {
          this.apiInboxAvailable = false;
        }
      }
    }

    this.notify('Notificación de prueba', 'Las alertas de Findit funcionan correctamente.');
    this.toast('Notificación de prueba enviada');
  }
}
