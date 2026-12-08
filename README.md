# Kairos Visitas

Extensión móvil del sistema Kairos: permite a visitantes recurrentes de la Universidad Tecnológica de San Juan del Río registrar una visita y acceder a un código QR sin repetir el flujo completo de registro de la extranet web.

App nativa para Android construida con [Expo](https://expo.dev) (SDK 57) y React Native, con enrutamiento por archivos ([Expo Router](https://docs.expo.dev/router/introduction)).

![CI](https://github.com/OMAR-R3/kairos-app/actions/workflows/ci.yml/badge.svg)

## Contenido

- [Requisitos](#requisitos)
- [Instalar y ejecutar](#instalar-y-ejecutar)
- [Manual breve de uso](#manual-breve-de-uso)
- [Pruebas y resultados](#pruebas-y-resultados)
- [Build de entrega (APK)](#build-de-entrega-apk)
- [Build de desarrollo (development build)](#build-de-desarrollo-development-build)
- [Estructura del proyecto](#estructura-del-proyecto)
- [Documentación y flujo de trabajo](#documentación-y-flujo-de-trabajo)

## Requisitos

- [Node.js](https://nodejs.org) LTS (se recomienda la 22) y npm.
- Un celular Android (la app se probó en un dispositivo físico).
- Para generar builds: una cuenta de Expo con acceso al proyecto `kairos-visitas` del equipo `r3mat3rs-team`.
- La URL de la API del backend de Kairos (ver el paso 3 de la instalación).

## Instalar y ejecutar

Hay dos formas de tener la app en el celular:

**A. Solo usarla o probarla (sin programar).** Instalar el APK de entrega que genera EAS. Se explica en [Build de entrega (APK)](#build-de-entrega-apk); no hace falta Metro ni `.env`.

**B. Desarrollar.** La app **no corre en Expo Go** (usa módulos nativos y notificaciones push), así que se necesita el development build instalado en el celular:

1. Clonar el repositorio e instalar dependencias con la versión bloqueada:

   ```bash
   git clone https://github.com/OMAR-R3/kairos-app.git
   cd kairos-app
   npm ci
   ```

2. Instalar en el celular el development build (ver [Generar el build](#generar-el-build-android)). Solo se hace una vez, o cuando cambia la parte nativa.
3. Crear el archivo de entorno a partir del ejemplo y revisar la URL de la API:

   ```bash
   cp .env.example .env
   ```

   Windows (PowerShell): `Copy-Item .env.example .env`. El archivo contiene una sola variable:

   ```
   EXPO_PUBLIC_API_URL=https://kairos-api.duckdns.org
   ```

   El archivo `.env` no se sube al repositorio (está en `.gitignore`).

4. Iniciar Metro en modo *dev client* (no usar las opciones `w` ni `s`, que abren web y Expo Go):

   ```bash
   npx expo start --dev-client
   ```

5. Abrir la app instalada en el celular y escanear el código QR de la terminal. El celular y la computadora deben estar en la misma red. Si cambias el `.env`, reinicia con `npx expo start --dev-client -c`.

## Manual breve de uso

Resumen del flujo principal. El detalle de cada pantalla está en el [manual de uso](docs/manual-de-uso.md).

1. **Iniciar sesión** con el correo y la contraseña de la extranet de Kairos, o **Crear cuenta** si todavía no se tiene una.
2. En el inicio, elegir **Solicitar visita**: se escoge el departamento, la fecha (lunes a viernes), la hora y el motivo. La solicitud queda *pendiente de aprobación* y se muestra su folio.
3. En **Mis visitas** se consulta el historial y el estado de cada solicitud; al tocar una visita se ve su detalle y, si está aprobada, su **código QR** de acceso.
4. Cuando una visita se aprueba, la app avisa con una **notificación**.
5. Sin conexión, **Mis visitas** muestra la última actualización guardada con el aviso "Sin conexión", y el último QR consultado se puede volver a ver.
6. Sin iniciar sesión, **Consultar mi historial** permite ver las visitas de un correo con un código de verificación de 8 dígitos que llega por correo.

## Pruebas y resultados

Pruebas unitarias (Jest) y linter:

```bash
npm test
```

```bash
npx expo lint
```

Ambos comandos corren automáticamente en el pipeline de CI en cada Pull Request hacia `main`.

Las pruebas integrales (CP-01 a CP-05) se ejecutaron en un celular Android físico con el APK de entrega. Los resultados, las fallas encontradas y su corrección están en [docs/resultados-de-pruebas.md](docs/resultados-de-pruebas.md).

## Build de entrega (APK)

El build de entrega es un APK instalable en cualquier Android, generado con EAS con el perfil `preview` de `eas.json` (distribución interna).

1. Instalar dependencias con la versión bloqueada y entrar a Expo con una cuenta del equipo:

   ```bash
   npm ci
   npx eas-cli login
   ```

2. Verificar que el ambiente `preview` de EAS tenga la variable de la API. **Es indispensable**: el `.env` local no se sube a EAS, y sin esta variable la app queda sin URL del backend y el login muestra "No se pudo conectar".

   ```bash
   npx eas-cli env:list --environment preview
   ```

   Si no aparece `EXPO_PUBLIC_API_URL`, crearla (o hacerlo desde la web de Expo, en Environment variables):

   ```bash
   npx eas-cli env:create --environment preview --name EXPO_PUBLIC_API_URL --value https://kairos-api.duckdns.org --visibility plaintext
   ```

3. Generar el build desde la rama `develop` actualizada:

   ```bash
   git checkout develop
   git pull
   npx eas-cli build --platform android --profile preview
   ```

   Cuando pregunte si se instala en un emulador, responder `n`.

4. Al terminar, EAS entrega un enlace y un QR. Abrir el enlace en el celular, descargar el APK e instalarlo (si Android lo bloquea, permitir la instalación desde ese navegador).

Las variables `EXPO_PUBLIC_*` se incrustan al compilar: si cambia la URL de la API hay que generar un APK nuevo.

Último build de entrega: versión 1.0.0, perfil `preview`, commit `[hash]`, [enlace del build de EAS].

## Build de desarrollo (development build)

La app **no corre en Expo Go**: desde el SDK 53 Expo Go no soporta notificaciones push remotas y el proyecto usa módulos nativos (`expo-notifications`, `expo-secure-store`, `react-native-svg`, entre otros). Por eso se usa un *development build* con [`expo-dev-client`](https://docs.expo.dev/develop/development-builds/introduction/), que ya está en `package.json` y `package-lock.json`.

### Generar el build (Android)

1. Instalar dependencias con la versión bloqueada: `npm ci`.
2. Iniciar sesión en Expo con una cuenta del equipo (proyecto `r3mat3rs-team`):

   ```bash
   npx eas-cli login
   ```

3. Generar el build con el perfil `development` de `eas.json` (`developmentClient: true`, distribución interna):

   ```bash
   npx eas-cli build --profile development --platform android
   ```

4. Al terminar, EAS entrega un enlace y un código QR para descargar e instalar el APK en el celular.

### Usarlo en el día a día

1. Copiar `.env.example` a `.env` y poner la URL de la API en `EXPO_PUBLIC_API_URL`.
2. Iniciar Metro en modo *dev client* (no usar las opciones `w` ni `s`):

   ```bash
   npx expo start --dev-client
   ```

3. Abrir la app instalada en el celular y escanear el QR de la terminal. Los cambios en código JS/TS se ven al instante, sin generar otro build.

### Cuándo hay que regenerarlo

Solo cuando cambia la parte nativa de la app:

- Se agrega, quita o actualiza un paquete con código nativo (`expo-*`, `react-native-*`).
- Cambia `app.json` en algo nativo: `plugins`, permisos, `package`, ícono o splash, `google-services.json`.
- Se actualiza la versión del SDK de Expo.

**No** hace falta para cambios de pantallas, lógica, estilos, pruebas ni del archivo `.env` (en ese caso basta reiniciar Metro con `npx expo start --dev-client -c`).

Después de regenerarlo hay que instalar el APK nuevo. Si se cambian dependencias, `package.json` y `package-lock.json` se suben juntos en el mismo commit, porque EAS instala con `npm ci` y falla si no están sincronizados.

## Estructura del proyecto

```
src/
  app/          Pantallas (Expo Router): inicio de sesión, inicio, solicitar visita,
                mis visitas, detalle de visita, código QR, consultar historial
  services/     Acceso a la API y almacenamiento seguro (VisitasService, LookupService,
                HistorialCacheService, NotificacionesService)
  components/   Componentes compartidos
  hooks/        Hooks de la app (por ejemplo, navegación desde notificaciones)
  utils/        Validadores y pruebas (src/utils/__tests__)
docs/           Manual, arquitectura, APIs de terceros, datos, permisos, errores, pruebas y evidencias
eas.json        Perfiles de build de EAS (development, preview, production)
```

## Documentación y flujo de trabajo

- [Manual de uso](docs/manual-de-uso.md)
- [Resultados de las pruebas](docs/resultados-de-pruebas.md)
- [Arquitectura y patrones de diseño](docs/arquitectura.md)
- [APIs y servicios de terceros](docs/api-de-terceros.md)
- [Protección de datos](docs/proteccion-de-datos.md)
- [Permisos de la aplicación](docs/permisos.md)
- [Manejo de errores](docs/manejo-de-errores.md)
- [Guía de contribución](CONTRIBUTING.md)
- Plan DevOps del Proyecto Móvil y documento técnico de CI y despliegue (entregados aparte, fuera del repositorio)
- Board del proyecto: gestionado en ClickUp

Evidencias de configuración:

- [Checks de CI en verde](docs/evidencias/Checks%20de%20CI%20en%20verde.jpg)
- [Estado de un Pull Request real](docs/evidencias/Estado%20de%20un%20Pull%20Request%20real.jpg)

El proyecto sigue Gitflow simplificado (`main`, `develop`, `feature/*`, `hotfix/*`). Ver [CONTRIBUTING.md](CONTRIBUTING.md) para el detalle de ramas, convención de commits y versionado. La rama `main` está protegida: todo cambio requiere Pull Request, al menos 1 aprobación, y que el pipeline de CI (lint + pruebas unitarias) pase en verde.
