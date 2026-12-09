# Findit (Angular)

PWA de objetos perdidos y encontrados, hecha con Angular (componentes standalone, Router y @angular/service-worker).

## Requisitos
- Node.js 18.19 o superior (recomendado 20 o 22)

## Desarrollo
```
npm install
npm start
```
Abre http://localhost:4200. En desarrollo el Service Worker está desactivado.

## Probar la PWA (con Service Worker)
```
npm run build
npm run serve:prod
```
Abre http://localhost:8080 (los archivos salen en `dist/findit/browser`).

## Publicar en GitHub Pages
```
npx ng build --base-href /NOMBRE-DEL-REPO/
```
Sube el contenido de `dist/findit/browser` a la rama `gh-pages`. Las rutas usan `#`, así que no hace falta configuración extra.

## Estructura
- `src/app/findit.service.ts`: estado global (sesión, reportes, cola offline, notificaciones)
- `src/app/*.component.ts`: una pantalla por componente (login, home, new-report, matches, alerts, profile, pwa-info, detail)
- `src/app/app.routes.ts` y `auth.guard.ts`: rutas y protección de sesión
- `ngsw-config.json`: caché del Service Worker
- `public/`: manifest e iconos

## Flujo de pantallas
1. `/comunidades` (pantalla principal): comunidad UTS con botón **Entrar** y botón **Iniciar sesión**.
2. `/login`: correo y contraseña (sin matrícula) → `/inicio` (reportes, menú, etc.).
3. `/registro` → **Crear cuenta** → `/verificar`: código de 6 números + botón **Entregar** → vuelve a `/comunidades`.
   (Sin servidor de correo, el código se muestra en pantalla en modo demostración.)

Cuentas de demostración: `alumno@findit.edu.mx` / `Alumno123` · `admin@findit.edu.mx` / `Admin123`
