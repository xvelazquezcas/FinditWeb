import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { FinditService } from './findit.service';

/** Solo deja pasar si hay sesión iniciada. */
export const authGuard: CanActivateFn = () => {
  const fi = inject(FinditService);
  const router = inject(Router);
  return fi.user ? true : router.createUrlTree(['/login']);
};

/** Si ya hay sesión, manda al inicio en lugar de mostrar login/registro. */
export const guestGuard: CanActivateFn = () => {
  const fi = inject(FinditService);
  const router = inject(Router);
  return fi.user ? router.createUrlTree(['/inicio']) : true;
};

/** Solo administradores. */
export const adminGuard: CanActivateFn = () => {
  const fi = inject(FinditService);
  const router = inject(Router);
  return fi.isAdmin ? true : router.createUrlTree(['/inicio']);
};
