# VERIFICATION.md — Verificación y pruebas de FindIt

## 1. Objetivo


Las pruebas nos permiten verificar el funcionamiento de la aplicación en sus configuraciones de desarrollo (Debug) y producción (Release),
así como comprobar la integración entre Angular, la API desarrollada en ASP.NET Core y la base de datos PostgreSQL.

También registramos los errores encontrados, las evidencias obtenidas y el seguimiento de las correcciones realizadas.

## 2. Información de la versión probada

| Dato | Información |
|---|---|
| Proyecto | FindIt |
| Tipo de aplicación | PWA |
| Frontend | Angular 18.2 |
| Backend | ASP.NET Core .NET 8 |
| Base de datos | PostgreSQL |
| Versión o incremento | [Indicar versión] |
| Rama de Git | [Indicar rama] |
| Commit probado | [Registrar hash del commit] |
| Fecha de pruebas | [Indicar fecha] |
| Responsable | [Nombre del integrante] |
| Navegador y versión | [Indicar navegador] |
| Dispositivo | [Indicar dispositivo] |

## 3. Tipos de pruebas y configuraciones

Realizaremos las pruebas en dos configuraciones para comprobar que FindIt funcione tanto durante el desarrollo como en su versión destinada a distribución.

### 3.1 Pruebas en Debug

En esta configuración ejecutamos la aplicación durante el desarrollo para identificar errores, revisar las solicitudes HTTP y comprobar el comportamiento 
de los componentes.

**Frontend:**

```bash
npm install
ng serve
```

**Backend:**

```bash
dotnet run
```

Durante estas pruebas revisaremos:
- Errores de Angular y TypeScript.
- Solicitudes y respuestas de la API.
- Funcionamiento de los formularios.
- Validaciones de los datos.
- Autenticación y autorización.
- Errores mostrados en la consola del navegador.

### 3.2 Pruebas en Release

En esta configuración comprobamos la versión optimizada de FindIt, destinada a su distribución e instalación.

**Frontend:**

```bash
npm run build
```

Se comprobará que la compilación de producción termine correctamente y genere los archivos necesarios de la PWA.

**Backend:**

```bash
dotnet build -c Release
dotnet publish -c Release
```

Posteriormente verificaremos la aplicación publicada en el entorno correspondiente, utilizando la API y la base de datos configuradas.

En esta etapa comprobaremos:
- Que la aplicación cargue correctamente.
- Que los recursos de producción se encuentren disponibles.
- Que la conexión con la API funcione.
- Que la autenticación y las funcionalidades principales sigan operando.
- Que no existan errores que impidan utilizar la aplicación.

## 4. Casos de prueba y criterios de aceptación

Los siguientes casos se relacionan con los criterios de aceptación definidos en `CURRENT_TASK.md`.

**Estados utilizados:**
- **Aprobada:** el resultado obtenido cumple con el resultado esperado.
- **Fallida:** el resultado obtenido no cumple con lo esperado.
- **Pendiente:** la prueba todavía no se ha ejecutado o no cuenta con evidencia suficiente.

| ID | Caso de prueba | Resultado esperado | Resultado obtenido | Estado |
|---|---|---|---|---|
| CP-01 | Crear tres o más reportes con fotografías sin conexión. | Los reportes y sus fotografías permanecen disponibles después de recargar la aplicación. | [Registrar resultado] | Pendiente |
| CP-02 | Recuperar la conexión después de crear reportes offline. | Los reportes pendientes se sincronizan con la API sin perder sus fotografías. | [Registrar resultado] | Pendiente |
| CP-03 | Revisar la separación de responsabilidades de la arquitectura. | No existen accesos directos a las APIs de almacenamiento o hardware en `features/` y `shared/`, fuera de los adaptadores establecidos. | [Registrar resultado] | Pendiente |
| CP-04 | Registrar un alumno con correo institucional. | El sistema valida el dominio, permite verificar el correo y completar el registro. | [Registrar resultado] | Pendiente |
| CP-05 | Iniciar sesión con una cuenta válida. | La API devuelve un JWT válido y el interceptor lo adjunta a las solicitudes protegidas. | [Registrar resultado] | Pendiente |
| CP-06 | Crear un reporte utilizando GPS o el mapa. | Se guarda la ubicación seleccionada y se muestra una dirección legible cuando el servicio de geocodificación está disponible. | [Registrar resultado] | Pendiente |
| CP-07 | Consultar el detalle de un objeto. | Se muestran los datos del reporte, la fotografía y su ubicación cuando está disponible. | [Registrar resultado] | Pendiente |
| CP-08 | Solicitar la recuperación de un objeto. | Se registra la solicitud y se genera el aviso correspondiente al usuario que publicó el objeto. | [Registrar resultado] | Pendiente |
| CP-09 | Confirmar la entrega de un objeto. | El estado del objeto se actualiza y se informa al usuario solicitante. | [Registrar resultado] | Pendiente |
| CP-10 | Consultar las alertas y notificaciones. | Se muestran las notificaciones disponibles para el usuario autenticado. | [Registrar resultado] | Pendiente |
| CP-11 | Compilar el frontend para producción. | `npm run build` termina sin errores y genera los archivos de distribución. | [Registrar resultado] | Pendiente |
| CP-12 | Compilar y publicar el backend en Release. | Los comandos de compilación y publicación terminan correctamente. | [Registrar resultado] | Pendiente |

