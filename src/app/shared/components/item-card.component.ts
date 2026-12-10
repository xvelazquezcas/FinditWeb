import { Component, EventEmitter, Input, Output } from '@angular/core';
import { Item, catSvg } from '../../core/models/models';
import { SvgComponent } from './svg.component';

/** Componente visual puro: tarjeta de reporte sin lógica de negocio ni enrutamiento. */
@Component({
  selector: 'app-item-card',
  standalone: true,
  imports: [SvgComponent],
  template: `
    @if (plain) {
      <div class="mini" (click)="selectItem.emit(it)">
        @if (it.foto) {
          <img class="mthumb" [src]="it.foto" alt="">
        } @else {
          <div class="mthumb"><app-svg [markup]="icono" [size]="22" [sw]="1.7" /></div>
        }
        <div class="minfo">
          <b>{{ it.titulo }}</b>
          <div class="mut">{{ it.lugar }} · {{ it.fecha }}</div>
        </div>
        @if (pct !== null) { <span class="pct">{{ pct }}%</span> }
      </div>
    } @else {
      <div class="item" (click)="selectItem.emit(it)">
        <div class="band">
          @if (it.foto) {
            <img [src]="it.foto" alt="">
          } @else {
            <app-svg [markup]="icono" [size]="42" [sw]="1.5" />
          }
        </div>
        <div class="ibody">
          <div class="it">{{ it.titulo }}</div>
          <div class="mut">{{ it.lugar }}</div>
          <div class="ist">
            <span [class]="'st ' + it.tipo">{{ it.tipo === 'lost' ? 'Perdido' : 'Encontrado' }}</span>
            @if (pend) { <span class="tag pend">PENDIENTE</span> }
            @if (it.estado === 'recuperado') { <span class="tag rec">RECUPERADO</span> }
            @if (it.moderacion === 'revision') { <span class="tag pend">EN REVISIÓN</span> }
          </div>
        </div>
      </div>
    }
  `
})
export class ItemCardComponent {
  @Input({ required: true }) it!: Item;
  @Input() pend = false;
  @Input() plain = false;
  @Input() pct: number | null = null;
  @Output() selectItem = new EventEmitter<Item>();

  get icono(): string {
    return catSvg(this.it.cat);
  }
}
