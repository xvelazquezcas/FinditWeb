import { Component, Input, OnChanges } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';

/** Componente visual puro: dibuja un ícono SVG a partir de su contenido interno. */
@Component({
  selector: 'app-svg',
  standalone: true,
  template: `<span class="svg-wrap" [innerHTML]="html"></span>`,
  styles: [`:host, .svg-wrap { display: contents; }`]
})
export class SvgComponent implements OnChanges {
  @Input() markup = '';
  @Input() size = 24;
  @Input() sw = 1.8;
  html: SafeHtml = '';

  constructor(private san: DomSanitizer) {}

  ngOnChanges(): void {
    this.html = this.san.bypassSecurityTrustHtml(
      `<svg viewBox="0 0 24 24" width="${this.size}" height="${this.size}" fill="none" stroke="currentColor" ` +
      `stroke-width="${this.sw}" stroke-linecap="round" stroke-linejoin="round">${this.markup}</svg>`
    );
  }
}
