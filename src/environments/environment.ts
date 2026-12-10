export const environment = {
  production: false,
  /** URL base de API-FindIt (ASP.NET Core). Ajustar al desplegar en producción. */
  apiUrl: 'http://localhost:5033/api',
  /** Si la API no responde (sin conexión o servidor apagado), permite operar en modo offline/demo. */
  allowOfflineFallback: true
};
