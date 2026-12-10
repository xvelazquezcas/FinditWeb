import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';
import { BrandComponent } from '../../shared/components/brand.component';

/** Paso final del registro: confirmación con código de 6 dígitos (API-FindIt o modo offline). */
@Component({
  selector: 'app-verify',
  standalone: true,
  imports: [FormsModule, RouterLink, BrandComponent],
  template: `
    <app-brand [small]="true" titulo="Verifica tu cuenta" />

    <p class="mut" style="text-align:center">
      Escribe el código de 6 números que enviamos a <b>{{ auth.pendingEmail }}</b>.
    </p>

    @if (auth.pendingDemoCode) {
      <div class="card">
        <b>Código de verificación (modo desarrollo)</b>
        <div class="mut">Tu código es <b>{{ auth.pendingDemoCode }}</b> (vence en 10 minutos).</div>
      </div>
    }

    <label>Código de verificación</label>
    <input class="code-input" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="······"
           [ngModel]="codigo" (ngModelChange)="soloNumeros($event)" (keyup.enter)="entregar()">
    <button class="btn" [disabled]="verificando" (click)="entregar()">
      {{ verificando ? 'Verificando...' : 'Entregar' }}
    </button>

    @if (!auth.pendingViaApi) {
      <p class="mut" style="text-align:center;margin:12px 0 0">
        ¿No llegó? <a class="link-or" href="javascript:void(0)" (click)="reenviar()">Enviar otro código</a>
      </p>
    }
    <p class="mut" style="text-align:center;margin:6px 0 0"><a class="link-or" routerLink="/registro">Cambiar datos</a></p>
  `
})
export class VerifyComponent {
  auth = inject(AuthService);
  private notif = inject(NotificationService);
  private router = inject(Router);
  codigo = '';
  verificando = false;

  soloNumeros(v: string): void {
    this.codigo = (v || '').replace(/\D/g, '').slice(0, 6);
  }

  async entregar(): Promise<void> {
    if (this.verificando) return;
    this.verificando = true;
    try {
      const err = await this.auth.verifyAccount(this.codigo);
      if (err) {
        this.notif.toast(err);
        return;
      }
      this.notif.toast('Cuenta verificada. Ya puedes iniciar sesión');
      await this.router.navigate(['/login']);
    } finally {
      this.verificando = false;
    }
  }

  reenviar(): void {
    if (!this.auth.pendingEmail) return;
    this.auth.startLocalVerification(this.auth.pendingEmail);
    this.codigo = '';
    this.notif.toast('Te generamos un código nuevo');
  }
}
