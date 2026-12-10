# Findit — PWA de Objetos Perdidos y Encontrados Universitarios

Aplicación Web Progresiva (**PWA**) orientada a dispositivos móviles para reportar, buscar y recuperar objetos perdidos y encontrados dentro de comunidades universitarias (como **Comunidad UTS**).

- **PWA desplegada (Render HTTPS):** https://finditweb.onrender.com
- **API desplegada (Render Swagger):** https://api-findit.onrender.com/swagger/index.html
- **Repositorio Frontend (PWA Angular):** https://github.com/xvelazquezcas/FinditWeb
- **Repositorio Backend (API .NET 8):** https://github.com/AleDulce13/API-FindIt
- **Paquete de contexto (`docs/`):** [PROJECT_CONTEXT.md](docs/PROJECT_CONTEXT.md) · [CURRENT_TASK.md](docs/CURRENT_TASK.md) · [IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md)

---

## 1. Herramientas, tecnologías y versiones

### Frontend (PWA Móvil)
| Herramienta / Paquete | Versión | Propósito |
| --- | --- | --- |
| **Node.js** | `v22.13.0` (requiere `>= 18.19`) | Entorno de ejecución para compilación y tooling |
| **npm** | `10.9.11` | Gestor de paquetes y scripts |
| **Angular** (`@angular/core`, `router`, `forms`, `common`) | `^18.2.0` | Framework SPA con componentes *standalone* |
| **Angular CLI** (`@angular/cli`) | `^18.2.0` | Generación, servidor de desarrollo y compilación |
| **Angular Service Worker** (`@angular/service-worker`) | `^18.2.0` | Caché del *App Shell* y soporte PWA offline |
| **TypeScript** | `~5.5.2` | Tipado estático del proyecto |
| **RxJS** | `~7.8.0` | Programación reactiva y peticiones HTTP |
| **Leaflet** (`leaflet` + `@types/leaflet`) | `^1.9.4` / `^1.9.23` | Mapa interactivo con pin (OpenStreetMap) |
| **Nominatim (OpenStreetMap)** | API pública | Geocodificación inversa (coordenadas → dirección legible) |
| **Git** | `2.48.1` | Control de versiones |

### Backend conectado (`API-FindIt`)
| Herramienta / Paquete | Versión | Propósito |
| --- | --- | --- |
| **.NET** (`TargetFramework`) | `net8.0` (SDK `10.0.301`) | API REST en ASP.NET Core |
| **Entity Framework Core + Npgsql** | `8.0.34` / `8.0.11` | ORM y migraciones sobre PostgreSQL |
| **ASP.NET Core Identity + JWT Bearer** | `8.0.11` | Autenticación, roles y tokens JWT |
| **PostgreSQL** | Render Cloud | Base de datos relacional (`AspNetUsers`, `Comunidades`, `Objetos`, `Notificaciones`, `ReportesUsuarios`) |
| **Cloudinary / `wwwroot`** | `CloudinaryDotNet 1.29.3` | Almacenamiento de imágenes de reportes |
| **Resend** | API REST | Envío de códigos de verificación por correo (con modo desarrollo integrado) |

---

## 2. Arquitectura del proyecto (en capas)

La aplicación separa la lógica global y adaptadores de hardware (`core/`), los módulos de negocio por dominio (`features/`) y los componentes visuales puros (`shared/`):

```text
src/
├── environments/
│   └── environment.ts               # URL base de API-FindIt y bandera de respaldo offline
└── app/
    ├── core/                        # Servicios globales, adaptadores, guards e interceptor
    │   ├── guards/
    │   │   └── auth.guard.ts        # authGuard, guestGuard, verifyGuard, adminGuard
    │   ├── interceptors/
    │   │   └── auth.interceptor.ts  # Adjunta Authorization: Bearer <JWT> y maneja 401
    │   ├── models/
    │   │   └── models.ts            # Interfaces (Item, User, Comunidad, Notif, GeoCoords)
    │   └── services/
    │       ├── auth.service.ts      # Login, registro, verificación, comunidades y sesión
    │       ├── storage.service.ts   # Cache Storage (fotos) + IndexedDB (reportes/cola) + prefs
    │       ├── camera.service.ts    # Validación/optimización de fotos y escáner QR
    │       ├── location.service.ts  # GPS nativo + Nominatim (dirección legible) + Google Maps
    │       ├── notification.service.ts # Alertas API, polling, toasts y Web Notifications
    │       └── theme.service.ts     # Modo claro / oscuro / automático
    │
    ├── features/                    # Páginas y servicios específicos por dominio
    │   ├── auth/                    # comunidades, login, register, verify, recover
    │   ├── reports/                 # findit.service.ts, home, new-report, detail, matches
    │   ├── alerts/                  # alerts.component.ts
    │   ├── profile/                 # profile, edit-profile
    │   ├── admin/                   # admin.component.ts (moderación y exportación CSV)
    │   └── pwa/                     # pwa-info.component.ts (diagnóstico PWA y sync)
    │
    ├── shared/
    │   └── components/              # Componentes visuales puros (sin lógica de negocio)
    │       ├── brand.component.ts
    │       ├── item-card.component.ts
    │       ├── map-view.component.ts
    │       └── svg.component.ts
    │
    ├── app.component.ts
    ├── app.config.ts                # HttpClient + authInterceptor + APP_INITIALIZER + SW
    └── app.routes.ts
```

