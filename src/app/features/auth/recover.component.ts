import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';
import { BrandComponent } from '../../shared/components/brand.component';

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
        <div class="mut">Modo demostración: tu código es <b>{{ codigoDemo }}</b> (vence en 10 minutos).</div>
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
  private auth = inject(AuthService);
  private notif = inject(NotificationService);
  private router = inject(Router);
  paso = 1;
  email = '';
  codigo = '';
  codigoDemo = '';
  pw = '';
  pw2 = '';

  enviar(): void {
    if (!this.email.includes('@')) { this.notif.toast('Escribe un correo válido'); return; }
    const code = this.auth.startRecovery(this.email);
    if (!code) { this.notif.toast('No existe una cuenta con ese correo'); return; }
    this.codigoDemo = code;
    this.paso = 2;
  }

  async cambiar(): Promise<void> {
    const err = await this.auth.finishRecovery(this.codigo, this.pw, this.pw2);
    if (err) { this.notif.toast(err); return; }
    this.notif.toast('Contraseña actualizada. Ya puedes iniciar sesión');
    await this.router.navigate(['/login']);
  }
}
