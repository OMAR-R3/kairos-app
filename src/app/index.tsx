import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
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
  LoginFormErrors,
  LoginFormValues,
  validateLoginForm,
} from "../utils/validators";

const bannerImg = require("../assets/images/banner.jpg");

const FORM_INICIAL: LoginFormValues = {
  email: "",
  password: "",
};

export default function LoginScreen() {
  const router = useRouter();
  const [form, setForm] = useState<LoginFormValues>(FORM_INICIAL);
  const [errors, setErrors] = useState<LoginFormErrors>({});
  const [loading, setLoading] = useState(false);
  const [verificando, setVerificando] = useState(true);

  useEffect(() => {
    let activo = true;
    VisitasService.restaurarSesion().then((hay) => {
      if (!activo) return;
      if (hay) router.replace("/inicio");
      else setVerificando(false);
    });
    return () => {
      activo = false;
    };
  }, [router]);

  const setCampo = (campo: keyof LoginFormValues) => (texto: string) => {
    setForm((prev) => ({ ...prev, [campo]: texto }));
    if (errors[campo]) setErrors((prev) => ({ ...prev, [campo]: undefined }));
  };

  const handleSubmit = async () => {
    const { valid, errors: errs } = validateLoginForm(form);
    setErrors(errs);
    if (!valid) return;

    setLoading(true);
    try {
      await VisitasService.login({
        correo: form.email.trim().toLowerCase(),
        password: form.password,
      });
      router.replace("/inicio");
    } catch (e) {
      const mensaje =
        e instanceof Error
          ? e.message
          : "No se pudo iniciar sesión. Inténtalo de nuevo.";
      Alert.alert("No se pudo iniciar sesión", mensaje);
    } finally {
      setLoading(false);
    }
  };

  if (verificando) {
    return (
      <View style={{ flex: 1, justifyContent: "center" }}>
        <ActivityIndicator />
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.scrollContent}
      >
        <Image source={bannerImg} style={styles.banner} resizeMode="contain" />

        <View style={styles.divider} />

        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={styles.formWrapper}
        >
          <View style={styles.formContainer}>
            <Text style={styles.title}>Kairos Visitas</Text>
            <Text style={styles.subtitle}>
              Inicia sesion con tu cuenta del Extranet de Kairos
            </Text>

            <Campo
              label="Correo"
              value={form.email}
              onChangeText={setCampo("email")}
              error={errors.email}
              keyboardType="email-address"
              placeholder="correo@ejemplo.com"
            />
            <Campo
              label="Contraseña"
              value={form.password}
              onChangeText={setCampo("password")}
              error={errors.password}
              secure
              placeholder="********"
            />

            <Pressable
              onPress={handleSubmit}
              disabled={loading}
              style={[styles.button, loading && styles.buttonDisabled]}
            >
              {loading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.buttonText}>Iniciar sesión</Text>
              )}
            </Pressable>

            <Pressable style={styles.forgotWrapper}>
              <Text style={styles.forgotText}>Olvidaste tu contraseña?</Text>
            </Pressable>

            <Pressable
              onPress={() => router.push("/crear-cuenta")}
              style={styles.secondaryButton}
            >
              <Text style={styles.secondaryButtonText}>Crear cuenta</Text>
            </Pressable>

            <Pressable
              onPress={() => router.push("/consultar-historial")}
              style={styles.secondaryButton}
            >
              <Text style={styles.secondaryButtonText}>
                Consultar mi historial
              </Text>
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
  formWrapper: {
    flex: 1,
    paddingHorizontal: 24,
  },
  formContainer: {
    marginTop: 40,
    gap: 14,
  },
  title: {
    fontSize: 24,
    fontWeight: "700",
    color: "#00796B",
    textAlign: "center",
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 13,
    color: "#666666",
    textAlign: "left",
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
  forgotWrapper: {
    alignItems: "center",
    marginTop: 4,
  },
  forgotText: {
    fontSize: 13,
    color: "#666666",
  },
  secondaryButton: {
    paddingVertical: 14,
    borderRadius: 24,
    alignItems: "center",
    borderWidth: 1.5,
    borderColor: "#00796B",
    backgroundColor: "transparent",
  },
  secondaryButtonText: {
    color: "#00796B",
    fontWeight: "700",
    fontSize: 16,
  },
  footerSpacer: {
    flex: 1,
    minHeight: 40,
  },
});