import { Injectable, inject } from '@angular/core';
import { StorageService } from './storage.service';

export type Tema = 'auto' | 'claro' | 'oscuro';

/** Servicio global de apariencia (claro / oscuro / automático). */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private storage = inject(StorageService);
  tema: Tema = 'auto';

  constructor() {
    const saved = this.storage.getTheme();
    if (saved === 'claro' || saved === 'oscuro') this.tema = saved;
    this.aplicar();
  }

  get esOscuro(): boolean {
    return (
      this.tema === 'oscuro' ||
      (this.tema === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches)
    );
  }

  alternar(): void {
    this.tema = this.esOscuro ? 'claro' : 'oscuro';
    this.storage.setTheme(this.tema);
    this.aplicar();
  }

  private aplicar(): void {
    const raiz = document.documentElement;
    if (this.tema === 'auto') raiz.removeAttribute('data-theme');
    else raiz.setAttribute('data-theme', this.tema === 'oscuro' ? 'dark' : 'light');
  }
}
