import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { FinditService } from './findit.service';
import { BrandComponent } from './brand.component';

/** Paso final del registro: código de 6 números. */
@Component({
  selector: 'app-verify',
  standalone: true,
  imports: [FormsModule, RouterLink, BrandComponent],
  template: `
    <app-brand [small]="true" titulo="Verifica tu cuenta" />

    <p class="mut" style="text-align:center">Escribe el código de 6 números que enviamos a <b>{{ fi.pendingEmail }}</b>.</p>

    <div class="card">
      <div class="mut">Modo demostración: como no hay servidor de correo, tu código es <b>{{ fi.pendingCode }}</b> (vence en 10 minutos).</div>
    </div>

    <label>Código de verificación</label>
    <input class="code-input" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="······"
           [ngModel]="codigo" (ngModelChange)="soloNumeros($event)" (keyup.enter)="entregar()">
    <button class="btn" (click)="entregar()">Entregar</button>

    <p class="mut" style="text-align:center;margin:12px 0 0">
      ¿No llegó? <a class="link-or" href="javascript:void(0)" (click)="reenviar()">Enviar otro código</a>
    </p>
    <p class="mut" style="text-align:center;margin:6px 0 0"><a class="link-or" routerLink="/registro">Cambiar datos</a></p>
  `
})
export class VerifyComponent {
  fi = inject(FinditService);
  private router = inject(Router);
  codigo = '';

  soloNumeros(v: string): void {
    this.codigo = (v || '').replace(/\D/g, '').slice(0, 6);
  }

  entregar(): void {
    const err = this.fi.verifyAccount(this.codigo);
    if (err) { this.fi.toast(err); return; }
    this.fi.toast('Cuenta verificada. Ya puedes entrar a tu comunidad');
    this.router.navigate(['/comunidades']);
  }

  reenviar(): void {
    if (!this.fi.pendingEmail) return;
    this.fi.startVerification(this.fi.pendingEmail);
    this.codigo = '';
    this.fi.toast('Te enviamos un código nuevo');
  }
}
