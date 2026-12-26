import { useNavigation } from '@react-navigation/native';
import React, { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Searchbar } from 'react-native-paper';
import { CATEGORIAS, EQUIPOS, MUSCULOS, filtrarEjercicios, urlGif } from '../../utils/ejercicios';
import CreditoEjercicios from './CreditoEjercicios';
import FilaFiltros from './FilaFiltros';
import GifEjercicio from './GifEjercicio';

const SIN_FILTROS = { texto: '', categoria: null, musculo: null, equipo: null };

export default function ScreenLibrary() {
  const navigation = useNavigation();
  const { t, i18n } = useTranslation();
  const idioma = i18n.language === 'es' ? 'es' : 'en';
  const [filtros, setFiltros] = useState(SIN_FILTROS);
  const { ejercicios, musculos, equipos } = useMemo(() => filtrarEjercicios(filtros), [filtros]);
  const hayFiltros = Object.values(filtros).some(Boolean);

  const cambiar = (cambio) => setFiltros((previos) => ({ ...previos, ...cambio }));

  // El músculo depende de la zona. El equipo se conserva si la zona nueva lo tiene.
  const cambiarCategoria = (categoria) => {
    const { equipos: posibles } = filtrarEjercicios({ texto: filtros.texto, categoria });
    cambiar({ categoria, musculo: null, equipo: posibles.includes(filtros.equipo) ? filtros.equipo : null });
  };

  const renderItem = useCallback(({ item }) => (
    <TouchableOpacity
      accessibilityRole="button"
      style={styles.card}
      onPress={() => navigation.navigate("Más Detalles", { id: item.id })}
    >
      <View style={styles.imageContainer}>
        <GifEjercicio url={urlGif(item.id)} style={styles.image} transition={200} />
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{MUSCULOS[item.musculo][idioma].toUpperCase()}</Text>
        </View>
      </View>
      <View style={styles.cardContent}>
        <Text style={styles.cardTitle}>{item[idioma]}</Text>
      </View>
    </TouchableOpacity>
  ), [navigation, idioma]);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>K I N E T I C</Text>
      </View>

      <FlatList
        data={ejercicios}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        initialNumToRender={5}
        maxToRenderPerBatch={5}
        windowSize={5}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View style={styles.content}>
            <Text style={styles.tag}>{idioma === 'es' ? "BASE DE CONOCIMIENTO" : "KNOWLEDGE BASE"}</Text>
            <Text style={styles.title}>
              {idioma === 'es' ? "EXPLORAR" : "EXPLORE"}{"\n"}
              <Text style={styles.highlight}>{idioma === 'es' ? "PRECISIÓN" : "PRECISION"}</Text>
            </Text>

            <Searchbar
              accessibilityLabel={t("search_exercises")}
              clearAccessibilityLabel={t("clear_search")}
              placeholder={t("search_exercises")}
              placeholderTextColor="#aaabad"
              value={filtros.texto}
              onChangeText={(texto) => cambiar({ texto })}
              autoCorrect={false}
              style={styles.search}
              inputStyle={{ color: "#fff" }}
              iconColor="#88adff"
            />

            <FilaFiltros opciones={Object.keys(CATEGORIAS)} nombres={CATEGORIAS} idioma={idioma} valor={filtros.categoria} onCambiar={cambiarCategoria} textoTodos={t("all")} />
            {filtros.categoria && (musculos.length > 1 || filtros.musculo) && (
              <FilaFiltros titulo={t("muscle")} opciones={musculos} nombres={MUSCULOS} idioma={idioma} valor={filtros.musculo} onCambiar={(musculo) => cambiar({ musculo })} />
            )}
            {(equipos.length > 1 || filtros.equipo) && (
              <FilaFiltros titulo={t("equipment")} opciones={equipos} nombres={EQUIPOS} idioma={idioma} valor={filtros.equipo} onCambiar={(equipo) => cambiar({ equipo })} />
            )}

            <View style={styles.results}>
              <Text style={styles.resultsText} accessibilityLiveRegion="polite">{t("exercise_results", { total: ejercicios.length })}</Text>
              {hayFiltros && (
                <TouchableOpacity accessibilityRole="button" hitSlop={14} onPress={() => setFiltros(SIN_FILTROS)}>
                  <Text style={styles.clearText}>{t("clear_filters")}</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        }
        ListFooterComponent={
          <View style={styles.footer}>
            {ejercicios.length === 0 && <Text style={styles.footerText}>{t("no_exercises_found")}</Text>}
            <CreditoEjercicios />
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0c0e10" },
  content: { paddingHorizontal: 16, paddingTop: 16 },
  listContent: { paddingBottom: 140 }, 
  footer: { paddingHorizontal: 16, paddingTop: 8, alignItems: "center" },
  footerText: { color: "#aaabad", fontFamily: "Manrope_400Regular", fontSize: 14, textAlign: "center" },
  header: { marginTop: 40, marginBottom: 10, padding: 16, backgroundColor: "#111416", alignItems: "center", position: 'relative' },
  headerTitle: { fontFamily: "Lexend_800ExtraBold", fontSize: 18, color: "#eeeef0" },
  tag: { color: "#88adff", fontSize: 14, letterSpacing: 2, fontFamily: "Manrope_600SemiBold" },
  title: { fontSize: 48, color: "#fff", fontFamily: "Lexend_800ExtraBold" },
  highlight: { color: "#719eff" },
  search: { backgroundColor: "#232629", borderRadius: 12, marginTop: 20, marginBottom: 16 },
  
  results: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  resultsText: { color: '#aaabad', fontFamily: 'Manrope_600SemiBold', fontSize: 14 },
  clearText: { color: '#88adff', fontFamily: 'Lexend_700Bold', fontSize: 14 },

  card: { marginBottom: 16, marginHorizontal: 16, borderRadius: 16, overflow: "hidden", backgroundColor: "#171a1c" },
  imageContainer: { position: "relative", height: 200 },
  image: { width: "100%", height: "100%" },
  cardContent: { padding: 12 },
  cardTitle: { color: "#fff", fontSize: 16, fontFamily: "Lexend_700Bold" },
  badge: { position: "absolute", top: 10, left: 10, backgroundColor: "#88adff", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  badgeText: { fontSize: 10, color: "#002052", fontWeight: "bold" },
});