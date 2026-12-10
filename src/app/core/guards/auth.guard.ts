import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

/** Solo deja pasar si hay sesión iniciada; si no, manda a la pantalla de comunidades. */
export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth.user ? true : router.createUrlTree(['/comunidades']);
};

/** Si ya hay sesión, manda al inicio en lugar de mostrar comunidades/login/registro. */
export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth.user ? router.createUrlTree(['/inicio']) : true;
};

/** La pantalla del código solo se abre justo después de crear una cuenta o intentar iniciar sin verificar. */
export const verifyGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (auth.user) return router.createUrlTree(['/inicio']);
  return auth.pendingEmail ? true : router.createUrlTree(['/registro']);
};

/** Solo administradores. */
export const adminGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth.isAdmin ? true : router.createUrlTree(['/inicio']);
};
