# IMPLEMENTATION_PLAN.md — Plan de Implementación del Incremento

## 1. Pasos concretos de ejecución

### Fase 1 — Persistencia PWA Offline (Cache Storage + IndexedDB)
1. Crear `src/app/core/services/storage.service.ts` para encapsular **Cache Storage** (`findit-fotos-v1` y `findit-datos-v1`), **IndexedDB** (`findit-db`) y preferencias ligeras (sesión, JWT, tema).
2. Actualizar `Item` en `core/models/models.ts` agregando `fotoKey?: string` para almacenar solo la llave de caché en lugar de cadenas Base64.
3. Registrar `APP_INITIALIZER` en `src/app/app.config.ts` para hidratar estado y URLs de fotos antes de activar rutas y guards.

### Fase 2 — Reorganización en arquitectura por capas y adaptadores móviles
4. Crear `src/environments/environment.ts` con `apiUrl` y bandera `allowOfflineFallback`.
5. Implementar `core/interceptors/auth.interceptor.ts` y mover guards a `core/guards/auth.guard.ts`.
6. Crear los adaptadores móviles en `core/services/`:
   - `camera.service.ts` (validación JPG/PNG/WEBP ≤ 10 MB, compresión en `<canvas>`, escáner QR con `BarcodeDetector`).
   - `location.service.ts` (`navigator.geolocation`, distancia Haversine, geocodificación inversa con OpenStreetMap Nominatim, enlace a Google Maps).
   - `theme.service.ts` y `notification.service.ts`.
   - `auth.service.ts` conectado a `/api/Comunidades` y `/api/Auth/*`.
7. Mover los componentes puros a `shared/components/` (`brand`, `svg`, `item-card`, `map-view`) y desacoplar `ItemCardComponent` mediante `@Output() selectItem`.
8. Reorganizar las pantallas por dominio en `features/` (`auth/`, `reports/`, `alerts/`, `profile/`, `admin/`, `pwa/`) y actualizar `app.routes.ts` y `app.component.ts`.

### Fase 3 — Integración Backend (`API-FindIt`) y Base de Datos PostgreSQL
9. Crear en `API-FindIt` el módulo `Objetos` (`Objeto.cs`, DTOs, `IObjetoService`, `ObjetoService`, `ObjetosController` con `multipart/form-data`).
10. Crear el módulo `Notificaciones` (`Notificacion.cs`, DTO, `INotificacionService`, `NotificacionService`, `NotificacionesController`) y disparadores automáticos en `ObjetoService`.
11. Agregar `ComunidadSeeder` (comunidad UTS + alumno verificado), configurar CORS dinámico para `localhost` en `Program.cs` y agregar modo desarrollo para verificación sin claves Resend.
12. Generar y aplicar las migraciones EF Core (`AgregarObjetos`, `AgregarNotificaciones`) sobre PostgreSQL en Render (`finditbd`).

### Fase 4 — Mapa interactivo, recuperación y notificaciones en Angular
13. Instalar `leaflet` y `@types/leaflet`, configurar `leaflet.css` en `angular.json` y construir `shared/components/map-view.component.ts`.
14. Integrar `<app-map-view>` y dirección legible en `new-report.component.ts` y `detail.component.ts`.
15. Completar el flujo de solicitudes y confirmación de entrega en `detail.component.ts` y conectar `NotificationService` con `/api/Notificaciones` y sondeo cada 15 s.

### Fase 5 — Verificación, documentación y control de versiones
16. Verificar que no existan llamadas directas a `localStorage` o APIs de hardware en `features/` y `shared/`.
17. Ejecutar compilaciones de producción (`npm run build` y `dotnet build`) y validar en navegador (`/#/login`, `/#/reportar`, `/#/alertas`, `/#/objeto/:id`, modo *Offline*).
18. Documentar entorno y ejecución en `README.md`, `PROJECT_CONTEXT.md`, `CURRENT_TASK.md` e `IMPLEMENTATION_PLAN.md`, y subir cambios con commits descriptivos y ramas separadas en GitHub.

---

## 2. Matriz de riesgos y mitigación

| Riesgo | Impacto | Mitigación aplicada |
| --- | --- | --- |
| Cuota de 5 MB en `localStorage` al subir fotos | Pérdida de reportes e imágenes | Migración completa a Cache Storage + IndexedDB y compresión en `<canvas>` |
| Bloqueo CORS cuando Angular abre en puerto distinto a `4200` | Caída a modo offline inesperado | Política CORS en `Program.cs` habilitada para cualquier puerto en `localhost` / `127.0.0.1` |
| Conflictos en `main` del backend por trabajo paralelo | Sobrescritura de trabajo del equipo | Uso de rama dedicada `feat/objetos-notificaciones` en `API-FindIt` |
| Falta de credenciales Cloudinary / Resend en local | Error HTTP 500 al subir foto o registrar | Respaldo automático en `wwwroot/uploads/objetos` y código de verificación en modo desarrollo |

---

## 3. Estado de verificación del incremento
- [x] `StorageService` (Cache Storage + IndexedDB) operativo con múltiples reportes offline.
- [x] Arquitectura en capas (`core/`, `features/`, `shared/`) sin accesos directos a `localStorage`/hardware en vistas.
- [x] Conexión real con `API-FindIt` + JWT + PostgreSQL en Render (`Comunidades`, `Auth`, `Objetos`, `Notificaciones`).
- [x] Mapa interactivo **Leaflet + OpenStreetMap + Nominatim** en reporte y detalle.
- [x] Flujo completo de solicitudes de recuperación y notificaciones entre usuarios verificado sin errores en consola.
- [x] `npm run build` y migraciones de base de datos ejecutados con éxito.
