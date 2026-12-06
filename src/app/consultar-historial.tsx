import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Campo from "../components/Campo";
import FooterInstitucional from "../components/FooterInstitucional";
import {
  LookupService,
  SesionLookupExpiradaError,
} from "../services/LookupService";
import type { Visita } from "../services/VisitasService";

const bannerImg = require("../assets/images/banner.jpg");

type Paso = "correo" | "codigo" | "historial";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const ESTADO_CONFIG: Record<
  string,
  { bg: string; text: string; border: string; label: string }
> = {
  aprobada: {
    bg: "#D1FAE5",
    text: "#065F46",
    border: "#10B981",
    label: "Aprobada",
  },
  pendiente: {
    bg: "#FEF3C7",
    text: "#92400E",
    border: "#F59E0B",
    label: "Pendiente",
  },
  rechazada: {
    bg: "#FEE2E2",
    text: "#991B1B",
    border: "#EF4444",
    label: "Rechazada",
  },
  cancelada: {
    bg: "#FEE2E2",
    text: "#991B1B",
    border: "#EF4444",
    label: "Cancelada",
  },
  finalizada: {
    bg: "#E0E7FF",
    text: "#3730A3",
    border: "#6366F1",
    label: "Finalizada",
  },
};

const ESTADO_DEFAULT = {
  bg: "#F3F4F6",
  text: "#374151",
  border: "#9CA3AF",
  label: "Estado desconocido",
};

function formatearFecha(fechaISO: string): string {
  const [anio, mes, dia] = fechaISO.split("T")[0].split("-");
  return `${dia}/${mes}/${anio}`;
}

function formatearTiempo(segundos: number): string {
  const min = Math.floor(segundos / 60);
  const seg = segundos % 60;
  return `${min}:${String(seg).padStart(2, "0")}`;
}

function VisitaCard({ visita }: { visita: Visita }) {
  const config = ESTADO_CONFIG[visita.estado] ?? ESTADO_DEFAULT;
  const depto = visita.departamento?.nombre ?? "Departamento sin especificar";

  return (
    <View style={[styles.card, { borderLeftColor: config.border }]}>
      <Text style={styles.departamento}>{depto}</Text>
      <Text style={styles.fecha}>{formatearFecha(visita.fecha)}</Text>
      <Text style={styles.hora}>{visita.hora_inicio}</Text>
      {visita.motivo ? (
        <Text style={styles.motivo}>{visita.motivo}</Text>
      ) : null}
      <View style={[styles.badge, { backgroundColor: config.bg }]}>
        <Text style={[styles.badgeText, { color: config.text }]}>
          {config.label}
        </Text>
      </View>
    </View>
  );
}

function ListaVacia() {
  return (
    <View style={styles.emptyContainer}>
      <Text style={styles.emptyText}>
        No se encontraron visitas para este correo.
      </Text>
    </View>
  );
}

function Header({
  title,
  subtitle,
  onBack,
}: {
  title: string;
  subtitle: string;
  onBack: () => void;
}) {
  return (
    <>
      <Image source={bannerImg} style={styles.banner} resizeMode="contain" />
      <View style={styles.divider} />
      <View style={styles.headerRow}>
        <Pressable onPress={onBack} style={styles.headerBtn}>
          <Text style={styles.headerBtnText}>←</Text>
        </Pressable>
        <View style={styles.headerSpacer} />
      </View>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.subtitle}>{subtitle}</Text>
    </>
  );
}

