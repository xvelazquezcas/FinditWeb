import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { FinditService } from './findit.service';
import { BrandComponent } from './brand.component';
import { SvgComponent } from './svg.component';
import { PIN, USERCHECK } from './models';

/** Pantalla principal: comunidades disponibles (por ahora, la de la UTS). */
@Component({
  selector: 'app-comunidades',
  standalone: true,
  imports: [BrandComponent, SvgComponent],
  template: `
    <app-brand tagline="Encuentra lo que perdiste en tu universidad" />

    <button class="btn" (click)="irLogin()">Iniciar sesión</button>

    <h2 class="com-titulo">Comunidades</h2>

    <div class="card com-card">
      <div class="com-head">
        <div class="com-ava">UTS</div>
        <div>
          <b>Comunidad UTS</b>
          <div class="mut">Objetos perdidos y encontrados del campus</div>
        </div>
      </div>
      <div class="com-meta mut">
        <span><app-svg [markup]="pin" [size]="15" /> Campus UTS</span>
        <span><app-svg [markup]="users" [size]="15" /> {{ reportes }} reportes activos</span>
      </div>
      <button class="btn sec" (click)="irLogin()">Entrar</button>
    </div>

    <p class="mut" style="text-align:center;margin:12px 0 0">¿No tienes cuenta? <a class="link-or" href="#/registro">Crear cuenta</a></p>
  `
})
export class ComunidadesComponent {
  fi = inject(FinditService);
  private router = inject(Router);
  pin = PIN;
  users = USERCHECK;

  get reportes(): number {
    return this.fi.visibles().filter(i => (i.estado || 'activo') === 'activo').length;
  }

  irLogin(): void { this.router.navigate(['/login']); }
}
