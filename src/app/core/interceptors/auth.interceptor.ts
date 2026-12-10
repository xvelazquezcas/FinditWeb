import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { StorageService } from '../services/storage.service';

/**
 * Interceptor HTTP global:
 * - Adjunta automáticamente el token JWT (`Authorization: Bearer <token>`) a las peticiones hacia API-FindIt.
 * - Si el token expira o es inválido (401 en rutas protegidas), limpia el token guardado.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const storage = inject(StorageService);
  const router = inject(Router);
  const token = storage.getToken();

  const authReq = token
    ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
    : req;

  return next(authReq).pipe(
    catchError((err: unknown) => {
      const msg = String(err instanceof HttpErrorResponse ? (err.error?.mensaje || '') : '').toLowerCase();
      const esFaltaComunidad = msg.includes('comunidad');
      if (
        err instanceof HttpErrorResponse &&
        err.status === 401 &&
        !req.url.includes('/Auth/login') &&
        !esFaltaComunidad
      ) {
        storage.clearAuthToken();
        if (router.url !== '/login' && router.url !== '/comunidades') {
          void router.navigate(['/login']);
        }
      }
      return throwError(() => err);
    })
  );
};
