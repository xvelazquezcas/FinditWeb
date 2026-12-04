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
        <tr><td>Cola offline</td><td>Reportes guardados en el dispositivo (IndexedDB). <span class="ok">✔ Probar: desconecta el internet y reporta.</span></td></tr>
        <tr><td>Background Sync</td><td>Envía pendientes al volver la señal.</td></tr>
        <tr><td>Cámara</td><td>Foto del objeto en el momento.</td></tr>
        <tr><td>Push</td><td>Aviso de coincidencias y solicitudes.</td></tr>
        <tr><td>HTTPS</td><td>Requisito de seguridad.</td></tr>
      </table>
    </div>
    <div class="card"><b>Pendientes por sincronizar:</b> {{ fi.queue.length }}</div>
    <button class="btn" (click)="fi.setOnline(!fi.online)">{{ fi.online ? 'Simular pérdida de conexión' : 'Restaurar conexión' }}</button>
    <button class="btn sec" style="margin-top:8px" (click)="fi.resetDemo()">Reiniciar demo</button>
  `
})
export class PwaInfoComponent {
  fi = inject(FinditService);
}
