import { Component, inject } from '@angular/core';
import { Location } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { FinditService } from './findit.service';
import { CAL, CHAT, Item, PIN, USERCHECK, catSvg } from './models';
import { SvgComponent } from './svg.component';

@Component({
  selector: 'app-detail',
  standalone: true,
  imports: [SvgComponent],
  template: `
    @if (it) {
      <button class="chip" (click)="volver()">← Volver</button>
      <div style="height:10px"></div>

      <div class="hero">
        @if (it.foto) {
          <img [src]="it.foto" alt="">
        } @else {
          <app-svg [markup]="icono" [size]="64" [sw]="1.5" />
        }
      </div>

      <div class="tags">
        <span [class]="'pillt ' + it.tipo">{{ it.tipo === 'lost' ? 'Perdido' : 'Encontrado' }}</span>
        <span class="pillt cat">{{ it.cat }}</span>
        @if (recuperado) { <span class="tag rec">RECUPERADO</span> }
        @if (it.moderacion === 'revision') { <span class="tag pend">EN REVISIÓN</span> }
      </div>

      <h2 class="dt">{{ it.titulo }}</h2>
      <p class="desc">{{ it.desc || 'Sin descripción' }}</p>

      <div class="meta"><app-svg [markup]="iPin" [size]="19" [sw]="1.8" /> {{ it.lugar }}</div>
      <div class="meta"><app-svg [markup]="iCal" [size]="19" [sw]="1.8" /> {{ fechaCorta }}</div>
      @if (it.autor) {
        <div class="meta"><app-svg [markup]="iUser" [size]="19" [sw]="1.8" /> {{ mine ? 'Publicado por ti' : 'Publicado por usuario verificado' }}</div>
      }
      <div style="height:16px"></div>

      @if (recuperado) {
        <div class="card"><b>✔ Este objeto ya fue recuperado.</b></div>
      } @else {
        @if (!mine) {
          <button class="btn" (click)="solicitar()">{{ it.tipo === 'found' ? 'Solicitar recuperación' : 'Yo lo encontré' }}</button>
          <div style="height:8px"></div>
          <button class="btn sec btn-ic" (click)="fi.contactar(it)"><app-svg [markup]="iChat" [size]="18" [sw]="1.8" /> Contactar de forma segura</button>
        } @else {
          <div class="card">
            <b>Solicitudes de recuperación: {{ nSolicitudes }}</b>
            <div class="mut">Cuando el objeto regrese con su dueño, confírmalo para cerrar el reporte.</div>
          </div>
        }
        @if (mine || fi.isAdmin) {
          <div style="height:8px"></div>
          <button class="btn" (click)="confirmar()">Confirmar recuperación</button>
        }
      }

      @if (mine) {
        <div style="height:8px"></div>
        <button class="btn sec" (click)="verCoincidencias()">Ver coincidencias</button>
      }

      @if (fi.isAdmin) {
        <div style="height:8px"></div>
        @if (it.moderacion === 'revision') {
          <button class="btn" (click)="aprobar()">Aprobar publicación</button>
          <div style="height:8px"></div>
        }
        <button class="btn sec" (click)="eliminar()">Eliminar publicación (moderación)</button>
      } @else if (!mine && it.moderacion !== 'revision') {
        <div style="height:8px"></div>
        <button class="btn sec" (click)="marcar()">Reportar publicación inapropiada</button>
      }
    }
  `
})
export class DetailComponent {
  fi = inject(FinditService);
  private router = inject(Router);
  private location = inject(Location);
  it: Item | undefined;
  iPin = PIN;
  iCal = CAL;
  iUser = USERCHECK;
  iChat = CHAT;

  constructor() {
    const id = Number(inject(ActivatedRoute).snapshot.paramMap.get('id'));
    this.it = this.fi.allItems().find(i => i.id === id);
    if (!this.it) this.router.navigate(['/inicio']);
  }

  get mine(): boolean { return !!this.it && this.fi.esAutor(this.it); }
  get recuperado(): boolean { return this.it?.estado === 'recuperado'; }
  get nSolicitudes(): number { return this.it?.solicitudes?.length || 0; }
  get icono(): string { return catSvg(this.it ? this.it.cat : 'Otros'); }

  /** 2026-11-28 → 28 nov 2026 */
  get fechaCorta(): string {
    const meses = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    const [a, m, d] = (this.it?.fecha || '').split('-');
    return meses[+m - 1] ? `${+d} ${meses[+m - 1]} ${a}` : this.it?.fecha || '';
  }

  volver(): void {
    if (window.history.length > 1) this.location.back();
    else this.router.navigate(['/inicio']);
  }

  solicitar(): void {
    if (!this.it) return;
    if (this.it.tipo === 'found') this.fi.solicitar(this.it);
    else this.fi.contactar(this.it);
    this.volver();
  }

  confirmar(): void {
    if (!this.it) return;
    this.fi.confirmarRecuperacion(this.it);
  }

  aprobar(): void {
    if (this.it) this.fi.aprobar(this.it);
  }

  marcar(): void {
    if (!this.it) return;
    this.fi.marcarRevision(this.it);
    this.volver();
  }

  eliminar(): void {
    if (!this.it) return;
    if (confirm('¿Eliminar esta publicación? No se puede deshacer.')) {
      this.fi.eliminarItem(this.it.id);
      this.router.navigate(['/inicio']);
    }
  }

  verCoincidencias(): void {
    this.fi.last = this.it || null;
    this.router.navigate(['/coincidencias']);
  }
}
