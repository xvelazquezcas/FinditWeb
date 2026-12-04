import { Component, Input } from '@angular/core';
import { LOGO } from './models';
import { SvgComponent } from './svg.component';

/** Logo + nombre + (título o frase) de las pantallas sin sesión. */
@Component({
  selector: 'app-brand',
  standalone: true,
  imports: [SvgComponent],
  template: `
    <div [class]="small ? 'brand sm' : 'brand'">
      <div class="logo-sq"><app-svg [markup]="logo" [size]="small ? 28 : 36" [sw]="1.9" /></div>
      <div class="brand-name">Findit</div>
      @if (titulo) { <h2 class="brand-title">{{ titulo }}</h2> }
      @if (tagline) { <p class="mut">{{ tagline }}</p> }
    </div>
  `
})
export class BrandComponent {
  @Input() titulo = '';
  @Input() tagline = '';
  @Input() small = false;
  logo = LOGO;
}
