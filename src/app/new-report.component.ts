import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { FinditService } from './findit.service';
import { CAMERA, Item, Tipo, WIFIOFF } from './models';
import { SvgComponent } from './svg.component';
import { ItemCardComponent } from './item-card.component';

@Component({
  selector: 'app-new-report',
  standalone: true,
  imports: [FormsModule, SvgComponent, ItemCardComponent],
  template: `
    <div class="split">
      <div>
        <h2>Reportar objeto</h2>
        <div class="pills">
          <button class="pill" [class.on]="tipo === 'lost'" (click)="tipo = 'lost'">Perdí</button>
          <button class="pill" [class.on]="tipo === 'found'" (click)="tipo = 'found'">Encontré</button>
        </div>

        <div class="photo" (click)="archivo.click()">
          @if (foto) {
            <img [src]="foto" alt="">
          } @else {
            <span class="photo-in"><app-svg [markup]="camara" [size]="22" [sw]="1.8" />Subir o tomar foto</span>
          }
        </div>
        <input #archivo type="file" accept="image/*" capture="environment" hidden (change)="pick($event)">

        <div class="grid2">
          <div>
            <label>Qué es</label>
            <input class="has-ic ic-tag" placeholder="Ej. Mochila negra" [(ngModel)]="f.t">
          </div>
          <div>
            <label>Categoría</label>
            <select class="has-ic ic-grid" [(ngModel)]="f.c">
              @for (c of fi.categorias; track c) { <option [value]="c">{{ c }}</option> }
            </select>
          </div>
          <div>
            <label>Lugar</label>
            <input class="has-ic ic-pin" placeholder="Ej. Cafetería, edificio C" [(ngModel)]="f.l">
          </div>
          <div>
            <label>Fecha</label>
            <input class="has-ic ic-cal" type="date" [(ngModel)]="f.fe">
          </div>
        </div>
        <label>Descripción</label>
        <textarea rows="2" placeholder="Color, marca, detalles…" [(ngModel)]="f.d"></textarea>

        @if (!fi.online) {
          <div class="offnote"><app-svg [markup]="wifiOff" [size]="17" [sw]="1.8" /> Sin conexión: se enviará solo</div>
        }
        <button class="btn pub" (click)="submit()">{{ fi.online ? 'Publicar reporte' : 'Guardar sin conexión' }}</button>
      </div>

      <aside class="split-side">
        <div class="side-title"><span class="spark">✦</span> Coincidencias sugeridas</div>
        @for (x of live; track x.o.id) {
          <app-item-card [it]="x.o" [plain]="true" [pct]="x.sc" />
        } @empty {
          <p class="mut">Escribe qué es el objeto y aquí aparecerán las posibles coincidencias.</p>
        }
      </aside>
    </div>
  `
})
export class NewReportComponent {
  fi = inject(FinditService);
  private router = inject(Router);
  camara = CAMERA;
  wifiOff = WIFIOFF;
  tipo: Tipo = 'lost';
  foto = '';
  f = { t: '', d: '', c: this.fi.categorias[0], l: '', fe: '2026-11-12' };

  /** Coincidencias en vivo mientras se llena el formulario */
  get live(): { o: Item; sc: number }[] {
    if (this.f.t.trim().length < 2) return [];
    const borrador: Item = { id: 0, tipo: this.tipo, titulo: this.f.t, desc: this.f.d, cat: this.f.c, lugar: this.f.l, fecha: this.f.fe };
    return this.fi.matches(borrador).slice(0, 5);
  }

  
pick(ev: Event): void {
  const file = (ev.target as HTMLInputElement).files?.[0];
  if (!file) return;

  // PROTECCIÓN DE ARCHIVOS: SOLO JPG, PNG O WEBP DE HASTA 10 MB
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    this.fi.toast('Formato no permitido. Usa JPG, PNG o WEBP');
    return;
  }

  // LÍMITE MÁXIMO DE 10 MB
  const maxSize = 10 * 1024 * 1024;

  if (file.size > maxSize) {
    this.fi.toast('La imagen pesa más de 10 MB. Selecciona una imagen más pequeña.');
    return;
  }

  const r = new FileReader();
  r.onload = () => {
    this.foto = r.result as string;
  };
  r.readAsDataURL(file);
}

  submit(): void {
    const t = this.f.t.trim();
    const l = this.f.l.trim();
    if (!t || !l) {
      this.fi.toast('Título y lugar son obligatorios');
      return;
    }
    const it: Item = { id: Date.now(), tipo: this.tipo, titulo: t, desc: this.f.d, cat: this.f.c, lugar: l, fecha: this.f.fe, foto: this.foto,
      autor: this.fi.user?.email, estado: 'activo' };
    const destino = this.fi.addReport(it);
    this.router.navigate([destino]);
  }
}
