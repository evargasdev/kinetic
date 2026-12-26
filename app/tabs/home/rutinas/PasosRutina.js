import Ionicons from '@react-native-vector-icons/ionicons';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { urlGif } from '../../../utils/ejercicios';
import { elegirDeRegistro, historialDe, resumenSerie } from '../../../utils/registros';
import CreditoEjercicios from '../../library/CreditoEjercicios';
import GifEjercicio from '../../library/GifEjercicio';
import BarraSesion from '../registro/BarraSesion';

// La rutina en marcha: qué está hecho, qué toca y con cuánto se hizo la última vez
export default function PasosRutina({ avance, registros, sesion, nombreDia, onElegir, onOtro, onTerminar }) {
  const { t, i18n } = useTranslation();
  const idioma = i18n.language === 'es' ? 'es' : 'en';
  const { pasos, hechos, siguiente } = avance;
  const siguienteElegido = siguiente && elegirDeRegistro(siguiente);

  return (
    <View style={styles.pantalla}>
      <ScrollView contentContainerStyle={styles.contenido} showsVerticalScrollIndicator={false}>
        <BarraSesion registros={sesion} dia={nombreDia} />
        <Text style={styles.avance} accessibilityRole="header">{t('routine_progress', { done: hechos, total: pasos.length })}</Text>
        {pasos.map(({ ejercicio, clave, hecho }) => {
          const elegido = elegirDeRegistro(ejercicio);
          const ultimo = historialDe(registros, clave)[0];
          const detalle = !ultimo ? t('first_time_short')
            : t(hecho ? 'done_with' : 'last_time', { summary: resumenSerie(t, ultimo) });
          return (
            <TouchableOpacity key={clave} accessibilityRole="button" style={styles.fila} onPress={() => onElegir(elegido)}>
              <GifEjercicio compacto url={elegido.id && urlGif(elegido.id)} style={styles.miniatura} autoplay={false} />
              <View style={styles.textos}>
                <Text style={styles.nombre}>{elegido[idioma]}</Text>
                <Text style={styles.detalle}>{detalle}</Text>
              </View>
              {hecho && <Ionicons name="checkmark-circle" size={26} color="#88adff" />}
            </TouchableOpacity>
          );
        })}
        <TouchableOpacity accessibilityRole="button" style={styles.otro} onPress={onOtro}>
          <Text style={styles.otroTexto}>{t('add_other_exercise')}</Text>
        </TouchableOpacity>
        <CreditoEjercicios />
      </ScrollView>
      <View style={styles.pie}>
        <TouchableOpacity accessibilityRole="button" style={styles.boton} onPress={siguiente ? () => onElegir(siguienteElegido) : onTerminar}>
          <Text style={styles.botonTexto} numberOfLines={2}>
            {siguiente ? t(hechos ? 'routine_next' : 'routine_first', { name: siguienteElegido[idioma] }) : t('finish_workout')}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  pantalla: { flex: 1 },
  contenido: { paddingHorizontal: 16, paddingBottom: 16 },
  avance: { color: '#fff', fontFamily: 'Lexend_700Bold', fontSize: 18, marginBottom: 6 },
  fila: { flexDirection: 'row', alignItems: 'center', minHeight: 72, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#24282c' },
  miniatura: { width: 56, height: 56, borderRadius: 10 },
  textos: { flex: 1, marginHorizontal: 14 },
  nombre: { color: '#fff', fontFamily: 'Manrope_700Bold', fontSize: 16 },
  detalle: { color: '#aaabad', fontFamily: 'Manrope_500Medium', fontSize: 14, marginTop: 2 },
  otro: { minHeight: 52, justifyContent: 'center' },
  otroTexto: { color: '#88adff', fontFamily: 'Manrope_700Bold', fontSize: 16 },
  pie: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 16, borderTopWidth: 1, borderTopColor: '#24282c' },
  boton: { minHeight: 56, borderRadius: 14, backgroundColor: '#88adff', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14, paddingVertical: 8 },
  botonTexto: { color: '#0c0e10', fontFamily: 'Lexend_700Bold', fontSize: 17, textAlign: 'center' },
});
