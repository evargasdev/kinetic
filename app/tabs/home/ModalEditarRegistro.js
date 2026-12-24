import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Alert, KeyboardAvoidingView, Modal, Platform, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { supabase } from "../../subapaseClient";
import { errorApp, mensajeDeError } from "../../utils/errores";
import { leerSerie } from "../../utils/entrenamiento";

const CAMPOS = [
  { id: "series", etiqueta: "sets_label", teclado: "number-pad" },
  { id: "repeticiones", etiqueta: "reps_label", teclado: "number-pad" },
  { id: "peso", etiqueta: "weight_per_set_label", teclado: "decimal-pad" },
];

// Se monta al abrir (con key={registro.id}), así el formulario parte siempre del registro elegido.
export default function ModalEditarRegistro({ registro, nombre, onCerrar, onGuardado }) {
  const { t } = useTranslation();
  const [guardando, setGuardando] = useState(false);
  const [form, setForm] = useState({
    series: String(registro.series ?? ""),
    repeticiones: String(registro.repeticiones ?? ""),
    peso: String(registro.peso_kg ?? ""),
  });

  const guardar = async () => {
    const datos = leerSerie(form);
    if (!datos) {
      Alert.alert(t("incomplete_fields"), t("invalid_set_msg"));
      return;
    }
    try {
      setGuardando(true);
      const { data, error } = await supabase
        .from("registro_progreso")
        .update(datos)
        .eq("id", registro.id)
        .select("*")
        .maybeSingle();
      if (error) throw error;
      // RLS no da error si la fila ya no existe o no es del usuario: devuelve 0 filas
      if (!data) throw errorApp("record_not_found");
      onGuardado(data);
    } catch (error) {
      Alert.alert(t("error"), `${t("edit_record_error")}\n\n${mensajeDeError(error)}`);
      setGuardando(false);
    }
  };

  const cerrar = () => { if (!guardando) onCerrar(); };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={cerrar}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.fondo}>
        <View style={styles.tarjeta} accessibilityViewIsModal>
          <Text style={styles.titulo} accessibilityRole="header">{t("edit_record_title")}</Text>
          <Text style={styles.subtitulo}>{nombre} • {registro.fecha}</Text>

          {CAMPOS.map(({ id, etiqueta, teclado }) => (
            <View key={id}>
              <Text style={styles.etiqueta}>{t(etiqueta)}</Text>
              <TextInput
                style={styles.campo}
                keyboardType={teclado}
                value={form[id]}
                onChangeText={(texto) => setForm((prev) => ({ ...prev, [id]: texto }))}
                editable={!guardando}
                accessibilityLabel={t(etiqueta)}
              />
            </View>
          ))}

          <View style={styles.acciones}>
            <TouchableOpacity style={styles.cancelar} onPress={cerrar} disabled={guardando} accessibilityRole="button">
              <Text style={styles.cancelarTexto}>{t("cancel_btn")}</Text>
            </TouchableOpacity>
            <TouchableOpacity accessibilityLabel={t("save_changes_btn")} style={styles.guardar} onPress={guardar} disabled={guardando} accessibilityRole="button">
              {guardando
                ? <ActivityIndicator size="small" color="#0c0e10" />
                : <Text style={styles.guardarTexto}>{t("save_changes_btn")}</Text>}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fondo: { flex: 1, justifyContent: "center", padding: 20, backgroundColor: "rgba(0,0,0,0.75)" },
  tarjeta: { backgroundColor: "#111416", borderRadius: 16, padding: 20, borderWidth: 1, borderColor: "#24282c" },
  titulo: { color: "#fff", fontSize: 18, fontFamily: "Lexend_700Bold" },
  subtitulo: { color: "#88adff", fontSize: 12, fontFamily: "Manrope_600SemiBold", marginTop: 4 },
  etiqueta: { color: "#aaabad", fontSize: 12, fontFamily: "Manrope_600SemiBold", marginTop: 14, marginBottom: 6 },
  campo: { backgroundColor: "#171a1c", color: "#fff", borderRadius: 10, borderWidth: 1, borderColor: "#24282c", padding: 12, fontFamily: "Manrope_500Medium" },
  acciones: { flexDirection: "row", gap: 10, marginTop: 20 },
  cancelar: { flex: 1, minHeight: 48, borderRadius: 10, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "#46484a" },
  cancelarTexto: { color: "#aaabad", fontFamily: "Manrope_600SemiBold" },
  guardar: { flex: 1, minHeight: 48, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: "#88adff" },
  guardarTexto: { color: "#0c0e10", fontFamily: "Manrope_700Bold" },
});
