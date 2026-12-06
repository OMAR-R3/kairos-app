import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Alert, AppState, Image, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import QRCode from "react-native-qrcode-svg";
import BotonVolver from "../components/BotonVolver";
import FooterInstitucional from "../components/FooterInstitucional";
import { CodigoQR, ErrorConexion, esIdVisitaValido, SesionExpiradaError, VisitasService } from "../services/VisitasService";

const bannerImg = require("../assets/images/banner.jpg");

export type EstadoQR = "valido" | "expirado" | "usado" | "anticipado";

type EstadoConfig = {
  bg: string;
  text: string;
  label: string;
  mensaje: string;
  icono: string;
  overlay: string;
};

const ESTADO_QR_CONFIG: Record<EstadoQR, EstadoConfig> = {
  anticipado: { bg: "#FEF3C7", text: "#92400E", label: "Aún no vigente", mensaje: "El código estará disponible a partir de la fecha y hora de inicio de su vigencia.", icono: "⎘", overlay: "Aún no vigente" },
  valido: {
    bg: "#D1FAE5",
    text: "#065F46",
    label: "Válido",
    mensaje: "Muestra este codigo en la caseta de vigilancia",
    icono: "✓",
    overlay: "",
  },
  expirado: {
    bg: "#FEE2E2",
    text: "#991B1B",
    label: "Expirado",
    mensaje: "Este código ya no es válido. Solicita una nueva visita.",
    icono: "✕",
    overlay: "Código expirado",
  },
  usado: {
    bg: "#E0E7FF",
    text: "#3730A3",
    label: "Utilizado",
    mensaje: "Este código ya fue utilizado para ingresar.",
    icono: "⎘",
    overlay: "Código utilizado",
  },
};


