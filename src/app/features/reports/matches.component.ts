import { Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Item } from '../../core/models/models';
import { NotificationService } from '../../core/services/notification.service';
import { ItemCardComponent } from '../../shared/components/item-card.component';
import { FinditService } from './findit.service';

@Component({
  selector: 'app-matches',
  standalone: true,
  imports: [RouterLink, ItemCardComponent],
  template: `
    <h2 style="margin-bottom:2px">Coincidencias</h2>
    @if (it) {
      <p class="mut" style="margin:0 0 6px">Para tu reporte: {{ it.titulo }}</p>
      @if (m.length) {
        <div class="callout">
          <span class="spark-w">✦</span>
          {{ m.length === 1 ? 'Encontramos 1 posible coincidencia' : 'Encontramos ' + m.length + ' posibles coincidencias' }}
        </div>
        @for (x of m; track x.o.id) {
          <app-item-card [it]="x.o" [plain]="true" [pct]="x.sc" (selectItem)="abrir($event)" />
        }
      } @else {
        <p class="mut" style="margin-top:14px">Sin coincidencias por ahora. Te avisaremos con una notificación.</p>
      }
      <div style="height:6px"></div>
      @if (!notif.push) {
        <button class="btn sec" style="margin-bottom:8px" (click)="notif.askPush()">Activar notificaciones</button>
      }
      <button class="btn sec" routerLink="/inicio">Ver todas</button>
    } @else {
      <p class="mut">Aún no hay reportes.</p>
    }
  `
})
export class MatchesComponent {
  fi = inject(FinditService);
  notif = inject(NotificationService);
  private router = inject(Router);

  get it(): Item | undefined {
    return this.fi.last || this.fi.items.find(i => i.tipo === 'lost');
  }

  get m(): { o: Item; sc: number }[] {
    return this.it ? this.fi.matches(this.it) : [];
  }

  abrir(item: Item): void {
    void this.router.navigate(['/objeto', item.id]);
  }
}
