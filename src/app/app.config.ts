import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { APP_INITIALIZER, ApplicationConfig, isDevMode, provideZoneChangeDetection } from '@angular/core';
import { provideRouter, withHashLocation } from '@angular/router';
import { provideServiceWorker } from '@angular/service-worker';
import { routes } from './app.routes';
import { authInterceptor } from './core/interceptors/auth.interceptor';
import { FinditService } from './features/reports/findit.service';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    // Cliente HTTP + Interceptor JWT para conectar con API-FindIt
    provideHttpClient(withInterceptors([authInterceptor])),
    // Carga estado offline (IndexedDB + Cache Storage), comunidades y fotos antes de activar rutas
    {
      provide: APP_INITIALIZER,
      useFactory: (fi: FinditService) => () => fi.init(),
      deps: [FinditService],
      multi: true
    },
    // withHashLocation: las rutas usan # (funciona igual en GitHub Pages)
    provideRouter(routes, withHashLocation()),
    // Service Worker de Angular (solo en producción: ng build)
    provideServiceWorker('ngsw-worker.js', {
      enabled: !isDevMode(),
      registrationStrategy: 'registerWhenStable:30000'
    })
  ]
};
