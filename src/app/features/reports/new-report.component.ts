import { Component, OnDestroy, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { CAMERA, GeoCoords, Item, PIN, Tipo, WIFIOFF } from '../../core/models/models';
import { AuthService } from '../../core/services/auth.service';
import { CameraService } from '../../core/services/camera.service';
import { LocationService } from '../../core/services/location.service';
import { NotificationService } from '../../core/services/notification.service';
import { ItemCardComponent } from '../../shared/components/item-card.component';
import { MapViewComponent } from '../../shared/components/map-view.component';
import { SvgComponent } from '../../shared/components/svg.component';
import { FinditService } from './findit.service';

@Component({
  selector: 'app-new-report',
  standalone: true,
  imports: [FormsModule, SvgComponent, ItemCardComponent, MapViewComponent],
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

        <div class="chips" style="margin:6px 0 8px">
          @if (location.isSupported) {
            <button type="button" class="chip" [class.on]="!!coords" [disabled]="buscandoGps" (click)="usarUbicacion()">
              <app-svg [markup]="iPin" [size]="15" [sw]="1.8" />
              {{ buscandoGps ? 'Obteniendo ubicación...' : 'Usar mi GPS' }}
            </button>
          }
          <button type="button" class="chip" [class.on]="mostrarMapa" (click)="mostrarMapa = !mostrarMapa">
            {{ mostrarMapa ? 'Ocultar mapa' : (coords ? 'Ver / mover pin' : 'Elegir en el mapa') }}
          </button>
          @if (coords) {
            <button type="button" class="chip" (click)="quitarPin()">Quitar pin</button>
          }
        </div>

        @if (buscandoDireccion) {
          <div class="mut" style="margin:0 0 8px">Obteniendo dirección del punto seleccionado…</div>
        } @else if (direccionDetectada) {
          <div class="mut" style="margin:0 0 8px">📍 {{ direccionDetectada }}</div>
        }

        @if (mostrarMapa) {
          <app-map-view
            [coords]="coords"
            [center]="campusCenter"
            [interactive]="true"
            height="230px"
            (coordsChange)="onMapPick($event)" />
        }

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
          <app-item-card [it]="x.o" [plain]="true" [pct]="x.sc" (selectItem)="abrir($event)" />
        } @empty {
          <p class="mut">Escribe qué es el objeto y aquí aparecerán las posibles coincidencias.</p>
        }
      </aside>
    </div>
  `
})
export class NewReportComponent implements OnDestroy {
  fi = inject(FinditService);
  location = inject(LocationService);
  private auth = inject(AuthService);
  private camera = inject(CameraService);
  private notif = inject(NotificationService);
  private router = inject(Router);

  camara = CAMERA;
  wifiOff = WIFIOFF;
  iPin = PIN;
  tipo: Tipo = 'lost';
  fotoPreview = '';
  private fotoBlob: Blob | null = null;
  coords?: GeoCoords;
  mostrarMapa = false;
  buscandoGps = false;
  buscandoDireccion = false;
  direccionDetectada = '';
  private ultimoLugarAuto = '';
  guardando = false;

  f = {
    t: '',
    d: '',
    c: this.fi.categorias[0],
    l: '',
    fe: new Date().toISOString().slice(0, 10)
  };

  get campusCenter(): GeoCoords | undefined {
    const com = this.auth.selectedComunidad;
    if (com?.latitud != null && com?.longitud != null) {
      return { lat: com.latitud, lng: com.longitud };
    }
    return undefined;
  }

  /** Coincidencias en vivo mientras se llena el formulario */
  get live(): { o: Item; sc: number }[] {
    if (this.f.t.trim().length < 2) return [];
    const borrador: Item = {
      id: 0,
      tipo: this.tipo,
      titulo: this.f.t,
      desc: this.f.d,
      cat: this.f.c,
      lugar: this.f.l,
      fecha: this.f.fe
    };
    return this.fi.matches(borrador).slice(0, 5);
  }

  async pick(ev: Event): Promise<void> {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    const result = await this.camera.processPhotoFile(file);
    if (!result.ok || !result.photo) {
      this.notif.toast(result.error || 'No se pudo procesar la imagen');
      return;
    }

    this.camera.revokePreview(this.fotoPreview);
    this.fotoBlob = result.photo.blob;
    this.fotoPreview = result.photo.previewUrl;
  }

  async usarUbicacion(): Promise<void> {
    if (this.buscandoGps) return;
    this.buscandoGps = true;
    try {
      const res = await this.location.getCurrentPosition();
      if (!res.ok || !res.coords) {
        this.notif.toast(res.error || 'No se pudo obtener la ubicación');
        return;
      }
      this.coords = res.coords;
      this.mostrarMapa = true;
      await this.resolverDireccion(res.coords);
      this.notif.toast('Ubicación detectada en el mapa');
    } finally {
      this.buscandoGps = false;
    }
  }

  async onMapPick(picked: GeoCoords): Promise<void> {
    this.coords = picked;
    await this.resolverDireccion(picked);
  }

  private async resolverDireccion(c: GeoCoords): Promise<void> {
    this.buscandoDireccion = true;
    try {
      const addr = await this.location.reverseGeocode(c.lat, c.lng);
      const com = this.auth.selectedComunidad;
      let sugerido = addr || '';

      if (com?.latitud != null && com?.longitud != null) {
        const dist = this.location.distanceMeters(c.lat, c.lng, com.latitud, com.longitud);
        if (dist <= 600 && !sugerido.toLowerCase().includes(com.ubicacion.toLowerCase())) {
          sugerido = sugerido ? `${com.ubicacion} · ${sugerido}` : com.ubicacion;
        }
      }

      this.direccionDetectada = sugerido || 'Ubicación fijada en el mapa (sin conexión para dirección)';

      // Rellenar el campo Lugar automáticamente si está vacío o tenía un valor autogenerado previo
      if (sugerido && (!this.f.l.trim() || this.f.l === this.ultimoLugarAuto)) {
        this.f.l = sugerido;
        this.ultimoLugarAuto = sugerido;
      }
    } finally {
      this.buscandoDireccion = false;
    }
  }

  quitarPin(): void {
    this.coords = undefined;
    this.direccionDetectada = '';
    this.mostrarMapa = false;
  }

  abrir(it: Item): void {
    void this.router.navigate(['/objeto', it.id]);
  }

  async submit(): Promise<void> {
    if (this.guardando) return;
    const t = this.f.t.trim();
    const l = this.f.l.trim();
    if (!t || !l) {
      this.notif.toast('Título y lugar son obligatorios');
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
        coords: this.coords,
        autor: this.auth.user?.email,
        autorId: this.auth.user?.id,
        comunidadId: this.auth.selectedComunidadId,
        estado: 'activo'
      };
      const destino = await this.fi.addReport(it, this.fotoBlob);
      await this.router.navigate([destino]);
    } catch {
      this.notif.toast('No se pudo guardar el reporte en el dispositivo');
    } finally {
      this.guardando = false;
    }
  }

  ngOnDestroy(): void {
    this.camera.revokePreview(this.fotoPreview);
  }
}
