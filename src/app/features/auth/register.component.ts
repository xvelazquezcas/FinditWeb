import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';
import { BrandComponent } from '../../shared/components/brand.component';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [FormsModule, RouterLink, BrandComponent],
  template: `
    <app-brand [small]="true" titulo="Crear cuenta" />
    <h2 style="font-size:24px">Crear cuenta</h2>

    @if (auth.comunidades.length > 1) {
      <label>Comunidad</label>
      <select [ngModel]="auth.selectedComunidadId" (ngModelChange)="auth.selectComunidad(+$event)">
        @for (c of auth.comunidades; track c.id) {
          <option [value]="c.id">{{ c.nombre }}</option>
        }
      </select>
    } @else if (auth.selectedComunidad) {
      <p class="mut" style="margin:0 0 10px">
        Comunidad: <b>{{ auth.selectedComunidad.nombre }}</b> ({{ auth.selectedComunidad.dominioCorreo }})
      </p>
    }

    <label>Nombre</label>
    <input placeholder="Tu nombre completo" [(ngModel)]="f.nombre">
    <label>Correo electrónico</label>
    <input type="email" [placeholder]="placeholderCorreo" [(ngModel)]="f.email">
    <label>Contraseña</label>
    <input type="password" placeholder="Mínimo 8 caracteres" [(ngModel)]="f.pw">
    <label>Confirmar contraseña</label>
    <input type="password" placeholder="Repite la contraseña" [(ngModel)]="f.pw2" (keyup.enter)="registrar()">
    <button class="btn" [disabled]="registrando" (click)="registrar()">{{ registrando ? 'Registrando...' : 'Crear cuenta' }}</button>
    <p class="mut" style="text-align:center">¿Ya tienes cuenta? <a class="link-or" routerLink="/login">Iniciar sesión</a></p>
  `
})
export class RegisterComponent {
  auth = inject(AuthService);
  private notif = inject(NotificationService);
  private router = inject(Router);
  registrando = false;
  f = { nombre: '', email: '', pw: '', pw2: '' };

  get placeholderCorreo(): string {
    const dom = this.auth.selectedComunidad?.dominioCorreo?.replace(/^@/, '') || 'universidad.edu.mx';
    return `matricula@${dom}`;
  }

  async registrar(): Promise<void> {
    if (this.registrando) return;
    this.registrando = true;
    try {
      const err = await this.auth.register(this.f.nombre, this.f.email, this.f.pw, this.f.pw2);
      if (err) {
        this.notif.toast(err);
        return;
      }
      this.notif.toast('Cuenta creada. Revisa tu correo y escribe el código');
      await this.router.navigate(['/verificar']);
    } finally {
      this.registrando = false;
    }
  }
}
