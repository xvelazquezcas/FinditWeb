import { Component, OnInit, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Notif } from '../../core/models/models';
import { NotificationService } from '../../core/services/notification.service';

@Component({
  selector: 'app-alerts',
  standalone: true,
  template: `
    <div class="adm-head">
      <h2>Notificaciones</h2>
      <button class="btn sec sm" [disabled]="cargando" (click)="actualizar()">
        {{ cargando ? 'Actualizando...' : 'Actualizar' }}
      </button>
    </div>

    @if (!notif.push) {
      <button class="btn" style="margin-bottom:10px" (click)="notif.askPush()">Activar notificaciones push</button>
    } @else {
      <button class="btn sec" style="margin-bottom:10px" (click)="notif.sendTestNotification()">Probar notificación</button>
    }

    @for (n of notif.notifs; track $index) {
      <div class="card" [style.cursor]="n.objetoId ? 'pointer' : 'default'"
           [style.border-left]="n.u ? '4px solid var(--pri)' : ''"
           (click)="abrir(n)">
        <b>{{ n.t }}</b>
        @if (n.body) {
          <div style="margin-top:2px">{{ n.body }}</div>
        }
        <div class="mut" style="margin-top:4px">
          {{ n.s }}{{ n.objetoId ? ' · Tocar para ver reporte' : '' }}
        </div>
      </div>
    } @empty {
      <p class="mut">No tienes notificaciones por ahora. Te avisaremos cuando haya coincidencias, solicitudes o mensajes sobre tus reportes.</p>
    }
  `
})
export class AlertsComponent implements OnInit {
  notif = inject(NotificationService);
  private router = inject(Router);
  cargando = false;

  async ngOnInit(): Promise<void> {
    await this.actualizar();
    setTimeout(() => this.notif.markAllRead(), 400);
  }

  async actualizar(): Promise<void> {
    if (this.cargando) return;
    this.cargando = true;
    try {
      await this.notif.loadFromApi();
    } finally {
      this.cargando = false;
    }
  }

  abrir(n: Notif): void {
    this.notif.markOneRead(n);
    if (n.objetoId) {
      void this.router.navigate(['/objeto', n.objetoId]);
    }
  }
}
