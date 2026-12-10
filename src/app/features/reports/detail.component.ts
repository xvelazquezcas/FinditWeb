import { Location } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { CAL, CHAT, Item, PIN, USERCHECK, catSvg } from '../../core/models/models';
import { AuthService } from '../../core/services/auth.service';
import { LocationService } from '../../core/services/location.service';
import { MapViewComponent } from '../../shared/components/map-view.component';
import { SvgComponent } from '../../shared/components/svg.component';
import { FinditService } from './findit.service';

@Component({
  selector: 'app-detail',
  standalone: true,
  imports: [SvgComponent, MapViewComponent],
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

      <div class="meta">
        <app-svg [markup]="iPin" [size]="19" [sw]="1.8" /> {{ it.lugar }}
      </div>
      @if (direccionMapa && direccionMapa !== it.lugar) {
        <div class="mut" style="margin:-4px 0 8px 29px">{{ direccionMapa }}</div>
      }
      <div class="meta"><app-svg [markup]="iCal" [size]="19" [sw]="1.8" /> {{ fechaCorta }}</div>
      @if (it.autor) {
        <div class="meta"><app-svg [markup]="iUser" [size]="19" [sw]="1.8" /> {{ mine ? 'Publicado por ti' : 'Publicado por usuario verificado' }}</div>
      }

      @if (it.coords) {
        <div style="margin-top:12px">
          <app-map-view [coords]="it.coords" [interactive]="false" height="200px" />
          <a class="chip" [href]="mapsUrl" target="_blank" rel="noopener" style="display:inline-flex;align-items:center;gap:6px;text-decoration:none">
            <app-svg [markup]="iPin" [size]="14" [sw]="1.8" /> Abrir en Google Maps ↗
          </a>
        </div>
      }

      <div style="height:16px"></div>

      @if (recuperado) {
        <div class="card"><b>✔ Este objeto ya fue recuperado y entregado.</b></div>
      } @else {
        @if (!mine) {
          @if (yaSolicite) {
            <div class="card">
              <b>✔ Solicitud enviada</b>
              <div class="mut">El autor ya fue notificado y podrá confirmar la recuperación cuando coordinen la entrega.</div>
            </div>
          } @else {
            <button class="btn" (click)="solicitar()">{{ it.tipo === 'found' ? 'Solicitar recuperación' : 'Yo lo encontré' }}</button>
          }
          <div style="height:8px"></div>
          <button class="btn sec btn-ic" (click)="fi.contactar(it)"><app-svg [markup]="iChat" [size]="18" [sw]="1.8" /> Contactar de forma segura</button>
        } @else {
          <div class="card">
            <b>Solicitudes de recuperación: {{ nSolicitudes }}</b>
            @if (nSolicitudes > 0) {
              <div class="mut" style="margin:6px 0 8px">Usuarios interesados en coordinar la entrega:</div>
              @for (sol of it.solicitudes || []; track $index) {
                <div class="row" style="align-items:center;justify-content:space-between;padding:8px 0;border-top:1px solid var(--bd)">
                  <span>{{ sol }}</span>
                  <button class="btn sm" (click)="confirmar()">Confirmar entrega</button>
                </div>
              }
            } @else {
              <div class="mut" style="margin-top:4px">Aún no hay solicitudes. Cuando alguien solicite recuperar o avise que encontró el objeto, aparecerá aquí.</div>
            }
          </div>
        }

        @if ((mine && nSolicitudes === 0) || auth.isAdmin) {
          <div style="height:8px"></div>
          <button class="btn" (click)="confirmar()">Confirmar recuperación</button>
        }
      }

      @if (mine) {
        <div style="height:8px"></div>
        <button class="btn sec" (click)="verCoincidencias()">Ver coincidencias</button>
      }

      @if (auth.isAdmin) {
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
export class DetailComponent implements OnInit {
  fi = inject(FinditService);
  auth = inject(AuthService);
  private locService = inject(LocationService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private location = inject(Location);

  it: Item | undefined;
  direccionMapa = '';
  iPin = PIN;
  iCal = CAL;
  iUser = USERCHECK;
  iChat = CHAT;

  async ngOnInit(): Promise<void> {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    this.it = this.fi.allItems().find(i => i.id === id);
    const fresh = await this.fi.refreshItem(id);
    if (fresh) this.it = fresh;
    if (!this.it) {
      void this.router.navigate(['/inicio']);
      return;
    }

    if (this.it.coords) {
      const addr = await this.locService.reverseGeocode(this.it.coords.lat, this.it.coords.lng);
      if (addr) this.direccionMapa = addr;
    }
  }

  get mine(): boolean { return !!this.it && this.fi.esAutor(this.it); }
  get recuperado(): boolean { return this.it?.estado === 'recuperado'; }
  get nSolicitudes(): number { return this.it?.solicitudes?.length || 0; }
  get yaSolicite(): boolean {
    const em = this.auth.user?.email?.toLowerCase();
    return !!em && !!this.it?.solicitudes?.some(s => s.toLowerCase() === em);
  }
  get icono(): string { return catSvg(this.it ? this.it.cat : 'Otros'); }
  get mapsUrl(): string { return this.it?.coords ? this.locService.googleMapsUrl(this.it.coords) : ''; }

  get fechaCorta(): string {
    const meses = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    const [a, m, d] = (this.it?.fecha || '').split('-');
    return meses[+m - 1] ? `${+d} ${meses[+m - 1]} ${a}` : this.it?.fecha || '';
  }

  volver(): void {
    if (window.history.length > 1) this.location.back();
    else void this.router.navigate(['/inicio']);
  }

  solicitar(): void {
    if (!this.it) return;
    this.fi.solicitar(this.it);
  }

  confirmar(): void {
    if (this.it) this.fi.confirmarRecuperacion(this.it);
  }

  aprobar(): void {
    if (this.it) this.fi.aprobar(this.it);
  }

  async marcar(): Promise<void> {
    if (!this.it) return;
    await this.fi.marcarRevision(this.it);
    this.volver();
  }

  eliminar(): void {
    if (!this.it) return;
    if (confirm('¿Eliminar esta publicación? No se puede deshacer.')) {
      this.fi.eliminarItem(this.it.id);
      void this.router.navigate(['/inicio']);
    }
  }

  verCoincidencias(): void {
    this.fi.last = this.it || null;
    void this.router.navigate(['/coincidencias']);
  }
}
