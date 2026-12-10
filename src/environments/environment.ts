export const environment = {
  production: true,
  /** URL base de API-FindIt hosteada en Render. */
  apiUrl: 'https://api-findit.onrender.com/api',
  /** Si no hay conexión a internet o el servidor no responde, opera con respaldo offline (IndexedDB + Cache Storage). */
  allowOfflineFallback: true
};
