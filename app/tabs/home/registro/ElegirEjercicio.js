import React, { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Searchbar } from 'react-native-paper';
import { CATEGORIAS, EQUIPOS, MUSCULOS, filtrarEjercicios, urlGif } from '../../../utils/ejercicios';
import { ejerciciosRecientes, elegirDelCatalogo, elegirDeRegistro, resumenSerie } from '../../../utils/registros';
import CreditoEjercicios from '../../library/CreditoEjercicios';
import FilaFiltros from '../../library/FilaFiltros';
import GifEjercicio from '../../library/GifEjercicio';
import BarraSesion from './BarraSesion';

// Sin `dias` solo se elige un ejercicio (al preparar una rutina): no hay sesión que mostrar
export default function ElegirEjercicio({ registros, sesion, dias, fecha, onFecha, categoriaInicial = null, onElegir }) {
  const { t, i18n } = useTranslation();
  const idioma = i18n.language === 'es' ? 'es' : 'en';
  const [texto, setTexto] = useState('');
  const [categoria, setCategoria] = useState(categoriaInicial);
  const [equipo, setEquipo] = useState(null);

  const { ejercicios, equipos } = useMemo(() => filtrarEjercicios({ texto, categoria, equipo }), [texto, categoria, equipo]);
  const recientes = useMemo(() => ejerciciosRecientes(registros), [registros]);
  const buscando = Boolean(texto.trim() || categoria || equipo);

  const cambiarCategoria = (nueva) => {
    setCategoria(nueva);
    if (equipo && !filtrarEjercicios({ texto, categoria: nueva }).equipos.includes(equipo)) setEquipo(null);
  };

  const fila = useCallback(({ item }) => (
    <TouchableOpacity accessibilityRole="button" style={styles.fila} onPress={() => onElegir(elegirDelCatalogo(item))}>
      <GifEjercicio compacto url={urlGif(item.id)} style={styles.miniatura} autoplay={false} />
      <View style={styles.textos}>
        <Text style={styles.nombre}>{item[idioma]}</Text>
        <Text style={styles.detalle}>{MUSCULOS[item.musculo][idioma]}, {EQUIPOS[item.equipo][idioma].toLowerCase()}</Text>
      </View>
    </TouchableOpacity>
  ), [idioma, onElegir]);

  return (
    <View style={styles.pantalla}>
      <Searchbar
        accessibilityLabel={t('search_exercises')}
        clearAccessibilityLabel={t('clear_search')}
        placeholder={t('search_exercises')}
        placeholderTextColor="#aaabad"
        value={texto}
        onChangeText={setTexto}
        autoCorrect={false}
        style={styles.buscador}
        inputStyle={styles.buscadorTexto}
        iconColor="#88adff"
      />
      <FlatList
        data={ejercicios}
        keyExtractor={(item) => item.id}
        renderItem={fila}
        initialNumToRender={8}
        maxToRenderPerBatch={8}
        windowSize={5}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.lista}
        ListHeaderComponent={
          <View>
            {!texto && dias && (
              <>
                <BarraSesion registros={sesion} dia={dias.find((d) => d.fecha === fecha).nombre} />
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.dias}>
                  {dias.map((dia) => {
                    const activo = dia.fecha === fecha;
                    return (
                      <TouchableOpacity
                        key={dia.fecha}
                        accessibilityRole="button"
                        accessibilityState={{ selected: activo }}
                        style={[styles.dia, activo && styles.diaActivo]}
                        onPress={() => onFecha(dia.fecha)}
                      >
                        <Text style={[styles.diaTexto, activo && styles.diaTextoActivo]}>{dia.nombre}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </>
            )}

            {!buscando && recientes.length > 0 && (
              <View style={[styles.bloque, !dias && styles.sinSesion]}>
                <Text style={styles.titulo} accessibilityRole="header">{t(dias ? 'repeat_exercise' : 'recent_exercises')}</Text>
                {recientes.map((registro) => {
                  const ejercicio = elegirDeRegistro(registro);
                  return (
                    <TouchableOpacity key={ejercicio.clave} accessibilityRole="button" style={styles.fila} onPress={() => onElegir(ejercicio)}>
                      <GifEjercicio compacto url={ejercicio.id && urlGif(ejercicio.id)} style={styles.miniatura} autoplay={false} />
                      <View style={styles.textos}>
                        <Text style={styles.nombre}>{ejercicio[idioma]}</Text>
                        <Text style={styles.detalle}>
                          {resumenSerie(t, registro)}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}

            <Text style={styles.titulo} accessibilityRole="header">{t('all_exercises')}</Text>
            <FilaFiltros opciones={Object.keys(CATEGORIAS)} nombres={CATEGORIAS} idioma={idioma} valor={categoria} onCambiar={cambiarCategoria} textoTodos={t('all')} />
            {buscando && (equipos.length > 1 || equipo) && (
              <FilaFiltros opciones={equipos} nombres={EQUIPOS} idioma={idioma} valor={equipo} onCambiar={setEquipo} />
            )}
          </View>
        }
        ListEmptyComponent={<Text style={styles.vacio}>{t('no_exercises_try')}</Text>}
        ListFooterComponent={<CreditoEjercicios />}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  pantalla: { flex: 1 },
  buscador: { backgroundColor: '#232629', borderRadius: 12, marginHorizontal: 16 },
  buscadorTexto: { color: '#fff' },
  lista: { paddingHorizontal: 16, paddingBottom: 24 },
  dias: { marginBottom: 20 },
  dia: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 14, marginRight: 4, borderBottomWidth: 3, borderBottomColor: 'transparent' },
  diaActivo: { borderBottomColor: '#88adff' },
  diaTexto: { color: '#aaabad', fontFamily: 'Manrope_600SemiBold', fontSize: 15 },
  diaTextoActivo: { color: '#fff' },
  bloque: { marginBottom: 20 },
  sinSesion: { marginTop: 18 },
  titulo: { color: '#fff', fontFamily: 'Lexend_700Bold', fontSize: 18, marginBottom: 10 },
  fila: { flexDirection: 'row', alignItems: 'center', minHeight: 72, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#33373b' },
  miniatura: { width: 56, height: 56, borderRadius: 10 },
  textos: { flex: 1, marginLeft: 14 },
  nombre: { color: '#fff', fontFamily: 'Manrope_700Bold', fontSize: 16 },
  detalle: { color: '#aaabad', fontFamily: 'Manrope_500Medium', fontSize: 14, marginTop: 2 },
  vacio: { color: '#aaabad', fontFamily: 'Manrope_500Medium', fontSize: 15, textAlign: 'center', marginVertical: 24 },
});