export default function ConsultarHistorialScreen() {
  const router = useRouter();
  const [paso, setPaso] = useState<Paso>("correo");
  const [correo, setCorreo] = useState("");
  const [codigo, setCodigo] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [visitas, setVisitas] = useState<Visita[]>([]);
  const [tiempoRestante, setTiempoRestante] = useState(0);
  const [reenviando, setReenviando] = useState(false);

  useEffect(() => {
    LookupService.limpiar();
  }, []);

  useEffect(() => {
    if (paso !== "historial") return;
    const tick = () => {
      const restante = LookupService.tiempoRestante();
      setTiempoRestante(restante);
      if (restante <= 0) {
        LookupService.limpiar();
        setPaso("correo");
        setCodigo("");
        setVisitas([]);
        Alert.alert(
          "Sesión expirada",
          "Tu sesión de consulta expiró. Solicita un nuevo código.",
        );
      }
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [paso]);

  const handleSolicitarCodigo = async () => {
    const correoNorm = correo.trim().toLowerCase();
    if (!correoNorm) {
      setError("Ingresa tu correo electrónico.");
      return;
    }
    if (!EMAIL_REGEX.test(correoNorm)) {
      setError("El correo no tiene un formato válido.");
      return;
    }

    setLoading(true);
    setError(null);
    try {
      await LookupService.solicitarCodigo(correoNorm);
      setCorreo(correoNorm);
      setCodigo("");
      setPaso("codigo");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudo enviar el código. Inténtalo de nuevo.",
      );
    } finally {
      setLoading(false);
    }
  };

  const handleVerificarCodigo = async () => {
    const codigoLimpio = codigo.trim();
    if (!codigoLimpio) {
      setError("Ingresa el código de verificación.");
      return;
    }
    if (codigoLimpio.length !== 8 || !/^\d{8}$/.test(codigoLimpio)) {
      setError("El código debe tener 8 dígitos.");
      return;
    }

    setLoading(true);
    setError(null);
    try {
      await LookupService.verificarCodigo(codigoLimpio);
      const historial = await LookupService.obtenerHistorial();
      setVisitas(historial);
      setPaso("historial");
    } catch (err) {
      if (err instanceof SesionLookupExpiradaError) {
        setPaso("correo");
        setCodigo("");
        Alert.alert("Sesión expirada", err.message);
      } else {
        setError(
          err instanceof Error ? err.message : "No se pudo completar la consulta. Inténtalo de nuevo.",
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const handleReenviarCodigo = async () => {
    setReenviando(true);
    setError(null);
    try {
      await LookupService.solicitarCodigo(correo);
      setCodigo("");
      Alert.alert(
        "Código reenviado",
        `Enviamos un nuevo código a ${correo}`,
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudo reenviar el código. Inténtalo de nuevo.",
      );
    } finally {
      setReenviando(false);
    }
  };

  const handleCerrarConsulta = async () => {
    setLoading(true);
    try {
      await LookupService.cerrarSesion();
    } finally {
      setLoading(false);
      router.back();
    }
  };

  const handleVolver = () => {
    LookupService.limpiar();
    router.back();
  };

  const handleCambiarCorreo = () => {
    LookupService.limpiar();
    setCodigo("");
    setError(null);
    setPaso("correo");
  };

  // ── Paso 1: Correo ─────────────────────────────────────────────────
  if (paso === "correo") {
    return (
      <View style={styles.root}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.scrollContent}
        >
          <Header
            title="Consultar historial"
            subtitle="Ingresa tu correo para recibir un código de verificación"
            onBack={handleVolver}
          />

          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : undefined}
            style={styles.formWrapper}
          >
            <View style={styles.formContainer}>
              <Campo
                label="Correo electrónico"
                value={correo}
                onChangeText={(t) => {
                  setCorreo(t);
                  if (error) setError(null);
                }}
                keyboardType="email-address"
                placeholder="tu@correo.com"
              />

              {error ? <Text style={styles.errorText}>{error}</Text> : null}

              <Pressable
                onPress={handleSolicitarCodigo}
                disabled={loading}
                style={[styles.button, loading && styles.buttonDisabled]}
              >
                {loading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.buttonText}>Enviar código</Text>
                )}
              </Pressable>

              <Pressable onPress={handleVolver} style={styles.linkButton}>
                <Text style={styles.linkText}>Volver al inicio</Text>
              </Pressable>
            </View>
          </KeyboardAvoidingView>

          <View style={styles.footerSpacer} />
          <FooterInstitucional />
        </ScrollView>
      </View>
    );
  }

  // ── Paso 2: Código de verificación ──────────────────────────────────
  if (paso === "codigo") {
    return (
      <View style={styles.root}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.scrollContent}
        >
          <Header
            title="Código de verificación"
            subtitle={`Enviamos un código de 8 dígitos a ${correo}`}
            onBack={handleCambiarCorreo}
          />

          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : undefined}
            style={styles.formWrapper}
          >
            <View style={styles.formContainer}>
              <Campo
                label="Código de verificación"
                value={codigo}
                onChangeText={(t) => {
                  setCodigo(t.replace(/\D/g, ""));
                  if (error) setError(null);
                }}
                keyboardType="number-pad"
                maxLength={8}
                placeholder="12345678"
              />

              {error ? <Text style={styles.errorText}>{error}</Text> : null}

              <Pressable
                onPress={handleVerificarCodigo}
                disabled={loading}
                style={[styles.button, loading && styles.buttonDisabled]}
              >
                {loading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.buttonText}>Verificar código</Text>
                )}
              </Pressable>

              <Pressable
                onPress={handleReenviarCodigo}
                disabled={reenviando || loading}
                style={styles.linkButton}
              >
                {reenviando ? (
                  <ActivityIndicator size="small" color="#00796B" />
                ) : (
                  <Text style={styles.linkText}>Reenviar código</Text>
                )}
              </Pressable>

              <Pressable
                onPress={handleCambiarCorreo}
                disabled={loading}
                style={styles.linkButton}
              >
                <Text style={styles.linkTextSecondary}>Cambiar correo</Text>
              </Pressable>
            </View>
          </KeyboardAvoidingView>

          <View style={styles.footerSpacer} />
          <FooterInstitucional />
        </ScrollView>
      </View>
    );
  }

  // ── Paso 3: Historial ───────────────────────────────────────────────
  return (
    <View style={styles.root}>
      <FlatList
        data={visitas}
        keyExtractor={(item) => String(item.id)}
        ListHeaderComponent={
          <>
            <Header
              title="Tu historial"
              subtitle={`Visitas de ${correo}`}
              onBack={handleCerrarConsulta}
            />
            <View style={styles.timerWrapper}>
              <View
                style={[
                  styles.timerBadge,
                  tiempoRestante < 60 && styles.timerBadgeUrgent,
                ]}
              >
                <Text
                  style={[
                    styles.timerText,
                    tiempoRestante < 60 && styles.timerTextUrgent,
                  ]}
                >
                  Tiempo restante: {formatearTiempo(tiempoRestante)}
                </Text>
              </View>
            </View>
          </>
        }
        renderItem={({ item }) => (
          <View style={styles.cardWrapper}>
            <VisitaCard visita={item} />
          </View>
        )}
        ListEmptyComponent={ListaVacia}
        ListFooterComponent={
          <>
            <View style={styles.closeWrapper}>
              <Pressable
                onPress={handleCerrarConsulta}
                disabled={loading}
                style={[styles.closeButton, loading && styles.buttonDisabled]}
              >
                {loading ? (
                  <ActivityIndicator color="#DC2626" />
                ) : (
                  <Text style={styles.closeButtonText}>Cerrar consulta</Text>
                )}
              </Pressable>
            </View>
            <View style={styles.footerSpacer} />
            <FooterInstitucional />
          </>
        }
        contentContainerStyle={visitas.length === 0 ? styles.emptyList : styles.list}
        showsVerticalScrollIndicator={false}
      />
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
  title: {
    fontSize: 24,
    fontWeight: "700",
    color: "#00796B",
    textAlign: "center",
    marginTop: 8,
  },
  subtitle: {
    fontSize: 13,
    color: "#666666",
    textAlign: "center",
    marginTop: 4,
    marginBottom: 16,
  },
  formWrapper: {
    flex: 1,
    paddingHorizontal: 24,
  },
  formContainer: {
    gap: 14,
  },
  button: {
    paddingVertical: 14,
    borderRadius: 24,
    alignItems: "center",
    backgroundColor: "#00796B",
    marginTop: 8,
  },
  buttonDisabled: { opacity: 0.6 },
  buttonText: { color: "#FFFFFF", fontWeight: "700", fontSize: 16 },
  linkButton: {
    alignItems: "center",
    paddingVertical: 8,
  },
  linkText: {
    color: "#00796B",
    fontWeight: "600",
    fontSize: 14,
  },
  linkTextSecondary: {
    color: "#666666",
    fontWeight: "500",
    fontSize: 14,
  },
  errorText: {
    color: "#C62828",
    fontSize: 13,
    textAlign: "center",
  },
  timerWrapper: {
    alignItems: "center",
    marginBottom: 12,
  },
  timerBadge: {
    backgroundColor: "#FEF3C7",
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 16,
  },
  timerBadgeUrgent: {
    backgroundColor: "#FEE2E2",
  },
  timerText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#92400E",
  },
  timerTextUrgent: {
    color: "#991B1B",
  },
  list: {
    paddingBottom: 0,
  },
  emptyList: {
    flexGrow: 1,
  },
  cardWrapper: {
    paddingHorizontal: 24,
    marginBottom: 12,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    borderLeftWidth: 4,
    padding: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  departamento: {
    fontSize: 15,
    fontWeight: "700",
    color: "#1A1A1A",
  },
  fecha: {
    fontSize: 13,
    color: "#666666",
    marginTop: 4,
  },
  hora: {
    fontSize: 13,
    color: "#666666",
    marginTop: 2,
  },
  motivo: {
    fontSize: 13,
    color: "#999999",
    marginTop: 2,
  },
  badge: {
    alignSelf: "flex-start",
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    marginTop: 8,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: "600",
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 40,
  },
  emptyText: {
    fontSize: 15,
    color: "#999999",
    textAlign: "center",
  },
  closeWrapper: {
    paddingHorizontal: 24,
    marginTop: 8,
  },
  closeButton: {
    paddingVertical: 14,
    borderRadius: 24,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#DC2626",
  },
  closeButtonText: {
    color: "#DC2626",
    fontWeight: "700",
    fontSize: 15,
  },
  footerSpacer: {
    flex: 1,
    minHeight: 40,
  },
});
