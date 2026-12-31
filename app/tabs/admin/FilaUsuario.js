import Ionicons from "@react-native-vector-icons/ionicons";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import Avatar from "./Avatar";

export default function FilaUsuario({ usuario, esPropia, onPress }) {
  const { t } = useTranslation();
  const nombre = usuario.nombre || t("adm_no_name");
  const correo = usuario.email || t("adm_no_email");
  const rol = usuario.role || "user";
  const suspendida = usuario.active === false;
  const etiquetas = [
    esPropia && t("adm_you"),
    suspendida && t("adm_suspended"),
    rol !== "user" && t(`role_${rol}`),
  ].filter(Boolean);

  return (
    <TouchableOpacity
      style={styles.fila}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={[nombre, correo, ...etiquetas].join(", ")}
    >
      <Avatar usuario={usuario} />
      <View style={styles.filaDatos}>
        <Text style={styles.nombre} numberOfLines={1}>{nombre}</Text>
        <Text style={styles.correo} numberOfLines={1}>{correo}</Text>
        {etiquetas.length > 0 && (
          <Text style={[styles.etiquetas, suspendida && styles.suspendida]}>{etiquetas.join(" · ")}</Text>
        )}
      </View>
      <Ionicons name="chevron-forward" size={18} color="#aaabad" />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  fila: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 68, paddingVertical: 10, borderBottomWidth: 1, borderColor: "#24282c" },
  filaDatos: { flex: 1 },
  nombre: { color: "#ffffff", fontSize: 16, fontFamily: "Lexend_700Bold" },
  correo: { color: "#aaabad", fontSize: 14, fontFamily: "Manrope_500Medium", marginTop: 1 },
  etiquetas: { color: "#88adff", fontSize: 13, fontFamily: "Manrope_700Bold", marginTop: 2 },
  suspendida: { color: "#ffb86c" },
});
