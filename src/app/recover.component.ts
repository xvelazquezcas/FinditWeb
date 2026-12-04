import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { FinditService } from './findit.service';
import { BrandComponent } from './brand.component';

@Component({
  selector: 'app-recover',
  standalone: true,
  imports: [FormsModule, RouterLink, BrandComponent],
  template: `
    <app-brand [small]="true" titulo="Recuperar contraseña" />
      <h2 style="font-size:24px">Recuperar contraseña</h2>


    @if (paso === 1) {
      <p class="mut">Escribe el correo de tu cuenta y te enviaremos un código de verificación.</p>
      <label>Correo electrónico</label>
      <input type="email" placeholder="matricula@universidad.edu.mx" [(ngModel)]="email" (keyup.enter)="enviar()">
      <button class="btn" (click)="enviar()">Enviar código</button>
    } @else {
      <div class="card">
        <b>Código enviado a {{ email }}</b>
        <div class="mut">Modo demostración: como no hay servidor de correo, tu código es <b>{{ codigoDemo }}</b> (vence en 10 minutos).</div>
      </div>
      <label>Código de verificación</label>
      <input inputmode="numeric" placeholder="6 dígitos" [(ngModel)]="codigo">
      <label>Nueva contraseña</label>
      <input type="password" placeholder="Mínimo 8 caracteres" [(ngModel)]="pw">
      <label>Confirmar nueva contraseña</label>
      <input type="password" placeholder="Repite la contraseña" [(ngModel)]="pw2" (keyup.enter)="cambiar()">
      <button class="btn" (click)="cambiar()">Cambiar contraseña</button>
    }
    <p class="mut" style="text-align:center"><a class="link-or" routerLink="/login">Volver a iniciar sesión</a></p>
  `
})
export class RecoverComponent {
  fi = inject(FinditService);
  private router = inject(Router);
  paso = 1;
  email = '';
  codigo = '';
  codigoDemo = '';
  pw = '';
  pw2 = '';

  enviar(): void {
    if (!this.email.includes('@')) { this.fi.toast('Escribe un correo válido'); return; }
    const code = this.fi.startRecovery(this.email);
    if (!code) { this.fi.toast('No existe una cuenta con ese correo'); return; }
    this.codigoDemo = code;
    this.paso = 2;
  }

  async cambiar(): Promise<void> {
    const err = await this.fi.finishRecovery(this.codigo, this.pw, this.pw2);
    if (err) { this.fi.toast(err); return; }
    this.fi.toast('Contraseña actualizada. Ya puedes iniciar sesión');
    this.router.navigate(['/login']);
  }
}
