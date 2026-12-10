import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { ICON, MOON, SUN } from './core/models/models';
import { AuthService } from './core/services/auth.service';
import { NotificationService } from './core/services/notification.service';
import { ThemeService } from './core/services/theme.service';
import { FinditService } from './features/reports/findit.service';
import { SvgComponent } from './shared/components/svg.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, SvgComponent],
  template: `
    <div id="app" [class.nologin]="!auth.user">
      <header>
        <h1>Findit</h1>
        @if (auth.user) { <span class="hola">Hola, {{ primerNombre }}</span> }
        <button class="tema-btn" (click)="theme.alternar()" [attr.aria-label]="theme.esOscuro ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'">
          <app-svg [markup]="theme.esOscuro ? sol : luna" [size]="19" [sw]="1.8" />
        </button>
      </header>

      <main id="main" [class.narrow]="narrow">
        @if (auth.user && !fi.online) {
          <div class="offbar"><b>Sin conexión.</b> Tus reportes se guardarán en el dispositivo y se enviarán al reconectar.</div>
        }
        <router-outlet />
      </main>

      @if (auth.user) {
        <nav id="nav">
          @for (t of tabs; track t.path) {
            <button [routerLink]="'/' + t.path" routerLinkActive="on">
              <span class="ic">
                <app-svg [markup]="t.icon" [size]="24" [sw]="1.8" />
                @if (t.path === 'alertas' && notif.hasUnread) { <i class="dot"></i> }
              </span>
              <span class="lb">{{ t.label }}</span>
            </button>
          }
          <button class="tema-nav" (click)="theme.alternar()">
            <span class="ic"><app-svg [markup]="theme.esOscuro ? sol : luna" [size]="24" [sw]="1.8" /></span>
            <span class="lb">{{ theme.esOscuro ? 'Modo claro' : 'Modo oscuro' }}</span>
          </button>
        </nav>
      }
    </div>

    <div class="toast" [hidden]="!notif.toastMsg">{{ notif.toastMsg }}</div>
  `
})
export class AppComponent {
  auth = inject(AuthService);
  fi = inject(FinditService);
  theme = inject(ThemeService);
  notif = inject(NotificationService);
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
    return (this.auth.user?.nombre || '').trim().split(' ')[0];
  }

  get narrow(): boolean {
    return !!this.auth.user && /^\/(objeto|pwa|perfil\/editar)/.test(this.router.url);
  }
}