export default function CodigoQrScreen() {
  const { id } = useLocalSearchParams<{ id?: string | string[] }>();
  const router = useRouter();
  const [datos, setDatos] = useState<CodigoQR | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [comprobacionGuardada, setComprobacionGuardada] = useState<number | null>(null);
  const [ahora, setAhora] = useState(() => Date.now());
  const [bloqueado, setBloqueado] = useState(false);
  const control = useRef<AbortController | null>(null);
  const enfocado = useRef(false);
  const ultimaConsulta = useRef(0);
  const pendiente = useRef(false);
  const vigenteId = esIdVisitaValido(id);

  const cargar = useCallback(async () => {
    if (!enfocado.current || AppState.currentState === "background" || control.current) return;
    if (!esIdVisitaValido(id)) {
      setDatos(null); setError("El identificador de la visita no es válido."); setCargando(false);
      return;
    }
    if (Date.now() - ultimaConsulta.current < 30000) { pendiente.current = true; setBloqueado(true); return; }
    pendiente.current = false;
    ultimaConsulta.current = Date.now();
    setBloqueado(true);
    const solicitud = new AbortController();
    const generacion = VisitasService.generacionSesionPush();
    control.current = solicitud;
    setDatos(null); setComprobacionGuardada(null); setError(null); setCargando(true);
    let agotoTiempo = false;
    const timeout = setTimeout(() => { agotoTiempo = true; solicitud.abort(); }, 15000);
    try {
      const qr = await VisitasService.obtenerQR(id, solicitud.signal);
      if (control.current !== solicitud || !enfocado.current || generacion !== VisitasService.generacionSesionPush()) return;
      setAhora(Date.now()); setDatos(qr);
    } catch (err) {
      if (control.current !== solicitud || !enfocado.current ||
          (generacion !== VisitasService.generacionSesionPush() && !(err instanceof SesionExpiradaError))) return;
      if (err instanceof ErrorConexion || (agotoTiempo && err instanceof Error && err.name === "AbortError")) {
        const guardado = await VisitasService.obtenerQRGuardado(id);
        if (control.current !== solicitud || !enfocado.current || generacion !== VisitasService.generacionSesionPush()) return;
        if (guardado) {
          setAhora(Date.now()); setDatos(guardado);
          setComprobacionGuardada(guardado.ultima_comprobacion);
          return;
        }
      }
      if (err instanceof SesionExpiradaError) {
        Alert.alert("Sesión expirada", err.message);
        router.replace("/");
      } else {
        setError(agotoTiempo ? "La consulta tardó demasiado y no hay un código QR guardado. Inténtalo de nuevo." : err instanceof Error ? err.message : "No se pudo obtener el código QR. Inténtalo de nuevo.");
      }
    } finally {
      clearTimeout(timeout);
      if (control.current === solicitud) { control.current = null; setCargando(false); }
    }
  }, [id, router]);

  useFocusEffect(useCallback(() => {
    enfocado.current = true;
    void cargar();
    const listener = AppState.addEventListener("change", state => {
      setDatos(null);
      if (state === "active") { setAhora(Date.now()); void cargar(); }
      else { control.current?.abort(); control.current = null; }
    });
    return () => {
      enfocado.current = false;
      pendiente.current = false;
      control.current?.abort(); control.current = null;
      setDatos(null);
      listener.remove();
    };
  }, [cargar]));

  useEffect(() => {
    if (!bloqueado) return;
    const timer = setTimeout(() => { setBloqueado(false); if (enfocado.current && pendiente.current) void cargar(); }, Math.max(0, ultimaConsulta.current + 30000 - Date.now()));
    return () => clearTimeout(timer);
  }, [bloqueado, cargando, cargar]);

  useEffect(() => {
    if (!datos || datos.estado_qr !== "valido") return;
    const limite = Date.now() < Date.parse(datos.vigente_desde) ? Date.parse(datos.vigente_desde) : Date.parse(datos.vigente_hasta) + 1;
    if (limite <= Date.now()) return;
    const timer = setTimeout(() => {
      setAhora(Date.now());
      if (Date.now() > Date.parse(datos.vigente_hasta)) setDatos(prev => prev ? { ...prev, qr: null } : null);
    }, Math.min(limite - Date.now(), 2147483647));
    return () => clearTimeout(timer);
  }, [datos, ahora]);

  let estado: EstadoQR = datos?.estado_qr ?? "anticipado";
  if (datos && estado === "valido") {
    if (ahora > Date.parse(datos.vigente_hasta)) estado = "expirado";
    else if (ahora < Date.parse(datos.vigente_desde)) estado = "anticipado";
  }
  const config = ESTADO_QR_CONFIG[estado];
  const qrDeshabilitado = estado !== "valido";

  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Image source={bannerImg} style={styles.banner} resizeMode="contain" />
        <View style={styles.divider} />
        <BotonVolver onPress={() => {
          if (router.canGoBack()) router.back();
          else if (esIdVisitaValido(id)) router.replace({ pathname: "/detalle-visita/[id]", params: { id } });
          else router.replace("/mis-visitas");
        }} />

        <View style={styles.content}>
          <Text style={styles.title}>Tu codigo de acceso</Text>

          {cargando && <ActivityIndicator style={styles.loading} size="large" color="#00796B" />}
          {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}

          {datos && !cargando && !error && <>
            {comprobacionGuardada !== null && <>
              <Text accessibilityRole="alert" style={styles.subtitle}>Sin conexión · QR no verificado</Text>
              <Text style={styles.subtitle}>Última comprobación: {new Date(comprobacionGuardada).toLocaleString("es-MX", { timeZone: "America/Mexico_City" })} (hora de la Ciudad de México). Puede haber sido utilizado desde entonces.</Text>
            </>}
            <Text style={styles.subtitle}>{config.mensaje}</Text>

            <View style={styles.badgeContainer}>
              <View style={[styles.badge, { backgroundColor: config.bg }]}>
                <Text style={[styles.badgeText, { color: config.text }]}>
                  {comprobacionGuardada !== null && estado === "valido" ? "No verificado" : `${config.icono} ${config.label}`}
                </Text>
              </View>
            </View>

            <View
              style={[
                styles.qrWrapper,
                qrDeshabilitado && styles.qrDeshabilitado,
              ]}
            >
              {!qrDeshabilitado && datos.qr && <QRCode value={datos.qr} size={200} backgroundColor="#FFFFFF" quietZone={8} />}
              {qrDeshabilitado && (
                <View style={styles.qrOverlay}>
                  <Text style={styles.qrOverlayIcon}>
                    {estado === "expirado" ? "✕" : "✓"}
                  </Text>
                  <Text style={styles.qrOverlayText}>{config.overlay}</Text>
                </View>
              )}
            </View>

            <Text style={styles.folio}>Folio {datos.folio}</Text>

            <Text style={styles.subtitle}>Vigencia: {new Date(datos.vigente_desde).toLocaleString("es-MX", { timeZone: "America/Mexico_City" })} – {new Date(datos.vigente_hasta).toLocaleString("es-MX", { timeZone: "America/Mexico_City" })} (hora de Ciudad de México)</Text>
          </>}

          {vigenteId && <Pressable accessibilityRole="button" accessibilityLabel={error ? "Reintentar" : "Actualizar estado"} disabled={cargando || bloqueado} style={[styles.volverButton, (cargando || bloqueado) && styles.disabled]} onPress={() => void cargar()}>
            <Text style={styles.volverButtonText}>{error ? "Reintentar" : "Actualizar estado"}</Text>
          </Pressable>}

          {bloqueado && !cargando && <Text style={styles.subtitle}>Podrás actualizar nuevamente en unos segundos.</Text>}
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
  content: {
    paddingHorizontal: 24,
    alignItems: "center",
  },
  loading: { marginVertical: 48 },
  error: { color: "#991B1B", textAlign: "center", marginVertical: 24 },
  title: {
    fontSize: 24,
    fontWeight: "700",
    color: "#00796B",
    textAlign: "center",
    marginTop: 16,
  },
  subtitle: {
    fontSize: 13,
    color: "#666666",
    marginTop: 8,
    textAlign: "center",
    paddingHorizontal: 16,
  },
  qrWrapper: {
    width: 232,
    height: 232,
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    marginTop: 20,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  qrDeshabilitado: {
    opacity: 0.35,
  },
  qrOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0, 0, 0, 0.6)",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  qrOverlayIcon: {
    color: "#FFFFFF",
    fontSize: 32,
    fontWeight: "700",
  },
  qrOverlayText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
  },
  badgeContainer: {
    alignItems: "center",
    marginTop: 12,
  },
  badge: {
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 16,
  },
  badgeText: {
    fontSize: 13,
    fontWeight: "600",
  },
  folio: {
    fontSize: 14,
    color: "#666666",
    marginTop: 12,
    textAlign: "center",
  },
  disabled: { opacity: 0.6 },
  volverButton: {
    backgroundColor: "#00796B",
    paddingVertical: 14,
    borderRadius: 24,
    alignItems: "center",
    marginTop: 28,
    alignSelf: "stretch",
  },
  volverButtonText: {
    color: "#FFFFFF",
    fontWeight: "700",
    fontSize: 16,
  },
  footerSpacer: {
    flex: 1,
    minHeight: 40,
  },
});
