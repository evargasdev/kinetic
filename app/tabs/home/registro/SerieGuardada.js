import React from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { nombreDeRegistro, resumenSerie } from '../../../utils/registros';
import BarraSesion from './BarraSesion';

const TITULOS = { record: 'result_record', mejora: 'result_better', primera: 'result_first' };

export default function SerieGuardada({ registro, resultado, sesion, nombreDia, onOtro, onTerminar }) {
  const { t, i18n } = useTranslation();
  const idioma = i18n.language === 'es' ? 'es' : 'en';

  return (
    <View style={styles.pantalla}>
      <ScrollView contentContainerStyle={styles.contenido}>
        <BarraSesion registros={sesion} nuevoId={registro.id} dia={nombreDia} />
        <Text style={[styles.titulo, resultado === 'record' && styles.record]} accessibilityRole="header" accessibilityLiveRegion="polite">
          {t(TITULOS[resultado] || 'result_saved')}
        </Text>
        <Text style={styles.detalle}>{nombreDeRegistro(registro, idioma)}</Text>
        <Text style={styles.detalle}>{resumenSerie(t, registro)}</Text>
        {resultado === 'record' && <Text style={styles.marca}>{t('new_1rm', { weight: registro.pr_calculado_1rm })}</Text>}
      </ScrollView>
      <View style={styles.pie}>
        <TouchableOpacity accessibilityRole="button" style={styles.otro} onPress={onOtro}>
          <Text style={styles.otroTexto}>{t('add_another')}</Text>
        </TouchableOpacity>
        <TouchableOpacity accessibilityRole="button" style={styles.terminar} onPress={onTerminar}>
          <Text style={styles.terminarTexto}>{t('finish_workout')}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  pantalla: { flex: 1 },
  contenido: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 16 },
  titulo: { color: '#fff', fontFamily: 'Lexend_800ExtraBold', fontSize: 32, textAlign: 'center', marginTop: 32, marginBottom: 12 },
  record: { color: '#88ff88' },
  detalle: { color: '#eeeef0', fontFamily: 'Manrope_500Medium', fontSize: 17, lineHeight: 26, textAlign: 'center' },
  marca: { color: '#88ff88', fontFamily: 'Manrope_700Bold', fontSize: 17, textAlign: 'center', marginTop: 8 },
  pie: { paddingHorizontal: 16, paddingBottom: 16, gap: 8 },
  otro: { minHeight: 56, borderRadius: 14, backgroundColor: '#88adff', alignItems: 'center', justifyContent: 'center' },
  otroTexto: { color: '#0c0e10', fontFamily: 'Lexend_700Bold', fontSize: 17 },
  terminar: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  terminarTexto: { color: '#88adff', fontFamily: 'Manrope_700Bold', fontSize: 16 },
});
