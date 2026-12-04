import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import BotonVolver from "../../components/BotonVolver";
import FooterInstitucional from "../../components/FooterInstitucional";
import {
  DetalleVisita,
  SesionExpiradaError,
  VisitaNoEncontradaError,
  VisitasService,
} from "../../services/VisitasService";

const bannerImg = require("../../assets/images/banner.jpg");

const ESTADO_CONFIG: Record<
  string,
  { bg: string; text: string; label: string }
> = {
  aprobada: { bg: "#D1FAE5", text: "#065F46", label: "Aprobada" },
  pendiente: { bg: "#FEF3C7", text: "#92400E", label: "Pendiente" },
  rechazada: { bg: "#FEE2E2", text: "#991B1B", label: "Rechazada" },
  cancelada: { bg: "#FEE2E2", text: "#991B1B", label: "Cancelada" },
  finalizada: { bg: "#E0E7FF", text: "#3730A3", label: "Finalizada" },
};

const ESTADO_DEFAULT = { bg: "#F3F4F6", text: "#374151", label: "Estado desconocido" };

function formatearFecha(fechaISO: string): string {
  const [anio, mes, dia] = fechaISO.split("T")[0].split("-");
  return `${dia}/${mes}/${anio}`;
}

function formatearHora(hora: string): string {
  return hora.slice(0, 5);
}

type CampoInfoProps = {
  label: string;
  value: string;
};

function CampoInfo({ label, value }: CampoInfoProps) {
  return (
    <View style={styles.campo}>
      <Text style={styles.campoLabel}>{label}</Text>
      <Text style={styles.campoValue}>{value}</Text>
    </View>
  );
}

