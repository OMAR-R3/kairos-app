# Protección de datos

La app maneja datos personales de visitantes: nombre, apellidos, correo, teléfono, contraseña, y las visitas que solicitan. Esto es lo que se hace para protegerlos.

## Datos que guarda la app en el dispositivo

| Dato | Dónde | Detalle |
|---|---|---|
| Token de sesión (JWT) | `SecureStore` | Almacenamiento cifrado del sistema (Keystore en Android). Se borra al cerrar sesión. |
| Última lista de "Mis visitas" | `SecureStore` | Solo id, fecha, hora, motivo, estado y departamento. Opción `WHEN_UNLOCKED_THIS_DEVICE_ONLY`: solo con el teléfono desbloqueado y sin copiarse a otro dispositivo. Guarda el titular (derivado del token) para no mostrarla a otra cuenta. Se borra al cerrar sesión. |
| Último código QR válido | `SecureStore` | Se guarda solo si es válido y no ha vencido; se descarta si venció o si el reloj del teléfono se retrocedió. Se borra al cerrar sesión. |
| Festivos de México | `SecureStore` | Datos públicos, sin información personal. |
| Aviso de notificaciones visto y token push | `SecureStore` | Solo preferencias y un identificador de notificaciones. |

## Lo que **no** se guarda

- La contraseña **nunca** se almacena: se manda una vez en el login y se descarta.
- El token JWT no se copia a cachés ni a colas internas; cada petición lo lee de `SecureStore` al ejecutarse.
- En la consulta por correo (lookup), el desafío, el secreto del navegador y el token de acceso viven **solo en memoria** y expiran (15 minutos por defecto).

## Protección en tránsito

- Toda la comunicación usa HTTPS (`https://kairos-api.duckdns.org`).
- Las rutas con datos del visitante exigen `Authorization: Bearer <token>`.
- La app valida la fecha de expiración del token antes de usarlo y trata un 401 como sesión expirada.
- La app no habla con la base de datos; solo con la API.

## Cierre de sesión seguro

Al cerrar sesión (o al expirar), la app borra el token, el historial guardado y el QR guardado, elimina el token de notificaciones y avisa al servidor. Si algún borrado falla, lo informa para reintentar. Esto evita dejar visitas de una persona en el teléfono de otra (cubierto por `CierreSesionSeguro.test.ts`).

## Validación de datos

- **Formularios:** correo con formato válido, contraseña de al menos 8 caracteres, teléfono de 10 dígitos, fechas reales y motivo con letras (`validators.ts`).
- **Respuestas del servidor y cachés:** cada dato leído se valida antes de usarse; si algo no cuadra, se ignora.
- **Identificadores:** los ids de visita se validan como enteros positivos y se codifican (`encodeURIComponent`) en la URL.

## Control de abusos

El servidor limita intentos (respuesta 429) en login, registro, solicitud de visitas y verificación de código. La app muestra "Demasiados intentos. Inténtalo más tarde." La limpieza diaria de las tablas de lookup elimina desafíos y sesiones vencidos.

## Secretos y repositorio

- `.env` está en `.gitignore`; solo se sube `.env.example` con la URL pública de la API.
- No hay contraseñas, llaves ni tokens en el código.
- La URL de la API en builds se configura como variable de EAS.

## Limitaciones conocidas

- La caché local depende del cifrado del sistema operativo; un teléfono con root podría exponerla.
- El token se invalida al expirar o al cerrar sesión, pero no hay cierre automático por inactividad.
