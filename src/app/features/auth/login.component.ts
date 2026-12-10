import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { QR } from '../../core/models/models';
import { AuthService } from '../../core/services/auth.service';
import { CameraService } from '../../core/services/camera.service';
import { NotificationService } from '../../core/services/notification.service';
import { BrandComponent } from '../../shared/components/brand.component';
import { SvgComponent } from '../../shared/components/svg.component';
import { FinditService } from '../reports/findit.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule, RouterLink, BrandComponent, SvgComponent],
  template: `
    <app-brand tagline="Encuentra lo que perdiste en tu universidad" />

    @if (auth.selectedComunidad; as com) {
      <p class="mut" style="text-align:center;margin:0 0 12px">Comunidad: <b>{{ com.nombre }}</b></p>
    }

    <label>Correo institucional</label>
    <input class="has-ic ic-mail" type="email" [placeholder]="placeholderCorreo" [(ngModel)]="email">
    <label>Contraseña</label>
    <input class="has-ic ic-lock" type="password" placeholder="••••••••" [(ngModel)]="pw" (keyup.enter)="login()">
    <button class="btn" [disabled]="entrando" (click)="login()">{{ entrando ? 'Entrando...' : 'Iniciar sesión' }}</button>

    <div class="or">o</div>
    <button class="btn sec btn-ic" (click)="qr.click()"><app-svg [markup]="iconQr" [size]="19" /> Escanear QR del campus</button>
    <input #qr type="file" accept="image/*" capture="environment" hidden (change)="escanear($event)">
    @if (auth.campusOk) { <p class="ok" style="text-align:center;margin:10px 0 0">✔ Campus verificado</p> }

    <p style="text-align:center;margin:16px 0 0">
      <a class="link-or" routerLink="/recuperar">¿Olvidaste tu contraseña?</a>
    </p>
    <p class="mut" style="text-align:center;margin:8px 0 0">¿No tienes cuenta? <a class="link-or" routerLink="/registro">Crear cuenta</a></p>
    <p class="mut" style="text-align:center;margin:8px 0 0"><a class="link-or" routerLink="/comunidades">← Volver a comunidades</a></p>
  `
})
export class LoginComponent {
  auth = inject(AuthService);
  private fi = inject(FinditService);
  private camera = inject(CameraService);
  private notif = inject(NotificationService);
  private router = inject(Router);

  iconQr = QR;
  email = '';
  pw = '';
  entrando = false;

  get placeholderCorreo(): string {
    const dom = this.auth.selectedComunidad?.dominioCorreo?.replace(/^@/, '') || 'universidad.edu.mx';
    return `matricula@${dom}`;
  }

  async login(): Promise<void> {
    if (this.entrando) return;
    this.entrando = true;
    try {
      const err = await this.auth.login(this.email, this.pw);
      if (err === 'NO_VERIFICADA') {
        this.notif.toast('Tu cuenta aún no está verificada. Escribe el código');
        await this.router.navigate(['/verificar']);
        return;
      }
      if (err) {
        this.notif.toast(err);
        return;
      }
      await this.fi.loadObjetosFromApi();
      await this.fi.sincronizarPendientes();
      await this.notif.loadFromApi();
      this.notif.startPolling();
      this.notif.toast('Sesión iniciada');
      await this.router.navigate(['/inicio']);
    } finally {
      this.entrando = false;
    }
  }

  async escanear(ev: Event): Promise<void> {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    const result = await this.camera.scanCampusQr(file);
    if (!result.supported) {
      if (confirm('Tu navegador no puede leer códigos QR. ¿Simular la verificación del campus? (modo demostración)')) {
        this.auth.campusOk = true;
        this.notif.toast('Campus verificado (demostración)');
      }
      return;
    }
    if (result.ok) {
      this.auth.campusOk = true;
    }
    this.notif.toast(result.message);
  }
}
