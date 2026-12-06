import { useRouter, type Href } from "expo-router";
import { Pressable, StyleSheet, Text } from "react-native";

type Props = {
  onPress?: () => void;
  destino?: Href;
};

export default function BotonVolver({ onPress, destino }: Props) {
  const router = useRouter();

  const handlePress = () => {
    if (onPress) {
      onPress();
    } else if (router.canGoBack()) {
      router.back();
    } else {
      router.replace(destino ?? "/inicio");
    }
  };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Volver"
      onPress={handlePress}
      style={styles.button}
    >
      <Text style={styles.label}>Volver</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignSelf: "flex-start",
    justifyContent: "center",
    minHeight: 44,
    paddingHorizontal: 24,
  },
  label: {
    color: "#00796B",
    fontSize: 15,
    fontWeight: "600",
  },
});