export default function DetalleVisitaScreen() {
  const { id } = useLocalSearchParams<{ id?: string | string[] }>();
  const router = useRouter();
  const [visita, setVisita] = useState<DetalleVisita | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cancelando, setCancelando] = useState(false);

  const cargarDetalle = useCallback(async () => {
    if (typeof id !== "string") {
      setError("El identificador de la visita no es válido.");
      setCargando(false);
      return;
    }
    setCargando(true);
    setError(null);
    setVisita(null);
    try {
      const detalle = await VisitasService.obtenerDetalleVisita(id);
      setVisita(detalle);
    } catch (err) {
      if (err instanceof SesionExpiradaError) {
        Alert.alert("Sesión expirada", err.message);
        router.replace("/");
        return;
      }
      if (err instanceof VisitaNoEncontradaError) {
        Alert.alert("Visita no encontrada", err.message);
        router.back();
        return;
      }
      setError(
        err instanceof Error ? err.message : "No fue posible cargar los detalles de la visita. Inténtalo de nuevo."
      );
    } finally {
      setCargando(false);
    }
  }, [id, router]);

  useEffect(() => {
    let activo = true;
    void Promise.resolve().then(() => {
      if (activo) return cargarDetalle();
    });
    return () => { activo = false; };
  }, [cargarDetalle]);

  const confirmarCancelacion = () => {
    Alert.alert(
      "Cancelar visita",
      "¿Estás seguro de que deseas cancelar esta visita? Esta acción no se puede deshacer.",
      [
        { text: "No", style: "cancel" },
        {
          text: "Sí, cancelar",
          style: "destructive",
          onPress: ejecutarCancelacion,
        },
      ],
    );
  };

  const ejecutarCancelacion = async () => {
    if (typeof id !== "string") return;
    setCancelando(true);
    try {
      await VisitasService.cancelarVisita(id);
      setVisita((prev) => prev ? { ...prev, estado: "cancelada" } : prev);
      Alert.alert("Visita cancelada", "Tu visita ha sido cancelada exitosamente.");
    } catch (err) {
      if (err instanceof SesionExpiradaError) {
        Alert.alert("Sesión expirada", err.message);
        router.replace("/");
        return;
      }
      Alert.alert(
        "Error",
        err instanceof Error
          ? err.message
          : "No se pudo cancelar la visita. Inténtalo de nuevo.",
      );
    } finally {
      setCancelando(false);
    }
  };

  const renderBanner = () => (
    <>
      <Image source={bannerImg} style={styles.banner} resizeMode="contain" />
      <View style={styles.divider} />
      <BotonVolver destino="/mis-visitas" />
    </>
  );

  if (cargando) {
    return (
      <View style={styles.root}>
        {renderBanner()}
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#00796B" />
        </View>
        <FooterInstitucional />
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.root}>
        {renderBanner()}
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>{error}</Text>
          <Pressable style={styles.retryButton} onPress={cargarDetalle}>
            <Text style={styles.retryButtonText}>Reintentar</Text>
          </Pressable>
        </View>
        <FooterInstitucional />
      </View>
    );
  }

  if (!visita) return null;

  const config = ESTADO_CONFIG[visita.estado] ?? ESTADO_DEFAULT;

  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {renderBanner()}

        <View style={styles.content}>
          <Text style={styles.title}>Detalle de visita</Text>

          <View style={styles.badgeContainer}>
            <View style={[styles.badge, { backgroundColor: config.bg }]}>
              <Text style={[styles.badgeText, { color: config.text }]}>
                {config.label}
              </Text>
            </View>
          </View>

          <CampoInfo label="Persona a visitar" value={visita.departamento?.nombre ?? "Departamento sin especificar"} />
          <CampoInfo label="Fecha" value={formatearFecha(visita.fecha)} />
          <CampoInfo label="Hora" value={formatearHora(visita.hora_inicio)} />
          <CampoInfo
            label="Motivo"
            value={visita.motivo || "Sin motivo especificado"}
          />

          {visita.estado === "aprobada" && (
            <Pressable style={styles.qrButton} onPress={() => router.push({
              pathname: "/codigo-qr", params: { id: String(visita.id) },
            })}>
              <Text style={styles.qrButtonText}>Ver codigo QR</Text>
            </Pressable>
          )}

          {visita.estado === "pendiente" && (
            <Pressable
              style={[styles.cancelButton, cancelando && styles.cancelButtonDisabled]}
              onPress={confirmarCancelacion}
              disabled={cancelando}
            >
              {cancelando ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={styles.cancelButtonText}>Cancelar visita</Text>
              )}
            </Pressable>
          )}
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
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 4,
  },
  headerBtn: {
    width: 36,
    height: 36,
    justifyContent: "center",
    alignItems: "center",
  },
  headerBtnText: {
    fontSize: 22,
    color: "#1A1A1A",
  },
  headerSpacer: { flex: 1 },
  scrollContent: {
    flexGrow: 1,
  },
  content: {
    paddingHorizontal: 24,
    paddingTop: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: "700",
    color: "#00796B",
    textAlign: "center",
  },
  badgeContainer: {
    alignItems: "center",
    marginTop: 12,
    marginBottom: 16,
  },
  badge: {
    paddingHorizontal: 20,
    paddingVertical: 6,
    borderRadius: 16,
  },
  badgeText: {
    fontSize: 13,
    fontWeight: "600",
  },
  campo: {
    paddingVertical: 10,
  },
  campoLabel: {
    fontSize: 12,
    color: "#9CA3AF",
    marginBottom: 2,
  },
  campoValue: {
    fontSize: 16,
    fontWeight: "500",
    color: "#1A1A1A",
  },
  qrButton: {
    backgroundColor: "#00796B",
    paddingVertical: 14,
    borderRadius: 24,
    alignItems: "center",
    marginTop: 20,
  },
  qrButtonText: {
    color: "#FFFFFF",
    fontWeight: "700",
    fontSize: 16,
  },
  cancelButton: {
    backgroundColor: "#DC2626",
    paddingVertical: 14,
    borderRadius: 24,
    alignItems: "center",
    marginTop: 20,
  },
  cancelButtonDisabled: {
    opacity: 0.6,
  },
  cancelButtonText: {
    color: "#FFFFFF",
    fontWeight: "700",
    fontSize: 16,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  errorContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 24,
    gap: 16,
  },
  errorText: {
    fontSize: 15,
    color: "#991B1B",
    textAlign: "center",
  },
  retryButton: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 24,
    backgroundColor: "#00796B",
  },
  retryButtonText: {
    color: "#FFFFFF",
    fontWeight: "700",
    fontSize: 15,
  },
  footerSpacer: {
    flex: 1,
    minHeight: 40,
  },
});
