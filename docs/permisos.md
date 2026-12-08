# Permisos de la aplicación

## Resumen

La app solo pide **un permiso al usuario**: las notificaciones. Todo lo demás es de acceso normal que no requiere autorización.

| Permiso | Tipo | Para qué | Cuándo se pide |
|---|---|---|---|
| Notificaciones (`POST_NOTIFICATIONS`, Android 13+) | En tiempo de ejecución | Avisar cuando se aprueba o cancela una visita | Después de iniciar sesión, tras un aviso propio de la app |
| Internet | Normal (automático) | Comunicarse con la API y los festivos | No se pide |
| Permisos normales de `expo-notifications` | Normal (los agrega el plugin al compilar) | Mostrar las notificaciones | No se pide |

La app **no usa** cámara, ubicación, contactos, micrófono ni archivos. El código QR se muestra en pantalla, no se escanea.

## Flujo del permiso de notificaciones

1. Al entrar a Inicio, `usePermisoNotificaciones` revisa el estado del permiso.
2. Si aún no se ha decidido, la app muestra su propio aviso (`AvisoNotificaciones`) explicando para qué sirve, con los botones **Activar** y **Ahora no**.
3. Solo al activar se muestra el cuadro del sistema. En Android se crea antes el canal "Visitas" (necesario en Android 13+).
4. Si se concede, se obtiene el token de Expo y se registra en el backend.
5. Si se deniega, se muestra `BannerPermisoDenegado` con el texto "Las notificaciones están desactivadas" y el botón "Activar en Ajustes", y se elimina el token del servidor.
6. La decisión "Ahora no" se recuerda aunque se reinicie la app o cambie de cuenta, para no insistir.
7. Cuando la app vuelve a primer plano se revisa de nuevo, por si el usuario cambió el permiso en ajustes.

## Si el usuario rechaza el permiso

La app sigue funcionando completa: solicitar visitas, ver el historial y el QR. Solo no llegan avisos; el estado de la visita se consulta en "Mis visitas".

## Dónde se configura

- `app.json`: plugin `expo-notifications` (ícono y color) y paquete Android `org.duckdns.kairos.visitas`.
- `google-services.json`: configuración de Firebase para las notificaciones en Android.
- `src/services/NotificacionesService.ts` y `src/hooks/usePermisoNotificaciones.ts`: lógica del permiso.

## Condiciones donde no hay notificaciones

- En un emulador o dispositivo no físico.
- En Expo Go (la app requiere development build o APK).
- En plataformas distintas de Android o iOS.
