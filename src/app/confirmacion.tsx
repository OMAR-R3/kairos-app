import { useLocalSearchParams, useRouter } from "expo-router";
import {
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import FooterInstitucional from "../components/FooterInstitucional";

const bannerImg = require("../assets/images/banner.jpg");

export default function ConfirmacionScreen() {
  const { folio } = useLocalSearchParams<{ folio: string }>();
  const router = useRouter();

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <Image source={bannerImg} style={styles.banner} resizeMode="contain" />
        <View style={styles.divider} />

        <View style={styles.headerRow}>
          <View style={styles.headerSpacer} />
          <Pressable onPress={() => router.replace("/inicio")} style={styles.headerBtn}>
            <Text style={styles.headerBtnText}>✕</Text>
          </Pressable>
        </View>

        <View style={styles.container}>
          <Text style={styles.title}>Solicitud enviada</Text>
          <Text style={styles.label}>Folio</Text>
          <Text style={styles.folio}>{folio ?? "KV-000000"}</Text>

          <View style={styles.badge}>
            <Text style={styles.badgeText}>Pendiente de aprobacion</Text>
          </View>

          <Text style={styles.info}>
            Recibiras una notificacion cuando tu visita sea aprobada
          </Text>

          <View style={styles.dashedBox}>
            <Pressable
              style={styles.button}
              onPress={() => router.replace("/mis-visitas")}
            >
              <Text style={styles.buttonText}>Ver mis visitas</Text>
            </Pressable>
          </View>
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
  headerSpacer: { flex: 1 },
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
  container: {
    alignItems: "center",
    paddingHorizontal: 24,
    paddingTop: 32,
    gap: 12,
  },
  title: {
    fontSize: 24,
    fontWeight: "700",
    color: "#00796B",
    textAlign: "center",
    marginBottom: 8,
  },
  label: {
    fontSize: 14,
    color: "#999",
  },
  folio: {
    fontSize: 28,
    fontWeight: "800",
    color: "#1A1A1A",
    letterSpacing: 1,
  },
  badge: {
    backgroundColor: "#E0F2F1",
    paddingHorizontal: 20,
    paddingVertical: 6,
    borderRadius: 20,
    marginTop: 4,
  },
  badgeText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#00796B",
  },
  info: {
    fontSize: 14,
    color: "#666666",
    textAlign: "center",
    marginTop: 8,
    lineHeight: 20,
  },
  dashedBox: {
    borderWidth: 2,
    borderColor: "#00796B",
    borderStyle: "dashed",
    borderRadius: 12,
    padding: 8,
    marginTop: 16,
    width: "100%",
  },
  button: {
    paddingVertical: 14,
    borderRadius: 24,
    alignItems: "center",
    backgroundColor: "#00796B",
  },
  buttonText: {
    color: "#FFFFFF",
    fontWeight: "700",
    fontSize: 16,
  },
  footerSpacer: {
    flex: 1,
    minHeight: 40,
  },
});
