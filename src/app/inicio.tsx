import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  AppState,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import FooterInstitucional from "../components/FooterInstitucional";
import { VisitasService } from "../services/VisitasService";
import AvisoNotificaciones from "../components/AvisoNotificaciones";
import BannerPermisoDenegado from "../components/BannerPermisoDenegado";
import usePermisoNotificaciones from "../hooks/usePermisoNotificaciones";

const bannerImg = require("../assets/images/banner.jpg");

export default function InicioScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [qrGuardado, setQRGuardado] = useState<number | null>(null);
  const notificaciones = usePermisoNotificaciones();

  useFocusEffect(useCallback(() => {
    let activo = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const actualizar = async () => {
      const qr = await VisitasService.obtenerQRGuardado();
      if (!activo) return;
      setQRGuardado(qr?.visita_id ?? null);
      clearTimeout(timer);
      if (qr) timer = setTimeout(() => void actualizar(), Math.min(2147483647, Math.max(1, Date.parse(qr.vigente_hasta) + 1 - Date.now())));
    };
    void actualizar();
    const listener = AppState.addEventListener("change", state => {
      if (state === "active") void actualizar();
    });
    return () => { activo = false; clearTimeout(timer); listener.remove(); };
  }, []));

  const handleLogout = async () => {
    setLoading(true);
    setQRGuardado(null);
    try {
      await VisitasService.logout();
      router.replace("/");
    } catch {
      Alert.alert("No se pudo cerrar la sesión", "Inténtalo de nuevo.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <Image source={bannerImg} style={styles.banner} resizeMode="contain" />
        <View style={styles.divider} />

        <View style={styles.content}>
          <AvisoNotificaciones
            visible={notificaciones.mostrarAviso && !loading}
            onAceptar={notificaciones.aceptar}
            onCancelar={notificaciones.cancelar}
          />
          <BannerPermisoDenegado visible={notificaciones.permisoDenegado} />

          <Text style={styles.title}>Hola, visitante</Text>
          <Text style={styles.subtitle}>Que deseas hacer hoy?</Text>

          <Pressable style={styles.card} onPress={() => router.push("/solicitar-visita")}>
            <Text style={styles.cardTitle}>Solicitar visita</Text>
            <Text style={styles.cardSubtitle}>Agenda tu proxima visita</Text>
          </Pressable>

          <Pressable style={styles.card} onPress={() => router.push("/mis-visitas")}>
            <Text style={styles.cardTitle}>Mis visitas</Text>
            <Text style={styles.cardSubtitle}>Consulta tu historial y estado</Text>
          </Pressable>

          {!loading && qrGuardado !== null && (
            <Pressable
              style={styles.card}
              onPress={() => router.push({ pathname: "/codigo-qr", params: { id: String(qrGuardado) } })}
            >
              <Text style={styles.cardTitle}>Ver último QR guardado</Text>
              <Text style={styles.cardSubtitle}>Accede a tu código QR vigente</Text>
            </Pressable>
          )}

          <View style={styles.spacer} />

          <Pressable
            onPress={handleLogout}
            disabled={loading}
            style={[styles.logoutButton, loading && styles.logoutDisabled]}
          >
            {loading ? (
              <ActivityIndicator color="#DC2626" />
            ) : (
              <Text style={styles.logoutText}>Cerrar sesión</Text>
            )}
          </Pressable>
        </View>

        <View style={styles.footerSpacer} />
        <FooterInstitucional />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  scrollContent: {
    flexGrow: 1,
  },
  banner: {
    width: "100%",
    height: 60,
    marginTop: Platform.OS === "ios" ? 50 : 30,
  },
  divider: {
    height: 2,
    backgroundColor: "#00796B",
    marginHorizontal: 16,
    marginTop: 4,
  },
  content: {
    flex: 1,
    paddingHorizontal: 24,
    marginTop: 32,
    gap: 12,
  },
  title: {
    fontSize: 24,
    fontWeight: "700",
    color: "#00796B",
    textAlign: "center",
    marginBottom: 0,
  },
  subtitle: {
    fontSize: 14,
    color: "#666666",
    textAlign: "center",
    marginBottom: 12,
  },
  card: {
    backgroundColor: "#F5F5F5",
    borderRadius: 12,
    paddingVertical: 18,
    paddingHorizontal: 20,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1A1A1A",
  },
  cardSubtitle: {
    fontSize: 13,
    color: "#666666",
    marginTop: 4,
  },
  spacer: { flex: 1, minHeight: 20 },
  logoutButton: {
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#DC2626",
    marginBottom: 16,
  },
  logoutDisabled: { opacity: 0.6 },
  logoutText: { color: "#DC2626", fontWeight: "700", fontSize: 15 },
  footerSpacer: {
    flex: 1,
    minHeight: 40,
  },
});
