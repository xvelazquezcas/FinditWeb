import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Item, Tipo } from '../../core/models/models';
import { NotificationService } from '../../core/services/notification.service';
import { ItemCardComponent } from '../../shared/components/item-card.component';
import { FinditService } from './findit.service';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [FormsModule, RouterLink, ItemCardComponent],
  template: `
    @if (fi.install) {
      <div class="banner">
        <b>Instala Findit</b>
        <div class="mut">Agrégala a tu pantalla de inicio y úsala como app.</div>
        <div class="row" style="margin-top:10px">
          <button class="btn sm" (click)="instalar()">Instalar</button>
          <button class="btn sec sm" (click)="fi.install = false">Ahora no</button>
        </div>
      </div>
    }

    <div class="topbar">
      <div class="search">
        <input class="has-ic ic-search" placeholder="Busca llaves, mochila, laptop…" [(ngModel)]="fi.q">
      </div>
      <button class="btn rep" routerLink="/reportar">+ Reportar objeto</button>
    </div>

    <div class="chips">
      @for (c of filtros; track c.id) {
        <button class="chip" [class.on]="fi.filt === c.id" (click)="fi.filt = c.id">{{ c.label }}</button>
      }
      <select class="chip sel" [(ngModel)]="fi.fCat" aria-label="Categoría">
        <option value="">Categoría</option>
        @for (c of fi.categorias; track c) { <option [value]="c">{{ c }}</option> }
      </select>
      <input class="chip sel w-lugar" placeholder="Lugar" [(ngModel)]="fi.fLugar" aria-label="Lugar">
      <input class="chip sel w-fecha" type="date" [(ngModel)]="fi.fFecha" aria-label="Fecha desde">
      <select class="chip sel" [(ngModel)]="fi.fEstado" aria-label="Estado">
        <option value="activo">Activos</option>
        <option value="recuperado">Recuperados</option>
        <option value="todos">Todos</option>
      </select>
      @if (hayFiltros) {
        <button class="chip" (click)="fi.limpiarFiltros()">Limpiar filtros</button>
      }
    </div>

    @if (lista.length) {
      <div class="list">
        @for (i of lista; track i.id) {
          <app-item-card [it]="i" [pend]="fi.queue.includes(i)" (selectItem)="abrir($event)" />
        }
      </div>
    } @else {
      <p class="mut">Sin resultados.</p>
    }
  `
})
export class HomeComponent {
  fi = inject(FinditService);
  private notif = inject(NotificationService);
  private router = inject(Router);

  filtros: { id: 'all' | Tipo; label: string }[] = [
    { id: 'all', label: 'Todos' },
    { id: 'lost', label: 'Perdidos' },
    { id: 'found', label: 'Encontrados' }
  ];

  get hayFiltros(): boolean {
    const f = this.fi;
    return !!(f.q || f.fCat || f.fLugar || f.fFecha || f.filt !== 'all' || f.fEstado !== 'activo');
  }

  get lista(): Item[] {
    const f = this.fi;
    const q = f.q.toLowerCase();
    const lugar = f.fLugar.trim().toLowerCase();
    return f.visibles().filter(i => {
      const estado = i.estado || 'activo';
      return (f.filt === 'all' || i.tipo === f.filt)
        && (i.titulo + i.desc + i.lugar).toLowerCase().includes(q)
        && (!f.fCat || i.cat === f.fCat)
        && (!lugar || i.lugar.toLowerCase().includes(lugar))
        && (!f.fFecha || i.fecha >= f.fFecha)
        && (f.fEstado === 'todos' || estado === f.fEstado);
    });
  }

  abrir(it: Item): void {
    void this.router.navigate(['/objeto', it.id]);
  }

  instalar(): void {
    this.fi.install = false;
    this.notif.toast('App instalada (simulación)');
  }
}
