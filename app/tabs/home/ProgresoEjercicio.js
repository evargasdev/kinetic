import Ionicons from '@react-native-vector-icons/ionicons';
import React, { useContext, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { fechaCorta, medidasDe, progresoDe } from '../../utils/progreso';
import { redondear, resumenSerie } from '../../utils/registros';
import GraficaProgreso from './GraficaProgreso';

const SIN_MARGEN = { top: 0, bottom: 0 };

// Cómo ha ido un ejercicio: la mejor marca de cada día y la lista de sesiones
export default function ProgresoEjercicio({ registros, clave, nombre, onCerrar }) {
  const { t, i18n } = useTranslation();
  const idioma = i18n.language === 'es' ? 'es' : 'en';
  const margen = useContext(SafeAreaInsetsContext) || SIN_MARGEN;
  const dias = useMemo(() => progresoDe(registros, clave), [registros, clave]);
  const medidas = medidasDe(dias);
  const [medida, setMedida] = useState(medidas[0]);
  const [elegido, setElegido] = useState(dias.length - 1);

  const conUnidad = (valor) => t(medida === 'reps' ? 'value_reps' : 'value_kg', { value: redondear(valor) });
  const mejor = Math.max(...dias.map((d) => d[medida]));
  const cambio = redondear(dias.at(-1)[medida] - dias[0][medida]);
  const resumen = () => {
    if (dias.length < 2) return t('progress_one_day');
    const desde = fechaCorta(dias[0].fecha, idioma);
    if (!cambio) return t('progress_same', { date: desde });
    return t(cambio > 0 ? 'progress_up' : 'progress_down', { change: conUnidad(Math.abs(cambio)), date: desde });
  };

  return (
    <Modal visible animationType="slide" onRequestClose={onCerrar} statusBarTranslucent navigationBarTranslucent>
      <View style={[styles.pantalla, { paddingTop: margen.top, paddingBottom: margen.bottom }]}>
        <View style={styles.cabecera}>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel={t('close')} style={styles.cerrar} onPress={onCerrar}>
            <Ionicons name="close" size={26} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.titulo} numberOfLines={2} accessibilityRole="header">{nombre}</Text>
        </View>

        <ScrollView contentContainerStyle={styles.contenido} showsVerticalScrollIndicator={false}>
          {medidas.length > 1 && (
            <View style={styles.medidas} accessibilityRole="radiogroup">
              {medidas.map((m) => (
                <TouchableOpacity
                  key={m}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: m === medida }}
                  style={[styles.medida, m === medida && styles.medidaActiva]}
                  onPress={() => setMedida(m)}
                >
                  <Text style={[styles.medidaTexto, m === medida && styles.medidaTextoActivo]}>{t(`measure_${m}`)}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}

          <Text style={styles.etiqueta}>{t('best_mark')}</Text>
          <Text style={styles.mejor}>{conUnidad(mejor)}</Text>
          <Text style={[styles.cambio, dias.length > 1 && cambio > 0 && styles.sube]}>{resumen()}</Text>

          {dias.length > 1 && (
            <View style={styles.tarjeta}>
              <Text style={styles.punto}>{fechaCorta(dias[elegido].fecha, idioma)}: {conUnidad(dias[elegido][medida])}</Text>
              <GraficaProgreso dias={dias} medida={medida} elegido={elegido} onElegir={setElegido} idioma={idioma} />
            </View>
          )}
          {medida === 'rm' && <Text style={styles.nota}>{t('rm_note')}</Text>}

          <Text style={styles.subtitulo} accessibilityRole="header">{t('sessions')}</Text>
          {[...dias].reverse().map((dia) => (
            <View key={dia.fecha} style={styles.sesion} accessible>
              <View style={styles.sesionDatos}>
                <Text style={styles.fecha}>{fechaCorta(dia.fecha, idioma)}</Text>
                {dia.series.map((r) => <Text key={r.id} style={styles.serie}>{resumenSerie(t, r)}</Text>)}
              </View>
              <Text style={[styles.valor, dia[medida] === mejor && mejor > 0 && styles.sube]}>{conUnidad(dia[medida])}</Text>
            </View>
          ))}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: '#0c0e10' },
  cabecera: { flexDirection: 'row', alignItems: 'center', minHeight: 56, paddingRight: 16, marginBottom: 8 },
  cerrar: { width: 56, height: 56, alignItems: 'center', justifyContent: 'center' },
  titulo: { flex: 1, color: '#fff', fontFamily: 'Lexend_700Bold', fontSize: 18 },
  contenido: { paddingHorizontal: 16, paddingBottom: 32 },
  medidas: { flexDirection: 'row', backgroundColor: '#171a1c', borderRadius: 12, padding: 4, marginBottom: 20 },
  medida: { flex: 1, minHeight: 44, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  medidaActiva: { backgroundColor: '#88adff' },
  medidaTexto: { color: '#eeeef0', fontFamily: 'Manrope_600SemiBold', fontSize: 15 },
  medidaTextoActivo: { color: '#0c0e10', fontFamily: 'Manrope_700Bold' },
  etiqueta: { color: '#aaabad', fontFamily: 'Manrope_600SemiBold', fontSize: 15 },
  mejor: { color: '#fff', fontFamily: 'Lexend_800ExtraBold', fontSize: 38, lineHeight: 48 },
  cambio: { color: '#eeeef0', fontFamily: 'Manrope_600SemiBold', fontSize: 15, marginBottom: 18 },
  sube: { color: '#88ff88' },
  tarjeta: { backgroundColor: '#171a1c', borderRadius: 16, borderWidth: 1, borderColor: '#24282c', paddingVertical: 14, paddingHorizontal: 6 },
  punto: { color: '#fff', fontFamily: 'Manrope_700Bold', fontSize: 15, marginLeft: 10, marginBottom: 6 },
  nota: { color: '#aaabad', fontFamily: 'Manrope_500Medium', fontSize: 14, lineHeight: 20, marginTop: 10 },
  subtitulo: { color: '#fff', fontFamily: 'Lexend_700Bold', fontSize: 18, marginTop: 26, marginBottom: 6 },
  sesion: { flexDirection: 'row', alignItems: 'center', minHeight: 60, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#24282c' },
  sesionDatos: { flex: 1 },
  fecha: { color: '#fff', fontFamily: 'Manrope_700Bold', fontSize: 15 },
  serie: { color: '#aaabad', fontFamily: 'Manrope_500Medium', fontSize: 14, marginTop: 2 },
  valor: { color: '#eeeef0', fontFamily: 'Lexend_700Bold', fontSize: 16 },
});
