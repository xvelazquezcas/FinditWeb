import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { FinditService } from './findit.service';
import { QR } from './models';
import { BrandComponent } from './brand.component';
import { SvgComponent } from './svg.component';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule, RouterLink, BrandComponent, SvgComponent],
  template: `
    <app-brand tagline="Encuentra lo que perdiste en tu universidad" />

    <label>Correo institucional</label>
    <input class="has-ic ic-mail" type="email" placeholder="ana@universidad.edu.mx" [(ngModel)]="email">
    <label>Contraseña</label>
    <input class="has-ic ic-lock" type="password" placeholder="••••••••" [(ngModel)]="pw" (keyup.enter)="login()">
    <button class="btn" (click)="login()">Iniciar sesión</button>

    <div class="or">o</div>
    <button class="btn sec btn-ic" (click)="qr.click()"><app-svg [markup]="iconQr" [size]="19" /> Escanear QR del campus</button>
    <input #qr type="file" accept="image/*" capture="environment" hidden (change)="escanear($event)">
    @if (fi.campusOk) { <p class="ok" style="text-align:center;margin:10px 0 0">✔ Campus verificado</p> }

    <p style="text-align:center;margin:16px 0 0">
      <a class="link-or" routerLink="/recuperar">¿Olvidaste tu contraseña?</a>
    </p>
    <p class="mut" style="text-align:center;margin:8px 0 0">¿No tienes cuenta? <a class="link-or" routerLink="/registro">Crear cuenta</a></p>
    <p class="mut" style="text-align:center;margin:8px 0 0"><a class="link-or" routerLink="/comunidades">← Volver a comunidades</a></p>
  `
})
export class LoginComponent {
  fi = inject(FinditService);
  private router = inject(Router);
  iconQr = QR;
  email = '';
  pw = '';

  async login(): Promise<void> {
    const err = await this.fi.login(this.email, this.pw);
    if (err === 'NO_VERIFICADA') {
      this.fi.toast('Tu cuenta aún no está verificada. Escribe el código');
      this.router.navigate(['/verificar']);
      return;
    }
    if (err) { this.fi.toast(err); return; }
    this.fi.toast('Sesión iniciada');
    this.router.navigate(['/inicio']);
  }

  /** Lee el QR de la foto. El QR del campus debe contener la palabra FINDIT (por ejemplo: FINDIT-UTS). */
  async escanear(ev: Event): Promise<void> {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    const BD = (window as any).BarcodeDetector;
    if (!BD) {
      if (confirm('Tu navegador no puede leer códigos QR. ¿Simular la verificación del campus? (modo demostración)')) {
        this.fi.campusOk = true;
        this.fi.toast('Campus verificado (demostración)');
      }
      return;
    }
    try {
      const imagen = await createImageBitmap(file);
      const codigos = await new BD({ formats: ['qr_code'] }).detect(imagen);
      if (!codigos.length) this.fi.toast('No se encontró ningún código QR');
      else if (/findit/i.test(codigos[0].rawValue)) {
        this.fi.campusOk = true;
        this.fi.toast('Campus verificado');
      } else this.fi.toast('Este QR no es del campus');
    } catch {
      this.fi.toast('No se pudo leer la imagen');
    }
  }
}
