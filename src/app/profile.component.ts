import { Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FinditService } from './findit.service';
import { Item, User } from './models';
import { ItemCardComponent } from './item-card.component';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [RouterLink, ItemCardComponent],
  template: `
    <h2>Mi perfil</h2>
    <div class="card row">
      <div class="thumb" style="border-radius:50%;font-weight:700;font-size:26px">{{ u.nombre[0].toUpperCase() }}</div>
      <div>
        <b>{{ u.nombre }}</b>
        <div class="mut">{{ u.email }}</div>
        <div class="mut">{{ u.mat ? 'Matrícula ' + u.mat + ' · ' : '' }}{{ u.rol === 'admin' ? 'Administrador' : 'Usuario' }}</div>
      </div>
    </div>
    <button class="btn sec" style="margin-bottom:8px" routerLink="/perfil/editar">Editar perfil</button>

    <h2 style="font-size:15px">Mis reportes ({{ mine.length }})</h2>
    @if (mine.length) {
      <div class="list">
        @for (i of mine; track i.id) {
          <app-item-card [it]="i" [pend]="fi.queue.includes(i)" />
        }
      </div>
    } @else {
      <p class="mut">Aún no has reportado objetos.</p>
    }

    @if (fi.isAdmin) {
      <button class="btn" style="margin:6px 0" routerLink="/admin">Panel de administración</button>
    }
    <button class="btn sec" style="margin:6px 0" routerLink="/pwa">Ver elementos PWA</button>
    <button class="btn sec" (click)="logout()">Cerrar sesión</button>
  `
})
export class ProfileComponent {
  fi = inject(FinditService);
  private router = inject(Router);

  get u(): User { return this.fi.user as User; }
  get mine(): Item[] { return this.fi.allItems().filter(i => i.autor === this.fi.user?.email); }

  logout(): void {
    this.fi.logout();
    this.router.navigate(['/comunidades']);
  }
}
