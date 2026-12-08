# Arquitectura y patrones de diseño

## Visión general

Kairos Visitas es una app móvil (React Native + Expo SDK 57, TypeScript) que consume la API REST del backend de Kairos. La app **nunca habla directo con la base de datos**: todo pasa por la API.

```
Pantallas (src/app)  →  Hooks / Componentes  →  Servicios (src/services)  →  API de Kairos (HTTPS)
                                                       ↓
                                              Almacenamiento seguro (SecureStore)
```

## Capas y carpetas

| Capa | Carpeta | Responsabilidad |
|---|---|---|
| Pantallas y rutas | `src/app/` | Una pantalla por archivo (enrutamiento por archivos de Expo Router): login, inicio, solicitar visita, mis visitas, detalle, código QR, consultar historial, crear cuenta. |
| Componentes | `src/components/` | Piezas reutilizables: `Campo`, `Screen`, `BotonVolver`, `CalendarioVisita`, `AvisoNotificaciones`, `BannerPermisoDenegado`, etc. |
| Hooks | `src/hooks/` | Lógica de interfaz reutilizable: permiso de notificaciones, navegación desde una notificación, tema. |
| Servicios | `src/services/` | Comunicación con la API, cachés locales y APIs de terceros. |
| Utilidades | `src/utils/` | Funciones puras: validadores de formularios y manejo de fechas. |
| Pruebas | `src/utils/__tests__/` | Pruebas unitarias y de pantalla con Jest. |

## Patrones de diseño aplicados

| Patrón | Dónde | Para qué |
|---|---|---|
| **Facade (fachada)** | `VisitasService` | Único punto por el que la app habla con la API de Kairos. Las pantallas llaman `VisitasService.login()`, `agendarVisita()`, `cancelarVisita()`, etc. sin conocer rutas, encabezados ni tokens. |
| **Capa de servicios (Service Layer)** | `src/services/` | Separa la lógica de negocio y de red de las pantallas, que solo muestran datos y reaccionan a errores. |
| **Caché / Repositorio local** | `HistorialCacheService`, `QRCacheService`, `festivosService` | Guardan en el dispositivo la última lista de visitas, el último QR válido y los festivos, para funcionar sin conexión. Validan lo que leen antes de usarlo. |
| **Singleton de módulo** | Servicios exportados como objeto (`VisitasService`, `LookupService`, `NotificacionesService`) | Un solo estado compartido (sesión, desafío de verificación) en toda la app. |
| **Cola de operaciones (serialización)** | `enCola` en las cachés y `enColaPush` | Las lecturas y escrituras al almacenamiento se ejecutan una tras otra para evitar condiciones de carrera, por ejemplo al cerrar sesión mientras se guarda el historial. |
| **Observer** | `usePermisoNotificaciones` (suscripción a `AppState`) | Reacciona cuando la app vuelve a primer plano y revisa de nuevo el permiso de notificaciones. |
| **Validadores puros** | `src/utils/validators.ts`, `fechasVisita.ts` | Las reglas de formularios (correo, contraseña, fecha, hora, teléfono) no dependen de React ni de la red, por lo que se prueban fácil. |
| **Errores tipados** | `ErrorConexion`, `SesionExpiradaError`, `VisitaNoEncontradaError`, `CodigoInvalidoError`, etc. | Cada situación de error tiene su clase, así la pantalla decide qué mostrar (ver [manejo-de-errores.md](manejo-de-errores.md)). |
| **Degradación elegante** | `festivosService`, `usePermisoNotificaciones` | Si falla un servicio no esencial (festivos o notificaciones), la app sigue funcionando. |

## Flujos principales

- **Sesión:** `login` guarda el token JWT en `SecureStore`; cada petición lo lee y lo manda como `Authorization: Bearer`. Si el servidor responde 401, se limpia la sesión local y se pide iniciar sesión otra vez.
- **Historial sin conexión:** al cargar "Mis visitas" con éxito se guarda la lista; sin conexión se muestra la guardada con el aviso "Sin conexión". Se borra al cerrar sesión.
- **Consulta por correo (lookup):** el visitante pide un código por correo, lo verifica y consulta su historial sin iniciar sesión. El desafío y el token viven solo en memoria.
- **Calendario con festivos:** `CalendarioVisita` consulta `festivosService`, bloquea fines de semana y festivos nacionales, y `validateVisitaForm` repite la validación al enviar.

## Calidad y entrega

- **Pruebas:** Jest con `jest-expo`; 16 suites y 230 pruebas en el último reporte.
- **CI:** GitHub Actions (instalar, lint con ESLint y pruebas) en cada push y Pull Request hacia `develop` y `main`.
- **Flujo de ramas:** Gitflow simplificado, con Pull Request obligatorio hacia `develop` (ver [CONTRIBUTING.md](../CONTRIBUTING.md)).
- **Builds:** EAS Build con los perfiles `development`, `preview` (APK) y `production` de `eas.json`.
