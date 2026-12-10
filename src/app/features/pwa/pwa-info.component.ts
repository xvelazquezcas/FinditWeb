import { Component, inject } from '@angular/core';
import { AuthService } from '../../core/services/auth.service';
import { CameraService } from '../../core/services/camera.service';
import { LocationService } from '../../core/services/location.service';
import { NotificationService } from '../../core/services/notification.service';
import { FinditService } from '../reports/findit.service';

@Component({
  selector: 'app-pwa-info',
  standalone: true,
  template: `
    <h2>Elementos PWA del módulo</h2>
    <div class="card">
      <table>
        <tr><td>Manifest</td><td>Instalable, ícono y pantalla completa. <span class="ok">✔ Banner de instalación</span></td></tr>
        <tr><td>Service Worker</td><td>Caché del app shell: abre sin internet.</td></tr>
        <tr><td>Cache Storage</td><td>Imágenes en <code>findit-fotos-v1</code> y respaldo de estado en <code>findit-datos-v1</code>.</td></tr>
        <tr><td>Cola offline</td><td>Múltiples reportes en IndexedDB (<code>findit-db</code>). <span class="ok">✔ Probar: desconecta el internet y reporta varios objetos.</span></td></tr>
        <tr><td>API-FindIt (Render)</td><td>{{ (auth.apiConnected || fi.objetosApiConnected) ? 'Conectada a api-findit.onrender.com (Auth + Comunidades + Reportes + JWT)' : 'Modo respaldo offline/demo (API en Render no detectada)' }}</td></tr>
        <tr><td>Cámara y QR</td><td>Adaptador <code>CameraService</code> activo ({{ camera.supportsQrDetector ? 'QR nativo disponible' : 'QR en modo compatible' }}).</td></tr>
        <tr><td>Ubicación GPS</td><td>Mapa interactivo <code>Leaflet + OpenStreetMap + Nominatim</code> ({{ location.isSupported ? 'GPS soportado' : 'solo selección manual en mapa' }}).</td></tr>
        <tr><td>Push</td><td>Aviso de coincidencias y sincronización ({{ notif.push ? 'Activadas' : 'Inactivas' }}).</td></tr>
      </table>
    </div>
    <div class="card">
      <div><b>Reportes guardados:</b> {{ fi.allItems().length }}</div>
      <div><b>Pendientes por sincronizar (sin conexión):</b> {{ fi.queue.length }}</div>
      <div><b>Fotos en Cache Storage:</b> {{ fi.cachedPhotosCount }}</div>
    </div>
    @if (fi.online && fi.queue.length) {
      <button class="btn" style="margin-bottom:8px" (click)="sincronizar()">Sincronizar {{ fi.queue.length }} pendiente(s)</button>
    }
    <button class="btn" (click)="fi.setOnline(!fi.online)">{{ fi.online ? 'Simular pérdida de conexión' : 'Restaurar conexión' }}</button>
    <button class="btn sec" style="margin-top:8px" (click)="fi.resetDemo()">Reiniciar demo</button>
  `
})
export class PwaInfoComponent {
  fi = inject(FinditService);
  auth = inject(AuthService);
  camera = inject(CameraService);
  location = inject(LocationService);
  notif = inject(NotificationService);

  async sincronizar(): Promise<void> {
    const n = await this.fi.sincronizarPendientes();
    if (n) this.notif.toast(n + ' reporte(s) sincronizado(s)');
    else this.notif.toast('No se pudieron enviar los pendientes (revisa conexión o sesión)');
  }
}
