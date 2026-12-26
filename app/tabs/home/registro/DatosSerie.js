import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import { urlGif } from '../../../utils/ejercicios';
import { leerSerie } from '../../../utils/entrenamiento';
import { historialDe, resumenSerie, valorar } from '../../../utils/registros';
import CreditoEjercicios from '../../library/CreditoEjercicios';
import GifEjercicio from '../../library/GifEjercicio';
import Contador from './Contador';

// Se parte de la última vez, para que repetir un ejercicio sea un solo toque
const valoresIniciales = (ultimo, equipo) => (ultimo
  ? { series: String(ultimo.series ?? 1), repeticiones: String(ultimo.repeticiones), peso: String(ultimo.peso_kg) }
  : { series: '3', repeticiones: '10', peso: equipo === 'body' ? '0' : '' });

const MENSAJES = { record: 'hint_record', mejora: 'hint_better' };

export default function DatosSerie({ ejercicio, registros, nombreDia, guardando, onGuardar }) {
  const { t, i18n } = useTranslation();
  const idioma = i18n.language === 'es' ? 'es' : 'en';
  const { height } = useWindowDimensions();
  const previos = useMemo(() => historialDe(registros, ejercicio.clave), [registros, ejercicio.clave]);
  const ultimo = previos[0];
  const [form, setForm] = useState(() => valoresIniciales(ultimo, ejercicio.equipo));
  const cambiar = (campo) => (valor) => setForm((previo) => ({ ...previo, [campo]: valor }));

  const datos = leerSerie(form);
  const resultado = datos && valorar(datos, previos);
  const guardar = () => {
    if (!datos) {
      Alert.alert(t('incomplete_fields'), t('invalid_set_msg'));
      return;
    }
    onGuardar(datos, resultado);
  };
  const textoGuardar = datos ? t('save_set_summary', { summary: resumenSerie(t, datos) }) : t('save_btn');
  const pasoPeso = ['barbell', 'cable', 'machine'].includes(ejercicio.equipo) ? 2.5 : 1;

  return (
    <View style={styles.pantalla}>
      <ScrollView contentContainerStyle={styles.contenido} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {ejercicio.id && <GifEjercicio url={urlGif(ejercicio.id)} style={[styles.gif, height < 720 && styles.gifBajo]} />}
        <Text style={styles.nombre} accessibilityRole="header">{ejercicio[idioma]}</Text>
        <Text style={styles.anterior}>
          {ultimo
            ? t('last_time', { summary: resumenSerie(t, ultimo) })
            : t('first_time_hint')}
        </Text>

        <Contador etiqueta={t('weight_per_set_label')} valor={form.peso} onCambiar={cambiar('peso')} paso={pasoPeso} decimal />
        <Contador etiqueta={t('reps_label')} valor={form.repeticiones} onCambiar={cambiar('repeticiones')} minimo={1} />
        <Contador etiqueta={t('sets_label')} valor={form.series} onCambiar={cambiar('series')} minimo={1} />
        {ejercicio.id && <CreditoEjercicios />}
      </ScrollView>

      <View style={styles.pie}>
        <Text style={[styles.aviso, resultado === 'record' && styles.record]} accessibilityLiveRegion="polite">
          {MENSAJES[resultado] ? t(MENSAJES[resultado]) : t('saved_on_day', { day: nombreDia })}
        </Text>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={textoGuardar}
          accessibilityState={{ disabled: guardando, busy: guardando }}
          disabled={guardando}
          style={styles.guardar}
          onPress={guardar}
        >
          {guardando
            ? <ActivityIndicator color="#0c0e10" />
            : <Text style={styles.guardarTexto}>{textoGuardar}</Text>}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  pantalla: { flex: 1 },
  contenido: { paddingHorizontal: 16, paddingBottom: 16 },
  gif: { width: '100%', height: 190, borderRadius: 16, marginBottom: 16 },
  gifBajo: { height: 110 },
  nombre: { color: '#fff', fontFamily: 'Lexend_700Bold', fontSize: 24 },
  anterior: { color: '#aaabad', fontFamily: 'Manrope_500Medium', fontSize: 15, marginTop: 4, marginBottom: 16 },
  pie: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 16, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#33373b' },
  aviso: { color: '#aaabad', fontFamily: 'Manrope_600SemiBold', fontSize: 15, textAlign: 'center', marginBottom: 10 },
  record: { color: '#88ff88' },
  guardar: { minHeight: 56, borderRadius: 14, backgroundColor: '#88adff', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  guardarTexto: { color: '#0c0e10', fontFamily: 'Lexend_700Bold', fontSize: 17, textAlign: 'center' },
});
