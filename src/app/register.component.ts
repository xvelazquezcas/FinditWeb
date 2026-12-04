import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { FinditService } from './findit.service';
import { BrandComponent } from './brand.component';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [FormsModule, RouterLink, BrandComponent],
  template: `
    <app-brand [small]="true" titulo="Crear cuenta" />
      <h2 style="font-size:24px">Crear cuenta</h2>
      
    <label>Nombre</label>
    <input placeholder="Tu nombre completo" [(ngModel)]="f.nombre">
    <label>Correo electrónico</label>
    <input type="email" placeholder="matricula@universidad.edu.mx" [(ngModel)]="f.email">
    <label>Matrícula (opcional)</label>
    <input placeholder="Ej. 2024001234" [(ngModel)]="f.mat">
    <label>Contraseña</label>
    <input type="password" placeholder="Mínimo 8 caracteres" [(ngModel)]="f.pw">
    <label>Confirmar contraseña</label>
    <input type="password" placeholder="Repite la contraseña" [(ngModel)]="f.pw2" (keyup.enter)="registrar()">
    <button class="btn" (click)="registrar()">Crear cuenta</button>
    <p class="mut" style="text-align:center">¿Ya tienes cuenta? <a class="link-or" routerLink="/login">Iniciar sesión</a></p>
  `
})
export class RegisterComponent {
  fi = inject(FinditService);
  private router = inject(Router);
  f = { nombre: '', email: '', mat: '', pw: '', pw2: '' };

  async registrar(): Promise<void> {
    const err = await this.fi.register(this.f.nombre, this.f.email, this.f.pw, this.f.pw2, this.f.mat);
    if (err) { this.fi.toast(err); return; }
    this.fi.toast('Cuenta creada. ¡Bienvenido!');
    this.router.navigate(['/inicio']);
  }
}
