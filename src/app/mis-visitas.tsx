import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import type { Href } from "expo-router";
import FooterInstitucional from "../components/FooterInstitucional";
import {
  Departamento,
  ErrorConexion,
  SesionExpiradaError,
  Visita,
  VisitasService,
} from "../services/VisitasService";

const bannerImg = require("../assets/images/banner.jpg");

const ESTADO_CONFIG: Record<
  string,
  { bg: string; text: string; border: string; label: string }
> = {
  aprobada: { bg: "#D1FAE5", text: "#065F46", border: "#10B981", label: "Aprobada" },
  pendiente: { bg: "#FEF3C7", text: "#92400E", border: "#F59E0B", label: "Pendiente" },
  rechazada: { bg: "#FEE2E2", text: "#991B1B", border: "#EF4444", label: "Rechazada" },
  cancelada: { bg: "#FEE2E2", text: "#991B1B", border: "#EF4444", label: "Cancelada" },
  finalizada: { bg: "#E0E7FF", text: "#3730A3", border: "#6366F1", label: "Finalizada" },
};

const ESTADO_DEFAULT = { bg: "#F3F4F6", text: "#374151", border: "#9CA3AF", label: "Estado desconocido" };

function formatearFecha(fechaISO: string): string {
  const [anio, mes, dia] = fechaISO.split("T")[0].split("-");
  return `${dia}/${mes}/${anio}`;
}

function VisitaCard({
  visita,
  departamento,
  onPress,
}: {
  visita: Visita;
  departamento: string;
  onPress: () => void;
}) {
  const config = ESTADO_CONFIG[visita.estado] ?? ESTADO_DEFAULT;

  return (
    <Pressable onPress={onPress}>
      <View style={[styles.card, { borderLeftColor: config.border }]}>
        <Text style={styles.departamento}>{departamento}</Text>
        <Text style={styles.fecha}>{formatearFecha(visita.fecha)}</Text>
        <Text style={styles.hora}>{visita.hora_inicio}</Text>
        {visita.motivo ? <Text style={styles.motivo}>{visita.motivo}</Text> : null}
        <View style={[styles.badge, { backgroundColor: config.bg }]}>
          <Text style={[styles.badgeText, { color: config.text }]}>
            {config.label}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

function AvisoOffline() {
  return (
    <View style={styles.offlineBanner}>
      <Text style={styles.offlineBannerText}>
        Sin conexión — mostrando la última actualización
      </Text>
    </View>
  );
}

function ListaVacia() {
  return (
    <View style={styles.emptyContainer}>
      <Text style={styles.emptyText}>Aún no tienes visitas registradas.</Text>
    </View>
  );
}

function getNombreDepto(visita: Visita, mapa: Record<string, string>): string {
  if (visita.departamento?.nombre) return visita.departamento.nombre;
  return mapa[String(visita.depto_id)] ?? "Departamento sin especificar";
}

export default function MisVisitasScreen() {
  const router = useRouter();
  const [visitas, setVisitas] = useState<Visita[]>([]);
  const [deptos, setDeptos] = useState<Record<string, string>>({});
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);

  const cargarDatos = useCallback(async () => {
    setCargando(true);
    setError(null);
    setOffline(false);
    try {
      const [listaVisitas, listaDepartamentos] = await Promise.all([
        VisitasService.obtenerMisVisitas(),
        VisitasService.obtenerDepartamentos().catch((error: unknown) => {
          if (error instanceof ErrorConexion) return [];
          throw error;
        }),
      ]);

      const mapa: Record<string, string> = {};
      listaDepartamentos.forEach((d: Departamento) => {
        mapa[String(d.id)] = d.nombre;
      });

      setDeptos(mapa);
      setVisitas(listaVisitas);
      setOffline(VisitasService.ultimaConsultaOffline());
    } catch (err) {
      if (err instanceof SesionExpiradaError) {
        Alert.alert("Sesión expirada", err.message);
        router.replace("/");
        return;
      }
      setError(err instanceof Error ? err.message : "No se pudieron cargar las visitas. Inténtalo de nuevo.");
    } finally {
      setCargando(false);
    }
  }, [router]);

  useEffect(() => {
    let activo = true;
    void Promise.resolve().then(() => {
      if (activo) return cargarDatos();
    });
    return () => { activo = false; };
  }, [cargarDatos]);

  const renderHeader = () => (
    <>
      <Image source={bannerImg} style={styles.banner} resizeMode="contain" />
      <View style={styles.divider} />

      <View style={styles.headerRow}>
        <Pressable onPress={() => router.back()} style={styles.headerBtn}>
          <Text style={styles.headerBtnText}>←</Text>
        </Pressable>
        <View style={styles.headerSpacer} />
        <Pressable onPress={() => router.replace("/inicio")} style={styles.headerBtn}>
          <Text style={styles.headerBtnText}>✕</Text>
        </Pressable>
      </View>

      <Text style={styles.title}>Mis visitas</Text>
      <Text style={styles.subtitle}>Historial y estado de tus solicitudes</Text>

      {offline ? <AvisoOffline /> : null}
    </>
  );

  if (cargando) {
    return (
      <View style={styles.root}>
        {renderHeader()}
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
        {renderHeader()}
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>{error}</Text>
          <Pressable style={styles.retryButton} onPress={cargarDatos}>
            <Text style={styles.retryButtonText}>Reintentar</Text>
          </Pressable>
        </View>
        <FooterInstitucional />
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <FlatList
        data={visitas}
        keyExtractor={(item) => String(item.id)}
        ListHeaderComponent={renderHeader}
        renderItem={({ item }) => (
          <View style={styles.cardWrapper}>
            <VisitaCard
              visita={item}
              departamento={getNombreDepto(item, deptos)}
              onPress={() => router.push(`/detalle-visita/${item.id}` as Href)}
            />
          </View>
        )}
        ListEmptyComponent={ListaVacia}
        ListFooterComponent={
          <>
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
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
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
  },
  errorContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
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
  offlineBanner: {
    backgroundColor: "#FEF3C7",
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginHorizontal: 24,
    marginBottom: 12,
    flexDirection: "row",
    alignItems: "center",
  },
  offlineBannerText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#92400E",
  },
  footerSpacer: {
    minHeight: 40,
  },
});
