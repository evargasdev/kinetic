import Ionicons from "@react-native-vector-icons/ionicons";
import AwesomeIcon from "@react-native-vector-icons/material-design-icons";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { CATEGORIAS } from "../../../utils/ejercicios";
import { fechaCorta } from "../../../utils/progreso";
import { nombreDeRegistro, zonasDeRegistro } from "../../../utils/registros";

const DIAS = {
  es: ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"],
  en: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
};

// Un día del historial con sus ejercicios. Sin onGuardarRutina no se ofrece guardarlo como rutina.
export default function DiaEntrenado({ dia, idioma, borrandoId, onVerProgreso, onEditar, onBorrar, onGuardarRutina }) {
  const { t } = useTranslation();
  const nombre = (registro) => nombreDeRegistro(registro, idioma).toUpperCase();
  const nombreDia = DIAS[idioma][new Date(`${dia.dateStr}T12:00:00`).getDay()];
  const zonas = [...new Set(dia.items.flatMap(zonasDeRegistro).map((zona) => CATEGORIAS[zona][idioma]))].join(", ")
    || (idioma === "es" ? "Variado" : "Mixed");

  return (
    <View style={styles.sesionCard}>
      <View style={styles.sesionHeader}>
        <View style={{flexDirection: 'column'}}>
          <View style={{flexDirection: 'row', alignItems: 'center'}}>
            <AwesomeIcon name="calendar-month" size={16} color="#88adff" />
            <Text style={styles.sesionDateText}>{dia.dateStr === "0000-00-00" ? nombreDia : `${nombreDia}, ${fechaCorta(dia.dateStr, idioma)}`}</Text>
          </View>
          <Text style={styles.sesionMusclesText}>{zonas}</Text>
        </View>
        <Text style={styles.sesionVolTotal}>{dia.volumenDia} kg</Text>
      </View>

      {dia.items.map((item) => (
        <View key={item.id} style={styles.historyRow}>
          <TouchableOpacity
            style={styles.infoBox}
            onPress={() => onVerProgreso(item)}
            accessibilityRole="button"
            accessibilityLabel={`${t("see_progress")}: ${nombre(item)}`}
          >
            <Text style={styles.exerciseName}>{nombre(item)}</Text>
            <Text style={styles.exerciseDetail}>
              {item.series || 0}x{item.repeticiones || 0} • {item.peso_kg || 0} kg
            </Text>
            <Text style={styles.verProgreso}>{t("see_progress")}</Text>
          </TouchableOpacity>
          <View style={styles.ptsBadge}>
            <Text style={styles.ptsText}>{t("max_short", { weight: item.pr_calculado_1rm || 0 })}</Text>
          </View>
          <TouchableOpacity
            style={styles.rowAction}
            onPress={() => onEditar(item)}
            disabled={borrandoId === item.id}
            accessibilityRole="button"
            accessibilityLabel={`${t("edit")}: ${nombre(item)}`}
          >
            <Ionicons name="pencil-outline" size={18} color="#88adff" />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.rowAction}
            onPress={() => onBorrar(item)}
            disabled={borrandoId === item.id}
            accessibilityRole="button"
            accessibilityLabel={`${t("delete")}: ${nombre(item)}`}
          >
            {borrandoId === item.id
              ? <ActivityIndicator size="small" color="#ff716c" />
              : <Ionicons name="trash-outline" size={18} color="#ff716c" />}
          </TouchableOpacity>
        </View>
      ))}
      {onGuardarRutina && (
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={`${t("save_as_routine")}: ${nombreDia} ${dia.dateStr}`}
          style={styles.comoRutina}
          onPress={onGuardarRutina}
        >
          <Text style={styles.comoRutinaTexto}>{t("save_as_routine")}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  sesionCard: { backgroundColor: "#171a1c", borderRadius: 16, padding: 14, marginBottom: 20, borderWidth: 1, borderColor: "#24282c" },
  sesionHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", paddingBottom: 12, marginBottom: 12, borderBottomWidth: 1, borderBottomColor: "#24282c" },
  sesionDateText: { color: "#fff", fontSize: 14, fontFamily: "Lexend_700Bold", marginLeft: 8 },
  sesionMusclesText: { color: "#aaabad", fontSize: 13, fontFamily: "Manrope_500Medium", marginLeft: 24, marginTop: 2 },
  sesionVolTotal: { color: "#88ff88", fontSize: 13, fontFamily: "Lexend_700Bold", marginTop: 2 },
  historyRow: { flexDirection: "row", alignItems: "center", backgroundColor: "#0c0e10", padding: 12, borderRadius: 10, marginBottom: 8 },
  infoBox: { flex: 1, minHeight: 44, justifyContent: "center" },
  exerciseName: { color: "#fff", fontSize: 13, fontFamily: "Manrope_700Bold" },
  exerciseDetail: { color: "#aaabad", fontSize: 13, marginTop: 2, fontFamily: "Manrope_400Regular" },
  verProgreso: { color: "#88adff", fontSize: 13, marginTop: 4, fontFamily: "Manrope_700Bold" },
  comoRutina: { minHeight: 44, justifyContent: "center", alignSelf: "flex-start" },
  comoRutinaTexto: { color: "#88adff", fontSize: 14, fontFamily: "Manrope_700Bold" },
  ptsBadge: { backgroundColor: "#1a2f2b", paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  ptsText: { color: "#88ff88", fontSize: 12, fontFamily: "Lexend_700Bold" },
  rowAction: { width: 40, height: 44, alignItems: "center", justifyContent: "center" },
});
