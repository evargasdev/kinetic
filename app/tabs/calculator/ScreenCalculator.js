import { useNavigation } from '@react-navigation/native';
import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from "react-native";
import { TextInput } from "react-native-paper";

const TEXTOS_LOCALES = {
  es: {
    peso_label: "PESO LEVANTADO",
    peso_placeholder: "0 kg",
    reps_label: "NÚMERO DE REPETICIONES",
    btn_calcular: "CALCULAR MÁXIMO",
    unidad: "KILOGRAMOS",
  },
  en: {
    peso_label: "WEIGHT LIFTED",
    peso_placeholder: "0 kg",
    reps_label: "NUMBER OF REPS",
    btn_calcular: "CALCULATE MAX",
    unidad: "KILOGRAMS",
  }
};

export default function ScreenCalculator() {
  const navigation = useNavigation();
  const { i18n } = useTranslation();

  const [weight, setWeight] = useState("");
  const [reps, setReps] = useState("");
  const [result, setResult] = useState(0);

  const idiomaActual = i18n.language?.startsWith('es') ? 'es' : 'en';
  const txt = TEXTOS_LOCALES[idiomaActual];

  const calculate1RM = () => {
    Keyboard.dismiss();
    const w = parseFloat(weight.replace(",", "."));
    const r = parseInt(reps, 10);
    // Peso y repeticiones deben ser positivos
    if (!(w > 0) || !(r > 0)) {
      setResult(0);
      return;
    }
    // Epley: con 1 repetición el 1RM es el propio peso
    const oneRM = r === 1 ? w : w * (1 + r / 30);
    setResult(Math.round(oneRM * 10) / 10);
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
      <TouchableWithoutFeedback accessible={false} onPress={Keyboard.dismiss}>
        <View style={{ flex: 1 }}>
          {/* HEADER SE QUEDA FIJO ARRIBA */}
          <View style={styles.header}>
            <TouchableOpacity 
              accessibilityRole="button"
              accessibilityLabel={i18n.t("back")}
              style={styles.backButton} 
              onPress={() => navigation.goBack()}
              activeOpacity={0.7}
            >
              <Text style={styles.backArrow}>←</Text>
            </TouchableOpacity>
            <Text style={styles.headerTitle}>K I N E T I C</Text>
            <View style={styles.placeholderView} />
          </View>

          <ScrollView keyboardShouldPersistTaps="handled" 
            contentContainerStyle={styles.content} 
            showsVerticalScrollIndicator={false}
          >
            <Text style={styles.title} accessibilityRole="header">{i18n.t("calc_title")}</Text>
            <Text style={styles.text}>{i18n.t("calc_explain")}</Text>

            {/* TARJETA DE FORMULARIO */}
            <View style={styles.card}>
              <View style={styles.inputBlock}>
                <Text style={styles.label}>{txt.peso_label}</Text>
                <TextInput
                  accessibilityLabel={txt.peso_label}
                  style={styles.input}
                  keyboardType="numeric"
                  placeholder={txt.peso_placeholder}
                  placeholderTextColor="#aaabad"
                  value={weight}
                  onChangeText={setWeight}
                  textColor="#fff"
                  activeUnderlineColor="#88adff"
                  underlineColor="transparent"
                />
              </View>

              <View style={styles.inputBlock}>
                <Text style={styles.label}>{txt.reps_label}</Text>
                <TextInput
                  accessibilityLabel={txt.reps_label}
                  style={styles.input}
                  keyboardType="numeric"
                  placeholder="0"
                  placeholderTextColor="#aaabad"
                  value={reps}
                  onChangeText={setReps}
                  textColor="#fff"
                  activeUnderlineColor="#88adff"
                  underlineColor="transparent"
                />
              </View>

              <TouchableOpacity accessibilityRole="button" style={styles.button} onPress={calculate1RM} activeOpacity={0.8}>
                <Text style={styles.buttonText}>{txt.btn_calcular.toUpperCase()}</Text>
              </TouchableOpacity>
            </View>

            {/* PANEL DE RESULTADO */}
            <View style={styles.resultCard} accessible accessibilityLiveRegion="polite">
              <Text style={styles.resultLabel}>{i18n.t("calc_result")}</Text>
              <Text style={styles.result}>{result}</Text>
              <Text style={styles.resultLabel}>{txt.unidad}</Text>
            </View>
          </ScrollView>
        </View>
      </TouchableWithoutFeedback>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0c0e10",
  },
  content: {
    padding: 16,
    paddingBottom: 60,
  },
  header: {
    marginTop: 40,
    marginBottom: 10,
    paddingHorizontal: 16,
    paddingVertical: 16,
    backgroundColor: "#111416",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  backButton: {
    paddingRight: 10,
  },
  backArrow: {
    color: "#88adff",
    fontSize: 24,
    fontWeight: "bold",
  },
  headerTitle: {
    fontFamily: "Lexend_800ExtraBold",
    fontSize: 18,
    color: "#eeeef0",
    textAlign: "center",
  },
  placeholderView: {
    width: 24,
  },
  title: {
    fontSize: 26,
    color: "#fff",
    fontFamily: "Lexend_800ExtraBold",
    lineHeight: 34,
  },
  text: {
    color: "#aaabad",
    marginTop: 12,
    marginBottom: 16,
    fontSize: 16,
    lineHeight: 22,
    fontFamily: "Manrope_400Regular",
  },
  card: {
    backgroundColor: "#171a1c",
    padding: 24,
    borderRadius: 12,
    marginTop: 15,
  },
  inputBlock: {
    marginBottom: 16,
  },
  label: {
    color: "#aaabad",
    fontSize: 13,
    letterSpacing: 1.5,
    fontFamily: "Manrope_700Bold",
    marginBottom: 8
  },
  input: {
    backgroundColor: "#232629",
    borderRadius: 10,
    fontSize: 18,
  },
  button: {
    backgroundColor: "#719eff",
    padding: 16,
    borderRadius: 8,
    marginTop: 8,
  },
  buttonText: {
    textAlign: "center",
    fontFamily: "Lexend_800ExtraBold",
    fontSize: 16,
    color: "#002052",
  },
  resultCard: {
    backgroundColor: "#171a1c",
    padding: 24,
    borderRadius: 12,
    marginTop: 20,
    alignItems: "center",
  },
  resultLabel: {
    color: "#88adff",
    fontSize: 14,
    fontFamily: "Lexend_700Bold",
    letterSpacing: 2,
  },
  result: {
    fontSize: 64,
    color: "#fff",
    fontFamily: "Lexend_800ExtraBold",
    lineHeight: 74,
  },
});