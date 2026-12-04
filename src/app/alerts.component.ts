import { Component, OnInit, inject } from '@angular/core';
import { FinditService } from './findit.service';

@Component({
  selector: 'app-alerts',
  standalone: true,
  template: `
    <h2>Notificaciones</h2>
    @for (n of fi.notifs; track $index) {
      <div class="card"><b>{{ n.t }}</b><div class="mut">{{ n.s }}</div></div>
    }
    @if (!fi.push) {
      <button class="btn sec" (click)="fi.askPush()">Activar notificaciones push</button>
    }
  `
})
export class AlertsComponent implements OnInit {
  fi = inject(FinditService);

  // Al abrir la pantalla, las alertas se marcan como leídas
  ngOnInit(): void {
    setTimeout(() => this.fi.notifs.forEach(n => (n.u = 0)));
  }
}
