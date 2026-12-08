import { StyleSheet, Text, View } from "react-native";

export default function FooterInstitucional() {
  return (
    <View style={styles.container}>
      <View style={styles.topBar}>
        <Text style={styles.topText}>
          Universidad Tecnológica de San Juan del Río
        </Text>
        <Text style={styles.subText}>
          Departamento de Tecnologías de Información
        </Text>
      </View>
      <View style={styles.bottomBar}>
        <Text style={styles.bottomText}>
          © 2026 UTSJR | Todos los derechos reservados
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: "100%",
  },
  topBar: {
    backgroundColor: "#00796B",
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: "center",
  },
  topText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
    textAlign: "center",
  },
  subText: {
    color: "#FFFFFF",
    fontSize: 11,
    marginTop: 2,
    textAlign: "center",
  },
  bottomBar: {
    backgroundColor: "#004D40",
    paddingVertical: 8,
    paddingHorizontal: 16,
    alignItems: "center",
  },
  bottomText: {
    color: "#FFFFFF",
    fontSize: 10,
    textAlign: "center",
  },
});