> **Regla de arquitectura:** Ningún componente accede directamente a `localStorage`, `FileReader`, `BarcodeDetector` ni `navigator.geolocation`; toda interacción pasa por los adaptadores de `core/services/`.

---

## 3. Capacidades PWA y móviles implementadas

- **Instalable (`public/manifest.webmanifest`):** íconos `192x192`, `512x512` y `maskable`, modo `standalone`.
- **Service Worker (`ngsw-config.json`):** caché del *App Shell* (HTML, JS, CSS e íconos) para abrir sin internet.
- **Almacenamiento offline real (sin límite de 5 MB):**
  - **Cache Storage (`findit-fotos-v1`):** guarda múltiples fotografías optimizadas como `Blob`.
  - **IndexedDB (`findit-db`) + espejo (`findit-datos-v1`):** guarda reportes publicados, cola offline (`queue`), comunidades y notificaciones.
  - **Sincronización automática:** al volver la conexión, los reportes pendientes y sus fotos se envían automáticamente a `POST /api/Objetos`.
- **Cámara y escáner QR (`CameraService`):** captura/selección de fotos (JPG/PNG/WEBP ≤ 10 MB), compresión en `<canvas>` y validación de QR del campus (`BarcodeDetector`).
- **GPS y mapa interactivo (`LocationService` + `MapViewComponent`):** ubicación GPS, pin arrastrable en Leaflet/OpenStreetMap, dirección legible con Nominatim y enlace directo a Google Maps.
- **Notificaciones (`NotificationService`):** alertas persistentes en PostgreSQL (coincidencias, solicitudes de recuperación, contacto seguro, aprobaciones), sondeo automático cada 15 s y notificaciones nativas del dispositivo (`Notification` API / Service Worker).

---

## 4. Configuración del entorno y ejecución

### Requisitos previos
- **Node.js** `>= 18.19` (probado en `v22.13.0`) y **npm** `>= 10`
- **.NET 8 SDK** (o superior compatible) para ejecutar la API
- **Git** instalado

### Paso 1 — Clonar e instalar el frontend (Angular PWA)
```powershell
git clone https://github.com/xvelazquezcas/FinditWeb.git
cd FinditWeb
npm install
```

Verifica la URL de la API en `src/environments/environment.ts` (apunta a la API hosteada en Render):
```ts
export const environment = {
  production: true,
  apiUrl: 'https://api-findit.onrender.com/api',
  allowOfflineFallback: true
};
```

### Paso 2 — Configurar y ejecutar el backend (`API-FindIt`)
```powershell
git clone https://github.com/AleDulce13/API-FindIt.git
cd API-FindIt\FindItAPI

# Configurar User Secrets (no se suben a Git por seguridad)
dotnet user-secrets set "Jwt:Key" "ClaveSecretaJWT_Minimo32Caracteres_2026!"
dotnet user-secrets set "ConnectionStrings:DefaultConnection" "Host=<HOST>;Port=5432;Database=<DB>;Username=<USER>;Password=<PASS>;SSL Mode=Require;Trust Server Certificate=true"
dotnet user-secrets set "AdminSistema:NombreCompleto" "Administrador Sistema"
dotnet user-secrets set "AdminSistema:Email" "admin@findit.edu.mx"
dotnet user-secrets set "AdminSistema:Password" "Admin123!"
dotnet user-secrets set "Cloudinary:CloudName" "<CLOUD_NAME>"
dotnet user-secrets set "Cloudinary:ApiKey" "<API_KEY>"
dotnet user-secrets set "Cloudinary:ApiSecret" "<API_SECRET>"

# Aplicar migraciones a PostgreSQL (desde la raíz de API-FindIt)
cd ..
dotnet ef database update --project FindIt-Infraestructura --startup-project FindItAPI

# Ejecutar la API (escucha en http://localhost:5033 y Swagger en /swagger)
dotnet run --project FindItAPI
```

### Paso 3 — Ejecutar la PWA en modo desarrollo
```powershell
npm start
```
Abre **http://localhost:4200** en el navegador. *(En modo desarrollo el Service Worker de Angular está desactivado para facilitar la recarga en vivo.)*

### Paso 4 — Compilar y probar la PWA completa (con Service Worker y modo offline)
```powershell
npm run build
npm run serve:prod
```
Abre **http://localhost:8080**. Desde **DevTools → Application** podrás inspeccionar:
- **Manifest** y **Service Workers** (`ngsw-worker.js`)
- **Cache Storage** (`findit-fotos-v1`, `findit-datos-v1`)
- **IndexedDB** (`findit-db`)

Para probar el funcionamiento sin conexión: activa **Offline** en DevTools → Network (o en **Perfil → Ver elementos PWA → Simular pérdida de conexión**), sube varios reportes con foto, recarga la página y vuelve a conectar para ver la sincronización automática.

---

## 5. Cuentas de prueba (creadas automáticamente por los seeders)

| Rol | Correo | Contraseña |
| --- | --- | --- |
| **Alumno (Comunidad UTS)** | `5323100074@correcaminos.uts.edu.mx` | `Dulce_13` |
| **Administrador del Sistema** | `admin@findit.edu.mx` | `Admin123!` |

También puedes registrar cuentas nuevas con dominio `@correcaminos.uts.edu.mx` desde **Crear cuenta** y verificarlas con el código de 6 dígitos.
