# CURRENT_TASK.md — Especificación del Incremento Actual

## 1. Objetivo del incremento
Consolidar **Findit** como una PWA móvil completamente funcional con arquitectura en capas (`core/`, `features/`, `shared/`), persistencia offline real para múltiples reportes con imágenes, ubicación interactiva en mapa, notificaciones entre usuarios y conexión estable con `API-FindIt` + PostgreSQL en Render.

---

## 2. Alcance del incremento

### Qué SÍ se implementa en este incremento (Dentro del alcance)
1. **Almacenamiento PWA sin conexión (`StorageService`):**
   - Guardar fotografías de reportes como `Blob` en **Cache Storage (`findit-fotos-v1`)**.
   - Guardar múltiples reportes publicados y cola offline (`queue`) en **IndexedDB (`findit-db`)** con espejo en `findit-datos-v1`.
   - Sincronizar automáticamente reportes y fotos pendientes al recuperar conexión.
2. **Refactorización a arquitectura en capas:**
   - Separar `core/` (adaptadores `StorageService`, `CameraService`, `LocationService`, `NotificationService`, `ThemeService`, `AuthService`, `authInterceptor`, `authGuard`), `features/` y `shared/`.
3. **Conexión con `API-FindIt` (HTTP + JWT):**
   - Autenticación real (`login`, `registro-alumno`, `verificar-correo`), comunidades (`GET /api/Comunidades`), reportes de objetos (`GET/POST/PATCH/DELETE /api/Objetos` con subida `multipart/form-data`) y reportes de usuarios inapropiados (`POST /api/ReportesUsuarios`).
4. **Ubicación con mapa interactivo y dirección legible:**
   - Integración de **Leaflet + OpenStreetMap + Nominatim** en `NewReportComponent` (GPS + pin arrastrable) y `DetailComponent` (mapa + dirección legible + enlace a Google Maps).
5. **Notificaciones y flujo completo de recuperación:**
   - Tabla `"Notificaciones"` y `NotificacionesController` en `API-FindIt`.
   - Alertas automáticas por coincidencias (`Perdí ↔ Encontré`), solicitud de recuperación / *"Yo lo encontré"*, contacto seguro, confirmación de entrega y aprobación de moderación.
   - Sondeo automático cada 15 s y notificaciones nativas del navegador (`Notification` API / Service Worker).

### Qué queda FUERA de este incremento (Fuera del alcance)
- Chat en tiempo real bidireccional (WebSockets / SignalR) entre estudiantes.
- Envío de notificaciones Web Push cuando el navegador está completamente cerrado mediante FCM (evaluado en `PEN-02`).
- Gestión remota en PostgreSQL de las pestañas **Usuarios** y **Categorías** del panel de administración (evaluado en `PEN-03`).
- Despliegue en producción con dominio HTTPS personalizado y certificado SSL para el frontend (evaluado en `PEN-04`).
- Integración de pasarelas externas o inicio de sesión con Google/Microsoft OAuth.

---

## 3. Criterios de aceptación verificables

| ID | Módulo | Criterio verificable | Cómo se comprueba |
| --- | --- | --- | --- |
| **CA-01** | Caché y Offline | Se pueden guardar **3 o más reportes con fotografías** sin conexión, recargar la app (`F5`) y todos siguen visibles con sus imágenes y etiqueta `PENDIENTE`. | DevTools → Network → *Offline* → crear 3 reportes con foto → `F5` → revisar *Application → Cache Storage (`findit-fotos-v1`) e IndexedDB (`findit-db`)*. |
| **CA-02** | Sincronización | Al restablecer la conexión con sesión activa (JWT), los reportes en cola offline se envían a `POST /api/Objetos` y pasan a publicados sin perder su foto. | Desactivar *Offline* → confirmar toast de sincronización y registro en tabla `"Objetos"` de PostgreSQL. |
| **CA-03** | Arquitectura | Ningún archivo en `src/app/features/` ni `src/app/shared/` invoca directamente `localStorage`, `FileReader`, `BarcodeDetector` ni `navigator.geolocation`. | Búsqueda de patrones (`Select-String`) devuelve 0 usos directos en código ejecutable. |
| **CA-04** | Autenticación API | Un alumno puede registrarse con correo `@correcaminos.uts.edu.mx`, verificar su código de 6 dígitos e iniciar sesión recibiendo un JWT válido que el `authInterceptor` adjunta a cada petición. | Registro → verificación → login → DevTools → Network confirma cabecera `Authorization: Bearer ...` y HTTP `200`. |
| **CA-05** | Mapa y GPS | Al crear un reporte, pulsar **Usar mi GPS** o mover el pin en Leaflet actualiza la dirección legible (sin mostrar solo latitud/longitud) y el detalle muestra el mapa con enlace a Google Maps. | Crear reporte con GPS/pin → abrir `/objeto/:id` → verificar mapa Leaflet y dirección legible. |
| **CA-06** | Notificaciones y Recuperación | Cuando el Usuario B pulsa *Solicitar recuperación* o *Yo lo encontré*, el Usuario A recibe la notificación en `/alertas`, ve el correo del solicitante en el detalle y puede pulsar **Confirmar entrega** notificando de vuelta al Usuario B. | Probar con dos cuentas reales → verificar filas en `"Notificaciones"` y cambio de estado a `RECUPERADO`. |
| **CA-07** | Compilación PWA | `npm run build` genera el bundle de producción con `ngsw-worker.js` y **0 errores** de TypeScript/Angular; `dotnet build` compila con **0 errores**. | Ejecutar `npm run build` y `dotnet build` en terminal. |
