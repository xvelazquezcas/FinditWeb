import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';

@Component({
  selector: 'app-edit-profile',
  standalone: true,
  imports: [FormsModule],
  template: `
    <h2>Editar perfil</h2>
    <label>Nombre</label>
    <input [(ngModel)]="f.nombre">
    <label>Correo electrónico</label>
    <input [value]="auth.user?.email" disabled>
    <label>Matrícula</label>
    <input placeholder="Ej. 2024001234" [(ngModel)]="f.mat">
    <h2 style="font-size:15px;margin-top:16px">Cambiar contraseña (opcional)</h2>
    <label>Nueva contraseña</label>
    <input type="password" placeholder="Déjala vacía para no cambiarla" [(ngModel)]="f.pw">
    <label>Confirmar nueva contraseña</label>
    <input type="password" [(ngModel)]="f.pw2">
    <button class="btn" style="margin-top:12px" (click)="guardar()">Guardar cambios</button>
    <button class="btn sec" style="margin-top:8px" (click)="cancelar()">Cancelar</button>
  `
})
export class EditProfileComponent {
  auth = inject(AuthService);
  private notif = inject(NotificationService);
  private router = inject(Router);
  f = { nombre: this.auth.user?.nombre || '', mat: this.auth.user?.mat || '', pw: '', pw2: '' };

  async guardar(): Promise<void> {
    const err = await this.auth.updateProfile(this.f.nombre, this.f.mat, this.f.pw, this.f.pw2);
    if (err) { this.notif.toast(err); return; }
    this.notif.toast('Perfil actualizado');
    await this.router.navigate(['/perfil']);
  }

  cancelar(): void {
    void this.router.navigate(['/perfil']);
  }
}
