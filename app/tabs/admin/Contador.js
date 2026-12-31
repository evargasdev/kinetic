import { StyleSheet, Text, TouchableOpacity } from "react-native";

// Cuántas cuentas hay de un tipo; al pulsarlo filtra la lista
export default function Contador({ texto, total, activo, onPress }) {
  return (
    <TouchableOpacity
      style={[styles.contador, activo && styles.contadorActivo]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${texto}: ${total}`}
      accessibilityState={{ selected: activo }}
    >
      <Text style={[styles.contadorNumero, activo && styles.textoActivo]}>{total}</Text>
      <Text style={[styles.contadorTexto, activo && styles.textoActivo]} numberOfLines={1}>{texto}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  contador: { flex: 1, minHeight: 58, justifyContent: "center", paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12, backgroundColor: "#171a1c", borderWidth: 1, borderColor: "#24282c" },
  contadorActivo: { backgroundColor: "#88adff", borderColor: "#88adff" },
  contadorNumero: { color: "#ffffff", fontSize: 19, lineHeight: 24, fontFamily: "Lexend_700Bold" },
  contadorTexto: { color: "#aaabad", fontSize: 14, fontFamily: "Manrope_600SemiBold" },
  textoActivo: { color: "#0c0e10" },
});
