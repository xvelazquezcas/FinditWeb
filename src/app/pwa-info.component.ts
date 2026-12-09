import { Component, inject } from '@angular/core';
import { FinditService } from './findit.service';

@Component({
  selector: 'app-pwa-info',
  standalone: true,
  template: `
    <h2>Elementos PWA del módulo</h2>
    <div class="card">
      <table>
        <tr><td>Manifest</td><td>Instalable, ícono y pantalla completa. <span class="ok">✔ Banner de instalación</span></td></tr>
        <tr><td>Service Worker</td><td>Caché del app shell: abre sin internet.</td></tr>
        <tr><td>Cache Storage</td><td>Imágenes de reportes guardadas en <code>findit-fotos-v1</code> y respaldo de estado offline.</td></tr>
        <tr><td>Cola offline</td><td>Múltiples reportes guardados en IndexedDB (<code>findit-db</code>). <span class="ok">✔ Probar: desconecta el internet y reporta varios objetos.</span></td></tr>
        <tr><td>Background Sync</td><td>Envía pendientes al volver la señal.</td></tr>
        <tr><td>Cámara</td><td>Foto del objeto optimizada y guardada en caché.</td></tr>
        <tr><td>Push</td><td>Aviso de coincidencias y solicitudes.</td></tr>
        <tr><td>HTTPS</td><td>Requisito de seguridad.</td></tr>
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

  sincronizar(): void {
    const n = this.fi.sincronizarPendientes();
    if (n) this.fi.toast(n + ' reporte(s) sincronizado(s)');
  }
}
