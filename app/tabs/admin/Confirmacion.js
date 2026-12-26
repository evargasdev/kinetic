import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { mismoTexto } from "../../utils/admin";

// Pregunta dentro de la pantalla: Alert no existe en la versión web.
// Con `escribir`, el botón solo se activa al escribir ese texto.
export default function Confirmacion({ pregunta, nota, boton, peligro, escribir, error, ocupado, onCancelar, onConfirmar }) {
  const { t } = useTranslation();
  const [escrito, setEscrito] = useState("");
  const bloqueado = ocupado || (!!escribir && !mismoTexto(escrito, escribir));

  return (
    <View>
      <Text style={styles.pregunta} accessibilityRole="header">{pregunta}</Text>
      {!!nota && <Text style={styles.nota}>{nota}</Text>}

      {!!escribir && (
        <>
          <Text style={styles.etiqueta}>{t("adm_type_to_confirm", { text: escribir })}</Text>
          <TextInput
            style={styles.campo}
            value={escrito}
            onChangeText={setEscrito}
            editable={!ocupado}
            autoCorrect={false}
            autoCapitalize="none"
            accessibilityLabel={t("adm_type_to_confirm", { text: escribir })}
          />
        </>
      )}

      {!!error && <Text style={styles.error} accessibilityLiveRegion="polite">{error}</Text>}

      <View style={styles.acciones}>
        <TouchableOpacity style={[styles.boton, styles.cancelar]} onPress={onCancelar} disabled={ocupado} accessibilityRole="button">
          <Text style={styles.cancelarTexto}>{t("cancel_btn")}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.boton, peligro ? styles.peligro : styles.confirmar, bloqueado && styles.bloqueado]}
          onPress={onConfirmar}
          disabled={bloqueado}
          accessibilityRole="button"
          accessibilityLabel={boton}
          accessibilityState={{ disabled: bloqueado, busy: !!ocupado }}
        >
          {ocupado
            ? <ActivityIndicator size="small" color="#0c0e10" />
            : <Text style={[styles.confirmarTexto, bloqueado && styles.bloqueadoTexto]}>{boton}</Text>}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  pregunta: { color: "#ffffff", fontSize: 17, lineHeight: 24, fontFamily: "Lexend_700Bold" },
  nota: { color: "#aaabad", fontSize: 15, lineHeight: 22, fontFamily: "Manrope_500Medium", marginTop: 8 },
  etiqueta: { color: "#eeeef0", fontSize: 14, fontFamily: "Manrope_600SemiBold", marginTop: 18, marginBottom: 8 },
  campo: { minHeight: 48, backgroundColor: "#24282c", color: "#ffffff", borderRadius: 10, paddingHorizontal: 14, fontSize: 16, fontFamily: "Manrope_500Medium" },
  error: { color: "#ff716c", fontSize: 14, lineHeight: 20, fontFamily: "Manrope_600SemiBold", marginTop: 14 },
  acciones: { flexDirection: "row", gap: 10, marginTop: 20 },
  boton: { flex: 1, minHeight: 48, borderRadius: 10, alignItems: "center", justifyContent: "center", paddingHorizontal: 10, paddingVertical: 8 },
  cancelar: { borderWidth: 1, borderColor: "#46484a" },
  cancelarTexto: { color: "#eeeef0", fontSize: 15, fontFamily: "Manrope_600SemiBold" },
  confirmar: { backgroundColor: "#88adff" },
  peligro: { backgroundColor: "#ff716c" },
  confirmarTexto: { color: "#0c0e10", fontSize: 15, fontFamily: "Manrope_700Bold", textAlign: "center" },
  bloqueado: { backgroundColor: "#24282c" },
  bloqueadoTexto: { color: "#aaabad" },
});