## 5. Pruebas de integración

Estas pruebas permiten comprobar que los diferentes componentes de FindIt trabajan correctamente en conjunto.

| ID | Integración evaluada | Procedimiento | Resultado esperado | Estado |
|---|---|---|---|---|
| INT-01 | Angular - API | Iniciar sesión desde el frontend. | La API recibe los datos y devuelve la respuesta correspondiente. | Pendiente |
| INT-02 | API - PostgreSQL | Registrar un usuario o crear un reporte. | Los datos se guardan correctamente en la base de datos. | Pendiente |
| INT-03 | Angular - JWT - API | Realizar una petición protegida después de iniciar sesión. | El interceptor envía el token y la API autoriza la operación. | Pendiente |
| INT-04 | Angular - API - Fotografías | Publicar un reporte con fotografía. | La API recibe el archivo y guarda la referencia o ubicación de la imagen. | Pendiente |
| INT-05 | Usuarios - Notificaciones | Solicitar la recuperación de un objeto con dos cuentas de prueba. | Se genera la notificación correspondiente al usuario destinatario. | Pendiente |
| INT-06 | PWA - Almacenamiento local | Crear reportes sin conexión y recargar la aplicación. | Los datos almacenados localmente continúan disponibles. | Pendiente |

## 6. Pruebas de seguridad

Comprobaremos que FindIt proteja la información de sus usuarios y limite las operaciones de acuerdo con la autenticación, los permisos y las reglas de las comunidades.

| ID | Prueba | Resultado esperado | Estado |
|---|---|---|---|
| SEG-01 | Intentar acceder a una operación protegida sin iniciar sesión. | La API rechaza la petición. | Pendiente |
| SEG-02 | Enviar un token JWT inválido o expirado. | La API rechaza la petición y no permite realizar la operación. | Pendiente |
| SEG-03 | Intentar acceder a información de otra comunidad sin autorización. | El sistema impide consultar o modificar información ajena. | Pendiente |
| SEG-04 | Registrar un usuario con un dominio de correo no autorizado. | El registro es rechazado. | Pendiente |
| SEG-05 | Intentar subir un archivo que no sea una imagen permitida. | El sistema rechaza el archivo. | Pendiente |
| SEG-06 | Intentar subir una imagen mayor al límite de 10 MB. | El sistema rechaza el archivo. | Pendiente |
| SEG-07 | Revisar los archivos y la configuración del repositorio. | No se encuentran contraseñas, claves JWT ni cadenas de conexión privadas dentro del código versionado. | Pendiente |

## 7. Pruebas de permisos

Se comprobará el comportamiento de FindIt cuando el navegador solicita permisos para utilizar las funciones del dispositivo.

| ID | Permiso | Procedimiento | Resultado esperado | Estado |
|---|---|---|---|---|
| PER-01 | Cámara | Permitir el acceso cuando se solicita tomar una fotografía. | El usuario puede utilizar la cámara, si el navegador y dispositivo lo permiten. | Pendiente |
| PER-02 | Cámara | Denegar el acceso a la cámara. | La aplicación informa que no tiene acceso y permite seleccionar una imagen de la galería cuando esa alternativa está disponible. | Pendiente |
| PER-03 | Ubicación | Permitir el acceso a la ubicación. | La aplicación obtiene las coordenadas y puede utilizarlas en el mapa. | Pendiente |
| PER-04 | Ubicación | Denegar el acceso a la ubicación. | La aplicación permite introducir la ubicación manualmente o seleccionar un punto en el mapa. | Pendiente |
| PER-05 | Notificaciones | Permitir las notificaciones. | El navegador puede mostrar avisos cuando se genera una notificación compatible con la configuración implementada. | Pendiente |
| PER-06 | Notificaciones | Denegar las notificaciones. | El usuario puede continuar consultando las alertas dentro de la aplicación. | Pendiente |

