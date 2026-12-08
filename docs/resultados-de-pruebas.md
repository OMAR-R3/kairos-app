# Resultados de las pruebas — Kairos Visitas

## 1. Pruebas integrales CP-01 a CP-05 (celular físico)

**Build probado:** APK de EAS, perfil `preview`, versión 1.0.0, commit `[hash]` ([enlace del build de EAS]).
**Dispositivo:** [modelo], Android [versión].
**Fecha:** 26 y 27 de noviembre de 2026.
**Responsable:** Antonio Jesús Hernández Orozco.

| Caso | Descripción | Resultado | Evidencia |
|---|---|---|---|
| CP-01 | Login válido | **Pasó** (falló en la 1.ª ronda, ver nota 1) | `[captura]` |
| CP-02 | Login incorrecto | **Pasó** | `[captura]` |
| CP-03 | Solicitar visita con conexión | **Pasó** | `[captura]` |
| CP-04 | Historial sin conexión | **Pasó** (falló en la 1.ª ronda, ver nota 2) | `[captura]` |
| CP-05 | Notificación al aprobar una visita | **Pasó** | `[captura]` |

Prueba adicional: **Consultar mi historial** por correo con código de verificación (lookup): **Pasó**. `[captura]`

### Fallas de la primera ronda y su corrección

**1. CP-01, login: "No se pudo conectar".**
El primer APK se generó sin la variable `EXPO_PUBLIC_API_URL`. Esa variable está en el `.env` local, que no se sube al repositorio, y EAS compila en la nube sin ese archivo, así que la app quedó sin la URL del backend. Se agregó la variable al ambiente `preview` de EAS y se generó el APK de nuevo; con ese build el inicio de sesión funciona. El procedimiento quedó en el [README](../README.md#build-de-entrega-apk).

**2. CP-04, Mis visitas: "No se pudieron cargar las visitas".**
El servidor respondía correctamente (`GET /api/visits/me` devolvía las visitas con 200), pero la app descartaba la respuesta: el validador del historial sin conexión (`HistorialCacheService.ts`) exigía el campo `depto_id` en cada visita y producción no lo envía; solo manda `departamento` con `id` y `nombre`. Sin la lista cargada con conexión tampoco había datos para mostrar sin conexión.

Corrección (rama `Correcion_Archivos`, commit `51201b1`, PR #78 mergeado en `develop` con el commit `a0d2017`):

- `src/services/HistorialCacheService.ts`: una visita es válida si trae `depto_id` o `departamento.id`.
- `src/services/VisitasService.ts`: `depto_id` pasa a ser opcional en el tipo `Visita`.
- `src/utils/__tests__/HistorialOffline.test.ts`: dos pruebas nuevas, una con la forma real de la respuesta de producción y otra que confirma que se sigue rechazando una visita sin `depto_id` y sin `departamento`.

Las dos fallas se registraron como tareas aparte: [enlace] y [enlace].

## 2. Prueba de aceptación

`[Completar: fecha, quién la realizó, qué se validó (flujo principal de punta a punta) y resultado.]`

## 3. Pruebas automáticas (Jest)

Resultado de `npm test` sobre `develop` con la corrección (PR #78): **16 suites y 230 pruebas, todas en verde**. La revisión de tipos (`tsc`) no reporta errores.

| Área | Archivo de pruebas |
|---|---|
| Validación de formularios | `validators.test.ts` |
| Servicio de visitas y detalle | `VisitasService.test.ts`, `DetalleVisita.test.ts` |
| Historial sin conexión | `HistorialOffline.test.ts`, `MisVisitasOfflineScreen.test.tsx`, `AvisoOfflineScreen.test.tsx` |
| Código QR y QR sin conexión | `CodigoQR.test.ts`, `CodigoQrScreen.test.tsx`, `QROffline.test.ts`, `InicioQROffline.test.tsx`, `QRConexionSesion.test.ts` |
| Cierre de sesión seguro | `CierreSesionSeguro.test.ts` |
| Consulta de historial con código (lookup) | `LookupService.test.ts` |
| Solicitud de visita | `SolicitarVisitaScreen.test.tsx` |
| Notificaciones y navegación | `notificaciones.test.ts`, `RegresoStack.test.tsx` |
