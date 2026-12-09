import { Component, OnDestroy, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { FinditService } from './findit.service';
import { StorageService } from './storage.service';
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
          @if (fotoPreview) {
            <img [src]="fotoPreview" alt="">
          } @else {
            <span class="photo-in"><app-svg [markup]="camara" [size]="22" [sw]="1.8" />Subir o tomar foto</span>
          }
        </div>
        <input #archivo type="file" accept="image/jpeg,image/png,image/webp" capture="environment" hidden (change)="pick($event)">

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
          <div class="offnote"><app-svg [markup]="wifiOff" [size]="17" [sw]="1.8" /> Sin conexión: se guardará en caché y se enviará al reconectar</div>
        }
        <button class="btn pub" [disabled]="guardando" (click)="submit()">
          {{ guardando ? 'Guardando...' : (fi.online ? 'Publicar reporte' : 'Guardar sin conexión') }}
        </button>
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
export class NewReportComponent implements OnDestroy {
  fi = inject(FinditService);
  private storage = inject(StorageService);
  private router = inject(Router);
  camara = CAMERA;
  wifiOff = WIFIOFF;
  tipo: Tipo = 'lost';
  fotoPreview = '';
  private fotoBlob: Blob | null = null;
  guardando = false;
  f = {
    t: '',
    d: '',
    c: this.fi.categorias[0],
    l: '',
    fe: new Date().toISOString().slice(0, 10)
  };

  /** Coincidencias en vivo mientras se llena el formulario */
  get live(): { o: Item; sc: number }[] {
    if (this.f.t.trim().length < 2) return [];
    const borrador: Item = { id: 0, tipo: this.tipo, titulo: this.f.t, desc: this.f.d, cat: this.f.c, lugar: this.f.l, fecha: this.f.fe };
    return this.fi.matches(borrador).slice(0, 5);
  }

  async pick(ev: Event): Promise<void> {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    // PROTECCIÓN DE ARCHIVOS: SOLO JPG, PNG O WEBP DE HASTA 10 MB
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      this.fi.toast('Formato no permitido. Usa JPG, PNG o WEBP');
      input.value = '';
      return;
    }
    const maxSize = 10 * 1024 * 1024;
    if (file.size > maxSize) {
      this.fi.toast('La imagen pesa más de 10 MB. Selecciona una imagen más pequeña.');
      input.value = '';
      return;
    }

    // Optimizar imagen y preparar Blob para Cache Storage (sin Base64 en localStorage)
    const blob = await this.storage.optimizeImage(file);
    if (this.fotoPreview) URL.revokeObjectURL(this.fotoPreview);
    this.fotoBlob = blob;
    this.fotoPreview = URL.createObjectURL(blob);
    input.value = '';
  }

  async submit(): Promise<void> {
    if (this.guardando) return;
    const t = this.f.t.trim();
    const l = this.f.l.trim();
    if (!t || !l) {
      this.fi.toast('Título y lugar son obligatorios');
      return;
    }

    this.guardando = true;
    try {
      const it: Item = {
        id: Date.now(),
        tipo: this.tipo,
        titulo: t,
        desc: this.f.d,
        cat: this.f.c,
        lugar: l,
        fecha: this.f.fe,
        autor: this.fi.user?.email,
        estado: 'activo'
      };
      const destino = await this.fi.addReport(it, this.fotoBlob);
      await this.router.navigate([destino]);
    } catch {
      this.fi.toast('No se pudo guardar el reporte en el dispositivo');
    } finally {
      this.guardando = false;
    }
  }

  ngOnDestroy(): void {
    if (this.fotoPreview) URL.revokeObjectURL(this.fotoPreview);
  }
}