## 8. Registro de resultados por configuración

Se utilizarán los siguientes registros para distinguir los resultados obtenidos en Debug y Release.

| Caso de prueba | Debug | Release | Evidencia |
|---|---|---|---|
| CP-01 | Pendiente | Pendiente | [Nombre de captura] |
| CP-02 | Pendiente | Pendiente | [Nombre de captura] |
| CP-04 | Pendiente | Pendiente | [Nombre de captura] |
| CP-05 | Pendiente | Pendiente | [Nombre de captura] |
| CP-06 | Pendiente | Pendiente | [Nombre de captura] |
| CP-08 | Pendiente | Pendiente | [Nombre de captura] |
| INT-01 | Pendiente | Pendiente | [Nombre de captura] |
| INT-02 | Pendiente | Pendiente | [Nombre de captura] |
| SEG-01 | Pendiente | Pendiente | [Nombre de captura] |
| PER-03 | Pendiente | Pendiente | [Nombre de captura] |

Los estados se actualizarán a Aprobada, Fallida o Pendiente después de ejecutar cada prueba. Cuando una prueba no aplique a una configuración, se indicará como No aplica y se explicará el motivo.

## 9. Registro de incidencias y correcciones

Cuando encontremos un error durante las pruebas, lo registraremos para dar seguimiento hasta comprobar que fue corregido.

| ID | Incidencia encontrada | Caso relacionado | Corrección realizada | Responsable | Estado |
|---|---|---|---|---|---|
| INC-01 | [Describir el error] | [ID de prueba] | [Describir la solución] | [Integrante] | Pendiente |
| INC-02 | [Describir el error] | [ID de prueba] | [Describir la solución] | [Integrante] | Pendiente |

### Seguimiento de correcciones

Después de corregir una incidencia:

1. Registraremos el cambio realizado en el código.
2. Guardaremos los cambios mediante Git.
3. Volveremos a ejecutar el caso de prueba que presentó el error.
4. Comprobaremos que el resultado esperado se cumpla.
5. Actualizaremos el estado de la incidencia y agregaremos la nueva evidencia.

Una incidencia solamente se marcará como corregida cuando la prueba se haya ejecutado nuevamente y su resultado sea satisfactorio.

## 10. Evidencias de las pruebas

Las evidencias se conservarán en una carpeta del proyecto llamada `evidencias/verificacion/`, organizadas por tipo de prueba y configuración.

Estructura propuesta:

```text
evidencias/
└── verificacion/
    ├── debug/
    │   ├── frontend/
    │   ├── backend/
    │   └── integracion/
    ├── release/
    │   ├── compilacion/
    │   ├── instalacion/
    │   └── ejecucion/
    ├── seguridad/
    ├── permisos/
    └── incidencias/
```

Las evidencias pueden incluir capturas de pantalla, resultados de terminal, respuestas de Swagger, solicitudes HTTP, registros de la consola y 
fotografías de la aplicación funcionando en un dispositivo.

No se incluirán contraseñas, tokens JWT ni datos personales reales en las capturas.

## 11. Resumen general de verificación

Al finalizar las pruebas, se completará el siguiente resumen:

| Clasificación | Cantidad |
|---|---:|
| Pruebas aprobadas | [0] |
| Pruebas fallidas | [0] |
| Pruebas pendientes | [0] |
| Total de pruebas ejecutadas | [0] |

**Porcentaje de aprobación:**

\[
\text{Aprobación} =
\frac{\text{Pruebas aprobadas}}
{\text{Pruebas ejecutadas}}\times 100
\]

Las pruebas pendientes no se incluirán en el cálculo. Si todavía no se ha ejecutado ninguna prueba, el porcentaje se dejará sin calcular.

## 12. Conclusión de la verificación

Una vez ejecutadas las pruebas, documentaremos los resultados obtenidos para determinar si la versión de FindIt cumple con los criterios de 
establecidos. También identificaremos las incidencias que requieran corrección y repetiremos las pruebas correspondientes para comprobar que los 
problemas hayan sido solucionados.

La versión se considerará lista para su distribución cuando las funcionalidades incluidas en el incremento hayan sido verificadas, las incidencias 
críticas estén corregidas y se cuente con evidencias suficientes de su funcionamiento en la configuración de producción.
