# Manejo de errores

## Principios

1. **Mensajes claros en español**, sin detalles técnicos ni datos sensibles.
2. **Errores tipados**: cada situación tiene su clase, y la pantalla decide qué mostrar.
3. **Nunca bloquear la app por un servicio secundario**: festivos y notificaciones fallan en silencio y la app sigue.
4. **Sesión expirada = volver al login**, limpiando los datos locales.

## Errores tipados (`src/services`)

| Clase | Cuándo ocurre | Qué ve el usuario |
|---|---|---|
| `ErrorConexion` | La petición no llega al servidor | "No se pudo conectar. Revisa tu conexión e inténtalo de nuevo." |
| `SesionExpiradaError` | El servidor responde 401 en una ruta con sesión | "Tu sesión expiró. Vuelve a iniciar sesión." y regresa al login |
| `VisitaNoEncontradaError` | 404 al pedir detalle, QR o cancelar | "No se encontró la visita solicitada." |
| `CodigoInvalidoError` | Código de verificación incorrecto o vencido (lookup) | "El código es incorrecto o ya venció." |
| `DemasiadosIntentosError` | 429 en el lookup | "Demasiados intentos. Espera un momento antes de volver a intentar." |
| `SesionLookupExpiradaError` | El token de consulta por correo venció | "Tu sesión de consulta expiró. Solicita un nuevo código." |

## Errores por código HTTP

| Código | Significado | Mensaje |
|---|---|---|
| 401 en login | Credenciales incorrectas | "El correo o la contraseña son incorrectos." |
| 409 al registrar | Correo ya registrado | "Ya existe una cuenta con ese correo. Inicia sesión con esa cuenta." |
| 409 al agendar | Visita duplicada | "Ya tienes una visita registrada con esos datos. Revisa Mis visitas." |
| 409 al cancelar | La visita ya no está pendiente | El mensaje que manda el servidor |
| 429 | Demasiados intentos | "Demasiados intentos. Inténtalo más tarde." |
| Otros | Error del servidor | El mensaje del servidor o uno por defecto (por ejemplo, "No se pudo crear la cuenta. Inténtalo de nuevo.") |

## Validación antes de enviar

Los formularios se validan en el dispositivo (`validators.ts`) y muestran el error junto al campo: "El correo es obligatorio.", "La contraseña debe tener al menos 8 caracteres.", "Solo se permiten días de lunes a viernes.", "Selecciona una fecha que no sea festivo nacional.", etc. Así se evitan peticiones inútiles.

## Respuestas inesperadas

Si el servidor responde algo que no tiene la forma esperada (sin `data`, lista inválida, JSON roto), la app lo trata como error y muestra el mensaje por defecto de esa pantalla, en lugar de fallar. Un ejemplo es el mensaje "No se pudieron cargar las visitas. Inténtalo de nuevo."

## Modo sin conexión

- "Mis visitas" muestra la última lista guardada con el aviso "Sin conexión — mostrando la última actualización". Si nunca se cargó una, muestra el error de conexión normal.
- El QR guardado sigue disponible mientras no haya vencido.
- Al volver la conexión, el aviso desaparece y la lista se actualiza.

## Servicios secundarios

- **Festivos:** si Nager.Date falla o tarda más de 2 segundos, se usa la caché o se continúa sin festivos y se reintenta a los 5 minutos.
- **Notificaciones:** si falta el permiso o la red, el error se ignora y la pantalla de inicio sigue disponible.

## Cancelación y condiciones de carrera

Las consultas que cambian de sesión o se cancelan mientras están en curso se descartan para no mostrar datos de otra cuenta. Las operaciones de almacenamiento se serializan y al cerrar sesión se invalidan las pendientes.

## Cómo se prueba

Las pruebas Jest cubren los errores de cada servicio (`VisitasService`, `CancelarVisita`, `LookupService`, `FestivosService`), el modo sin conexión (`HistorialOffline`, `MisVisitasOfflineScreen`, `QROffline`) y el cierre de sesión seguro (`CierreSesionSeguro`).
