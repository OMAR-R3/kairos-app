# APIs y servicios de terceros

La app usa tres servicios externos, además de la API propia de Kairos.

| Servicio | Para qué | Dónde se usa |
|---|---|---|
| **Nager.Date** (`nagerholidays.com`) | Consultar los días festivos nacionales de México | `src/services/festivosService.ts` |
| **Expo Push Notifications** | Avisar al visitante cuando se aprueba o cancela su visita | `src/services/NotificacionesService.ts` |
| **EAS (Expo Application Services)** | Generar el APK de entrega y proveer el identificador del proyecto para las notificaciones | `eas.json`, `app.json` |

## Nager.Date (días festivos)

- **Endpoint:** `GET https://nagerholidays.com/api/v4/Holidays/MX/{año}`. Es pública, no requiere llave.
- **Qué se hace con la respuesta:**
  - Se valida cada elemento (fecha del año pedido, nombre, país `MX`, tipos permitidos). Si algo no cuadra, la respuesta se descarta.
  - Solo se conservan los festivos nacionales (`nationalHoliday`, sin subdivisiones y de tipo `Public`).
  - El calendario los marca y bloquea; `validateVisitaForm` rechaza esas fechas con el mensaje "Selecciona una fecha que no sea festivo nacional."
- **Tolerancia a fallas:**
  - Tiempo máximo de espera de 2 segundos.
  - Caché en el dispositivo por 24 horas (`SecureStore`) y en memoria.
  - Si el servicio falla, se usa la caché; si no hay caché, se permite agendar sin festivos y se reintenta a los 5 minutos.
  - Las consultas simultáneas del mismo año se agrupan en una sola petición.
- **Datos enviados:** solo el año. No se manda ningún dato personal.

## Expo Push Notifications

- Al aceptar el permiso, la app obtiene un token de Expo y lo registra en el backend (`POST /api/visitants/me/push-token`) junto con la plataforma. El backend envía el aviso.
- Se elimina el token del servidor si el permiso se revoca y al cerrar sesión.
- No funciona en Expo Go ni en emuladores sin dispositivo real; requiere el development build o el APK.
- Detalles del permiso en [permisos.md](permisos.md).

## EAS Build

- Perfil `preview` genera el APK de entrega; el `production` genera el AAB con versión automática.
- La variable `EXPO_PUBLIC_API_URL` se define en el ambiente `preview` de EAS, porque el archivo `.env` no se sube.

## API propia de Kairos

Todas las rutas parten de `EXPO_PUBLIC_API_URL` (`https://kairos-api.duckdns.org`).

| Uso | Método y ruta |
|---|---|
| Crear cuenta / iniciar sesión | `POST /api/auth/visitante-registro`, `POST /api/auth/visitante-login` |
| Departamentos | `GET /api/department` |
| Solicitar y listar visitas | `POST /api/visits/me`, `GET /api/visits/me` |
| Detalle, código QR y cancelar | `GET /api/visits/me/{id}`, `GET /api/visits/me/{id}/qr`, `PATCH /api/visits/me/{id}/cancel` |
| Consulta por correo | `POST /api/visits/lookup/request-code`, `POST /api/visits/lookup/verify-code`, `GET /api/visits/lookup?correo=`, `POST /api/visits/lookup/logout` |
| Notificaciones y cierre de sesión | `POST /api/visitants/me/push-token`, `POST /api/visitants/me/logout` |
