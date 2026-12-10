# PROJECT_CONTEXT.md — Findit (PWA Universitaria)

## 1. Visión y propósito del proyecto
**Findit** es una Aplicación Web Progresiva (**PWA**) orientada a dispositivos móviles que centraliza el reporte, búsqueda, geolocalización y recuperación de objetos perdidos y encontrados dentro de comunidades universitarias (iniciando con la **Comunidad UTS** — Universidad Tecnológica de Salamanca).

- **PWA desplegada (HTTPS):** https://finditweb.onrender.com
- **API desplegada (Swagger):** https://api-findit.onrender.com/swagger/index.html
- **Repositorio Frontend (PWA Angular):** https://github.com/xvelazquezcas/FinditWeb
- **Repositorio Backend (API .NET 8):** https://github.com/AleDulce13/API-FindIt (ramas `main` y `feat/objetos-notificaciones`)

---

## 2. Stack tecnológico y arquitectura
- **Frontend:** Angular `18.2` (componentes *standalone*), TypeScript `5.5`, `@angular/service-worker`, Leaflet `1.9.4` + OpenStreetMap + Nominatim.
- **Backend:** ASP.NET Core (`.NET 8`), Entity Framework Core `8.0`, ASP.NET Core Identity + JWT Bearer, PostgreSQL en **Render** (`finditbd`), Cloudinary (con respaldo local `wwwroot`) y Resend.

### Arquitectura en capas del Frontend (`src/app/`)
```text
src/app/
├── core/        # Servicios globales, adaptadores móviles, modelos, guards e interceptor JWT
├── features/    # Módulos por dominio: auth/, reports/, alerts/, profile/, admin/, pwa/
└── shared/      # Componentes visuales puros (item-card, map-view, brand, svg)
```

---

## 3. Reglas de arquitectura y restricciones

### Reglas obligatorias de código
1. **Desacoplamiento de navegador y hardware:** ningún componente de `features/` o `shared/` puede llamar directamente a `localStorage`, `FileReader`, `BarcodeDetector` ni `navigator.geolocation`. Toda operación pasa por `StorageService`, `CameraService`, `LocationService`, `ThemeService` o `NotificationService`.
2. **Almacenamiento offline sin límite de 5 MB:** las fotografías nunca se guardan en Base64 dentro de `localStorage`. Las imágenes binarias (`Blob`) se almacenan en **Cache Storage** (`findit-fotos-v1`) y los reportes/cola offline/notificaciones en **IndexedDB** (`findit-db`) con espejo en `findit-datos-v1`.
3. **Componentes `shared/` puros:** no contienen lógica de negocio ni llaman directamente al `Router` o servicios HTTP; reciben datos por `@Input()` y notifican eventos por `@Output()`.
4. **Autenticación HTTP centralizada:** el token JWT se adjunta automáticamente mediante `authInterceptor` (`Authorization: Bearer <token>`).
5. **Inicialización segura:** `APP_INITIALIZER` hidrata el estado offline y las fotos cacheadas antes de ejecutar guards y renderizar rutas.

### Restricciones técnicas y de seguridad
- **Validación de archivos:** solo imágenes `JPG`, `PNG` o `WEBP` de máximo `10 MB`, optimizadas en `<canvas>` (máx. `1280 px`).
- **Validación institucional:** los alumnos solo pueden registrarse con el dominio de correo de su comunidad activa (ej. `@correcaminos.uts.edu.mx`) y deben verificar su cuenta con un código de 6 dígitos.
- **Privacidad de secretos:** ninguna contraseña, llave JWT ni cadena de conexión se sube a Git (se gestionan con `dotnet user-secrets`).
- **Compatibilidad offline:** la PWA debe abrir, listar reportes previos y permitir crear múltiples reportes con fotografía sin conexión a internet.

---

## 4. Registro de decisiones técnicas

### Decisiones aprobadas
| ID | Decisión | Justificación | Estado |
| --- | --- | --- | --- |
| **DEC-01** | Usar **Cache Storage + IndexedDB** en lugar de `localStorage` para reportes e imágenes | Evita el error `QuotaExceededError` (~5 MB) y permite almacenar múltiples reportes con fotos offline | Aprobada |
| **DEC-02** | Organizar `src/app/` en capas `core/`, `features/` y `shared/` | Separa lógica de negocio, adaptadores de hardware y UI pura para escalabilidad y claridad con agentes de IA | Aprobada |
| **DEC-03** | Usar **Leaflet + OpenStreetMap + Nominatim** para mapas y geocodificación inversa | Solución gratuita, sin tarjeta ni API key, compatible con PWA móvil y direcciones legibles | Aprobada |
| **DEC-04** | Autenticación con **JWT Bearer + `authInterceptor`** y respaldo offline | Conecta de forma segura con `API-FindIt` y mantiene disponibilidad local sin señal | Aprobada |
| **DEC-05** | Usar **PostgreSQL en Render** con `SSL Mode=Require` y migraciones EF Core | Base de datos compartida en la nube accesible por todo el equipo | Aprobada |
| **DEC-06** | Crear tabla y endpoints propios para **`Objetos`** y **`Notificaciones`** en rama `feat/objetos-notificaciones` | Permite probar el flujo completo sin sobrescribir cambios paralelos de otros integrantes en `main` | Aprobada |

### Decisiones pendientes
| ID | Tema pendiente | Opciones evaluadas | Responsable / Criterio |
| --- | --- | --- | --- |
| **PEN-01** | Unificar `ObjetosController` (rama `feat/objetos-notificaciones`) con `ReportesController` (rama `main` de backend) | Fusionar contratos vía Pull Request y actualizar endpoints en `FinditService` | Equipo Frontend + Backend antes del cierre de despliegue |
| **PEN-02** | Notificaciones push en segundo plano real (app cerrada) | Conectar **Firebase Cloud Messaging (FCM)** desde `API-FindIt` con el Service Worker de Angular | Evaluar si se integra en el siguiente incremento |
| **PEN-03** | Administración remota de usuarios y categorías en `/admin` | Crear `UsuariosController` y `CategoriasController` en `API-FindIt` (hoy persisten localmente) | Siguiente incremento de moderación |
| **PEN-04** | Despliegue público en HTTPS (Frontend + API) | Angular en GitHub Pages/Vercel y API en Render con dominio HTTPS para pruebas móviles reales | Requerido para demo final en celulares |
