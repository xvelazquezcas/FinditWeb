import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { FinditService } from './findit.service';
import { ICON, MOON, SUN } from './models';
import { SvgComponent } from './svg.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, SvgComponent],
  template: `
    <div id="app" [class.nologin]="!fi.user">
      <header>
        <h1>Findit</h1>
        @if (fi.user) { <span class="hola">Hola, {{ primerNombre }}</span> }
        <button class="tema-btn" (click)="fi.alternarTema()" [attr.aria-label]="fi.esOscuro ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'">
          <app-svg [markup]="fi.esOscuro ? sol : luna" [size]="19" [sw]="1.8" />
        </button>
      </header>

      <main id="main" [class.narrow]="narrow">
        @if (fi.user && !fi.online) {
          <div class="offbar"><b>Sin conexión.</b> Tus reportes se guardarán en el dispositivo y se enviarán al reconectar.</div>
        }
        <router-outlet />
      </main>

      @if (fi.user) {
        <nav id="nav">
          @for (t of tabs; track t.path) {
            <button [routerLink]="'/' + t.path" routerLinkActive="on">
              <span class="ic">
                <app-svg [markup]="t.icon" [size]="24" [sw]="1.8" />
                @if (t.path === 'alertas' && fi.hasUnread) { <i class="dot"></i> }
              </span>
              <span class="lb">{{ t.label }}</span>
            </button>
          }
          <button class="tema-nav" (click)="fi.alternarTema()">
            <span class="ic"><app-svg [markup]="fi.esOscuro ? sol : luna" [size]="24" [sw]="1.8" /></span>
            <span class="lb">{{ fi.esOscuro ? 'Modo claro' : 'Modo oscuro' }}</span>
          </button>
        </nav>
      }
    </div>

    <div class="toast" [hidden]="!fi.toastMsg">{{ fi.toastMsg }}</div>
  `
})
export class AppComponent {
  fi = inject(FinditService);
  private router = inject(Router);

  sol = SUN;
  luna = MOON;

  tabs = [
    { path: 'inicio', label: 'Inicio', icon: ICON['home'] },
    { path: 'reportar', label: 'Reportar', icon: ICON['new'] },
    { path: 'coincidencias', label: 'Coincidencias', icon: ICON['match'] },
    { path: 'alertas', label: 'Alertas', icon: ICON['alerts'] },
    { path: 'perfil', label: 'Perfil', icon: ICON['me'] }
  ];

  get primerNombre(): string {
    return (this.fi.user?.nombre || '').trim().split(' ')[0];
  }

  get narrow(): boolean {
    return !!this.fi.user && /^\/(objeto|pwa|perfil\/editar)/.test(this.router.url);
  }
}