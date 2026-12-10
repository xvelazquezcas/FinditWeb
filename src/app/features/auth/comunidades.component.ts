import { Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Comunidad, PIN, USERCHECK } from '../../core/models/models';
import { AuthService } from '../../core/services/auth.service';
import { BrandComponent } from '../../shared/components/brand.component';
import { SvgComponent } from '../../shared/components/svg.component';
import { FinditService } from '../reports/findit.service';

/** Pantalla principal: comunidades disponibles (cargadas desde API-FindIt o caché offline). */
@Component({
  selector: 'app-comunidades',
  standalone: true,
  imports: [RouterLink, BrandComponent, SvgComponent],
  template: `
    <app-brand tagline="Encuentra lo que perdiste en tu universidad" />

    <button class="btn" (click)="irLogin()">Iniciar sesión</button>

    <h2 class="com-titulo">Comunidades</h2>

    @for (c of auth.comunidades; track c.id) {
      <div class="card com-card">
        <div class="com-head">
          @if (c.logo) {
            <img class="com-ava" [src]="c.logo" [alt]="c.nombre" style="object-fit:cover">
          } @else {
            <div class="com-ava">{{ iniciales(c) }}</div>
          }
          <div>
            <b>{{ c.nombre }}</b>
            <div class="mut">{{ c.descripcion || c.institucion }}</div>
          </div>
        </div>
        <div class="com-meta mut">
          <span><app-svg [markup]="pin" [size]="15" /> {{ c.ubicacion }}</span>
          <span><app-svg [markup]="users" [size]="15" /> {{ reportesDe(c.id) }} reportes activos</span>
        </div>
        <button class="btn sec" (click)="entrar(c)">Entrar</button>
      </div>
    }

    <p class="mut" style="text-align:center;margin:12px 0 0">
      ¿No tienes cuenta? <a class="link-or" routerLink="/registro">Crear cuenta</a>
    </p>
  `
})
export class ComunidadesComponent {
  auth = inject(AuthService);
  private fi = inject(FinditService);
  private router = inject(Router);
  pin = PIN;
  users = USERCHECK;

  iniciales(c: Comunidad): string {
    return (c.nombre || 'FI')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map(w => w[0].toUpperCase())
      .join('');
  }

  reportesDe(comunidadId: number): number {
    return this.fi.visibles().filter(
      i => (i.estado || 'activo') === 'activo' && (!i.comunidadId || i.comunidadId === comunidadId)
    ).length;
  }

  entrar(c: Comunidad): void {
    this.auth.selectComunidad(c.id);
    void this.router.navigate(['/login']);
  }

  irLogin(): void {
    void this.router.navigate(['/login']);
  }
}
