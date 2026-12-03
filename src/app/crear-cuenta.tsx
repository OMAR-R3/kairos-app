import { useRouter } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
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
import { VisitasService } from "../services/VisitasService";
import {
  RegistroErrors,
  RegistroForm,
  validateRegistroForm,
} from "../utils/validators";

const bannerImg = require("../assets/images/banner.jpg");

const FORM_INICIAL: RegistroForm = {
  nombre: "",
  apellidoPaterno: "",
  apellidoMaterno: "",
  correo: "",
  telefono: "",
  password: "",
  confirmarPassword: "",
};

export default function CrearCuentaScreen() {
  const router = useRouter();
  const [form, setForm] = useState<RegistroForm>(FORM_INICIAL);
  const [errors, setErrors] = useState<RegistroErrors>({});
  const [loading, setLoading] = useState(false);

  const setCampo = (campo: keyof RegistroForm) => (texto: string) => {
    setForm((prev) => ({ ...prev, [campo]: texto }));
    if (errors[campo]) setErrors((prev) => ({ ...prev, [campo]: undefined }));
  };

  const handleSubmit = async () => {
    const { valid, errors: errs, values } = validateRegistroForm(form);
    setErrors(errs);
    if (!valid) return;

    setLoading(true);
    try {
      await VisitasService.registrarVisitante(values);
      Alert.alert("Cuenta creada", "Ya puedes iniciar sesión con tu correo electrónico.", [
        { text: "Aceptar", onPress: () => router.replace("/") },
      ]);
    } catch (e) {
      const mensaje = e instanceof Error ? e.message : "No se pudo crear la cuenta. Inténtalo de nuevo.";
      Alert.alert("No se pudo crear la cuenta", mensaje);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.root}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scrollContent}>
        <Image source={bannerImg} style={styles.banner} resizeMode="contain" />
        <View style={styles.divider} />

        <View style={styles.headerRow}>
          <View style={styles.headerSpacer} />
          <Pressable onPress={() => router.back()} style={styles.headerBtn}>
            <Text style={styles.headerBtnText}>✕</Text>
          </Pressable>
        </View>

        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={styles.formWrapper}
        >
          <View style={styles.formContainer}>
            <Text style={styles.title}>Crear cuenta</Text>
            <Text style={styles.subtitle}>Registrate para consultar tus visitas</Text>

            <Campo label="Nombre" value={form.nombre} onChangeText={setCampo("nombre")}
              error={errors.nombre} autoCapitalize="words" placeholder="" />
            <Campo label="Apellido paterno" value={form.apellidoPaterno}
              onChangeText={setCampo("apellidoPaterno")} error={errors.apellidoPaterno}
              autoCapitalize="words" placeholder="" />
            <Campo label="Apellido materno (opcional)" value={form.apellidoMaterno}
              onChangeText={setCampo("apellidoMaterno")} error={errors.apellidoMaterno}
              autoCapitalize="words" placeholder="" />
            <Campo label="Correo" value={form.correo} onChangeText={setCampo("correo")}
              error={errors.correo} keyboardType="email-address" placeholder="" />
            <Campo label="Teléfono (10 dígitos)" value={form.telefono}
              onChangeText={setCampo("telefono")} error={errors.telefono}
              keyboardType="phone-pad" maxLength={10} placeholder="" />
            <Campo label="Contraseña" value={form.password} onChangeText={setCampo("password")}
              error={errors.password} secure placeholder="" />
            <Campo label="Confirmar contraseña" value={form.confirmarPassword}
              onChangeText={setCampo("confirmarPassword")} error={errors.confirmarPassword}
              secure placeholder="" />

            <Pressable
              onPress={handleSubmit}
              disabled={loading}
              style={[styles.button, loading && styles.buttonDisabled]}
            >
              {loading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.buttonText}>Crear cuenta</Text>
              )}
            </Pressable>

            <Pressable style={styles.loginLinkWrapper} onPress={() => router.replace("/")}>
              <Text style={styles.loginLinkText}>Ya tengo cuenta</Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>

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
  formWrapper: {
    flex: 1,
    paddingHorizontal: 24,
  },
  formContainer: {
    gap: 14,
  },
  title: {
    fontSize: 24,
    fontWeight: "700",
    color: "#00796B",
    textAlign: "center",
    marginBottom: 0,
  },
  subtitle: {
    fontSize: 13,
    color: "#666666",
    textAlign: "center",
    marginBottom: 8,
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
  loginLinkWrapper: {
    alignItems: "center",
    marginTop: 4,
  },
  loginLinkText: {
    fontSize: 13,
    color: "#666666",
  },
  footerSpacer: {
    flex: 1,
    minHeight: 40,
  },
});
