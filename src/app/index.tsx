import { StyleSheet, Text, View } from "react-native";

export default function HomeScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.brand}>AYETİZ</Text>

      <Text style={styles.title}>
        Her keşif, yeni bir anlam.
      </Text>

      <Text style={styles.description}>
        Kıssalar, kelimeler ve hikmetlerle
        İslam'ı keşfederek öğren.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F7F2E8",
    justifyContent: "center",
    alignItems: "center",
    padding: 28,
  },
  brand: {
    fontSize: 18,
    fontWeight: "700",
    letterSpacing: 4,
    color: "#748572",
    marginBottom: 28,
  },
  title: {
    fontSize: 30,
    fontWeight: "600",
    color: "#27364A",
    textAlign: "center",
    marginBottom: 16,
  },
  description: {
    fontSize: 16,
    lineHeight: 26,
    color: "#748572",
    textAlign: "center",
  },
});