import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { FinditService } from './findit.service';

/** Solo deja pasar si hay sesión iniciada; si no, manda a la pantalla de comunidades. */
export const authGuard: CanActivateFn = () => {
  const fi = inject(FinditService);
  const router = inject(Router);
  return fi.user ? true : router.createUrlTree(['/comunidades']);
};

/** Si ya hay sesión, manda al inicio en lugar de mostrar comunidades/login/registro. */
export const guestGuard: CanActivateFn = () => {
  const fi = inject(FinditService);
  const router = inject(Router);
  return fi.user ? router.createUrlTree(['/inicio']) : true;
};

/** La pantalla del código solo se abre justo después de crear una cuenta. */
export const verifyGuard: CanActivateFn = () => {
  const fi = inject(FinditService);
  const router = inject(Router);
  if (fi.user) return router.createUrlTree(['/inicio']);
  return fi.pendingEmail ? true : router.createUrlTree(['/registro']);
};

/** Solo administradores. */
export const adminGuard: CanActivateFn = () => {
  const fi = inject(FinditService);
  const router = inject(Router);
  return fi.isAdmin ? true : router.createUrlTree(['/inicio']);
};
