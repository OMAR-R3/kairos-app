import { Stack } from "expo-router";
import useNotificationNavigation from "../hooks/useNotificationNavigation";

export default function RootLayout() {
  useNotificationNavigation();

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="inicio" />
      <Stack.Screen name="crear-cuenta" />
      <Stack.Screen name="solicitar-visita" />
      <Stack.Screen name="confirmacion" />
      <Stack.Screen name="consultar-historial" />
      <Stack.Screen name="mis-visitas" />
      <Stack.Screen name="detalle-visita/[id]" />
      <Stack.Screen name="codigo-qr" />
    </Stack>
  );
}
