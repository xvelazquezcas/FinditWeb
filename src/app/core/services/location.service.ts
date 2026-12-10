import { Injectable } from '@angular/core';
import { GeoCoords } from '../models/models';

export interface LocationResult {
  ok: boolean;
  coords?: GeoCoords;
  error?: string;
}

interface NominatimResponse {
  display_name?: string;
  name?: string;
  address?: {
    amenity?: string;
    building?: string;
    university?: string;
    college?: string;
    road?: string;
    house_number?: string;
    neighbourhood?: string;
    suburb?: string;
    city?: string;
    town?: string;
    village?: string;
    municipality?: string;
    state?: string;
  };
}

/**
 * Adaptador de hardware y geocodificación para ubicación móvil:
 * - GPS nativo (`navigator.geolocation`)
 * - Geocodificación inversa gratuita con OpenStreetMap Nominatim (coordenadas → dirección legible)
 * - Cálculo de distancia al campus y enlace directo a Google Maps.
 */
@Injectable({ providedIn: 'root' })
export class LocationService {
  get isSupported(): boolean {
    return typeof navigator !== 'undefined' && 'geolocation' in navigator;
  }

  getCurrentPosition(timeoutMs = 10000): Promise<LocationResult> {
    if (!this.isSupported) {
      return Promise.resolve({
        ok: false,
        error: 'Tu dispositivo o navegador no soporta geolocalización'
      });
    }

    return new Promise(resolve => {
      navigator.geolocation.getCurrentPosition(
        pos => {
          resolve({
            ok: true,
            coords: {
              lat: Number(pos.coords.latitude.toFixed(6)),
              lng: Number(pos.coords.longitude.toFixed(6)),
              accuracy: Math.round(pos.coords.accuracy)
            }
          });
        },
        err => {
          let error = 'No se pudo obtener tu ubicación';
          if (err.code === err.PERMISSION_DENIED) error = 'Permiso de ubicación denegado';
          else if (err.code === err.POSITION_UNAVAILABLE) error = 'Ubicación no disponible en este momento';
          else if (err.code === err.TIMEOUT) error = 'Tiempo de espera agotado al obtener ubicación';
          resolve({ ok: false, error });
        },
        { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 30000 }
      );
    });
  }

  /**
   * Convierte coordenadas (lat, lng) en una dirección corta y legible usando OpenStreetMap Nominatim.
   * Devuelve null si no hay conexión o si el servicio tarda demasiado.
   */
  async reverseGeocode(lat: number, lng: number): Promise<string | null> {
    if (typeof navigator !== 'undefined' && !navigator.onLine) return null;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    try {
      const url =
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2` +
        `&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}` +
        `&zoom=18&addressdetails=1&accept-language=es`;

      const res = await fetch(url, {
        signal: controller.signal,
        headers: { Accept: 'application/json' }
      });
      if (!res.ok) return null;

      const data = (await res.json()) as NominatimResponse;
      return this.buildReadableAddress(data);
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  private buildReadableAddress(data: NominatimResponse): string | null {
    const a = data.address;
    if (a) {
      const parts: string[] = [];
      const poi = data.name || a.building || a.amenity || a.university || a.college;
      const road = a.road ? (a.house_number ? `${a.road} ${a.house_number}` : a.road) : '';
      const area = a.neighbourhood || a.suburb || '';
      const city = a.city || a.town || a.village || a.municipality || '';

      if (poi) parts.push(poi);
      if (road && !parts.includes(road)) parts.push(road);
      if (area && parts.length < 2) parts.push(area);
      if (city && !parts.includes(city)) parts.push(city);

      if (parts.length) return parts.join(', ');
    }
    if (data.display_name) {
      return data.display_name.split(',').slice(0, 3).map(s => s.trim()).join(', ');
    }
    return null;
  }

  formatCoords(c: GeoCoords): string {
    return `${c.lat.toFixed(5)}, ${c.lng.toFixed(5)}`;
  }

  googleMapsUrl(c: GeoCoords): string {
    return `https://www.google.com/maps?q=${c.lat},${c.lng}`;
  }

  /** Distancia aproximada en metros entre dos coordenadas (fórmula de Haversine). */
  distanceMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
    const R = 6371000;
    const toRad = (deg: number) => (deg * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
    return Math.round(2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
  }
}
