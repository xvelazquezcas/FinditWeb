import {
  AfterViewInit,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnChanges,
  OnDestroy,
  Output,
  SimpleChanges,
  ViewChild
} from '@angular/core';
import * as L from 'leaflet';
import { GeoCoords } from '../../core/models/models';

const DEFAULT_CENTER: GeoCoords = { lat: 27.3674, lng: -109.9322 }; // Campus UTS (Ciudad Obregón) por defecto

/**
 * Componente visual reutilizable de mapa interactivo (Leaflet + OpenStreetMap).
 * - Usa pin SVG propio (`L.divIcon`) para no depender de imágenes externas ni fallar en builds PWA.
 * - `interactive = true`: permite tocar el mapa o arrastrar el marcador para elegir ubicación exacta.
 * - `interactive = false`: muestra un mapa limpio con la ubicación exacta del reporte.
 */
@Component({
  selector: 'app-map-view',
  standalone: true,
  template: `
    <div class="map-shell">
      <div #mapEl class="map-canvas" [style.height]="height"></div>
      @if (interactive) {
        <div class="map-hint mut">Toca el mapa o arrastra el pin para ajustar el lugar exacto.</div>
      }
    </div>
  `,
  styles: [`
    .map-shell {
      border-radius: 16px;
      overflow: hidden;
      border: 1px solid var(--bd);
      background: var(--beige);
      margin: 8px 0 12px;
    }
    .map-canvas {
      width: 100%;
      z-index: 1;
    }
    .map-hint {
      padding: 7px 12px;
      background: var(--card);
      border-top: 1px solid var(--bd);
      font-size: 12.5px;
    }
  `]
})
export class MapViewComponent implements AfterViewInit, OnChanges, OnDestroy {
  @ViewChild('mapEl', { static: true }) mapEl!: ElementRef<HTMLDivElement>;

  @Input() coords?: GeoCoords;
  @Input() center?: GeoCoords;
  @Input() interactive = false;
  @Input() height = '220px';
  @Output() coordsChange = new EventEmitter<GeoCoords>();

  private map?: L.Map;
  private marker?: L.Marker;

  private readonly pinIcon = L.divIcon({
    className: 'findit-map-pin',
    html: `<div style="width:32px;height:32px;display:flex;align-items:center;justify-content:center;filter:drop-shadow(0 3px 6px rgba(0,0,0,.35))">
      <svg viewBox="0 0 24 24" width="32" height="32">
        <path d="M12 2C7.6 2 4 5.6 4 10c0 5.4 7.1 11.4 7.4 11.7a.9.9 0 0 0 1.2 0C12.9 21.4 20 15.4 20 10c0-4.4-3.6-8-8-8z"
              fill="#d1581f" stroke="#ffffff" stroke-width="1.8"/>
        <circle cx="12" cy="10" r="3" fill="#ffffff"/>
      </svg>
    </div>`,
    iconSize: [32, 32],
    iconAnchor: [16, 31]
  });

  ngAfterViewInit(): void {
    const start = this.coords || this.center || DEFAULT_CENTER;
    const zoom = this.coords ? 17 : 15;

    this.map = L.map(this.mapEl.nativeElement, {
      center: [start.lat, start.lng],
      zoom,
      zoomControl: true,
      attributionControl: true
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© OpenStreetMap'
    }).addTo(this.map);

    if (this.coords) {
      this.placeMarker(this.coords, false);
    }

    if (this.interactive) {
      this.map.on('click', (e: L.LeafletMouseEvent) => {
        const picked: GeoCoords = {
          lat: Number(e.latlng.lat.toFixed(6)),
          lng: Number(e.latlng.lng.toFixed(6))
        };
        this.placeMarker(picked, false);
        this.coordsChange.emit(picked);
      });
    }

    // Asegurar cálculo correcto de tamaño al mostrarse dentro de tarjetas o transiciones
    setTimeout(() => this.map?.invalidateSize(), 120);
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (!this.map) return;

    if (changes['coords'] && this.coords) {
      this.placeMarker(this.coords, true);
    } else if (changes['center'] && this.center && !this.coords) {
      this.map.setView([this.center.lat, this.center.lng], 15);
    }
  }

  private placeMarker(c: GeoCoords, pan: boolean): void {
    if (!this.map) return;
    if (!this.marker) {
      this.marker = L.marker([c.lat, c.lng], {
        icon: this.pinIcon,
        draggable: this.interactive
      }).addTo(this.map);

      if (this.interactive) {
        this.marker.on('dragend', () => {
          const ll = this.marker?.getLatLng();
          if (!ll) return;
          this.coordsChange.emit({
            lat: Number(ll.lat.toFixed(6)),
            lng: Number(ll.lng.toFixed(6))
          });
        });
      }
    } else {
      this.marker.setLatLng([c.lat, c.lng]);
    }

    if (pan) {
      this.map.setView([c.lat, c.lng], Math.max(this.map.getZoom(), 17), { animate: true });
    }
  }

  ngOnDestroy(): void {
    this.map?.remove();
    this.map = undefined;
    this.marker = undefined;
  }
}
