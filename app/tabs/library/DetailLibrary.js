import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { EQUIPOS, MUSCULOS, obtenerEjercicio, urlGif } from '../../utils/ejercicios';
import CreditoEjercicios from './CreditoEjercicios';
import GifEjercicio from './GifEjercicio';

export default function DetailLibrary({ route }) {
  const { id } = route.params;
  const { t, i18n } = useTranslation();
  const idioma = i18n.language === 'es' ? 'es' : 'en';
  const ejercicio = useMemo(() => obtenerEjercicio(id), [id]);

  if (!ejercicio) {
    return (
      <View style={[styles.container, styles.loadingcontent]}>
        <Text style={styles.tag}>{t('no_exercises_found')}</Text>
      </View>
    );
  }

  const etiqueta = `${MUSCULOS[ejercicio.musculo][idioma]} · ${EQUIPOS[ejercicio.equipo][idioma]}`;

  return (
    <View style={styles.container}>
      <ScrollView style={styles.container} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.content}>
          <GifEjercicio accessible accessibilityRole="image" accessibilityLabel={ejercicio[idioma]} url={urlGif(ejercicio.id)} style={styles.image} />

          <Text style={styles.title}>{ejercicio[idioma].toUpperCase()}</Text>
          <Text style={styles.tag}>{etiqueta.toUpperCase()}</Text>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>{idioma === 'es' ? "Instrucciones" : "Instructions"}</Text>
            {ejercicio.pasos[idioma].map((paso, index) => (
              <View key={index} style={styles.stepRow}>
                <View style={styles.stepBadge}>
                  <Text style={styles.stepNumber}>{index + 1}</Text>
                </View>
                <Text style={styles.stepText}>{paso}</Text>
              </View>
            ))}
          </View>
          <CreditoEjercicios />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0c0e10" },
  scrollContent: { paddingBottom: 140 }, 
  header: { marginTop: 40, padding: 16, backgroundColor: "#111416", alignItems: "center" },
  headerTitle: { fontFamily: "Lexend_800ExtraBold", fontSize: 18, color: "#eeeef0" },
  content: { padding: 16 },
  loadingcontent: { flex: 1, justifyContent: "center", alignItems: "center" },
  image: { width: "100%", height: 350, borderRadius: 12, marginBottom: 16 },
  title: { fontSize: 24, color: "#fff", fontFamily: "Lexend_800ExtraBold", marginBottom: 4, textAlign: "center" },
  tag: { color: "#88adff", marginBottom: 16, letterSpacing: 1, textAlign: "center", fontFamily: "Manrope_600SemiBold" },
  card: { backgroundColor: "#171a1c", borderRadius: 12, padding: 16 },
  cardTitle: { fontSize: 16, color: "#eeeef0", fontFamily: "Lexend_700Bold", marginBottom: 12 },
  stepRow: { flexDirection: "row", alignItems: "flex-start", marginBottom: 12 },
  stepBadge: { backgroundColor: "#88adff", width: 24, height: 24, borderRadius: 6, alignItems: "center", justifyContent: "center", marginRight: 10 },
  stepNumber: { color: "#002052", fontWeight: "bold", fontSize: 12 },
  stepText: { color: "#aaabad", flex: 1, lineHeight: 18, fontFamily: "Manrope_400Regular" },
});