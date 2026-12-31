import Ionicons from '@react-native-vector-icons/ionicons';
import React, { useContext, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { AuthContext } from '../../context/AuthContext';
import { supabase } from '../../supabaseClient';
import { mensajeDeError } from '../../utils/errores';

// Hasta 6: tras seis días seguidos Kinetic sugiere descansar
const OPCIONES = [1, 2, 3, 4, 5, 6];

// Días que se quiere entrenar de cada 7. Se guarda en la cuenta, no en el teléfono
export default function MetaSemanal({ dias }) {
  const { t } = useTranslation();
  const { user } = useContext(AuthContext);
  const [elegida, setElegida] = useState(); // undefined: vale la de la cuenta
  const [eligiendo, setEligiendo] = useState(false);
  const meta = elegida === undefined ? user?.user_metadata?.meta_semanal : elegida;

  const guardar = async (nueva) => {
    const anterior = meta ?? null;
    setElegida(nueva);
    setEligiendo(false);
    const { error } = await supabase.auth.updateUser({ data: { meta_semanal: nueva } }).catch((fallo) => ({ error: fallo }));
    if (!error) return;
    setElegida(anterior);
    Alert.alert(t('error'), `${t('goal_save_error')}\n\n${mensajeDeError(error)}`);
  };

  if (eligiendo) {
    return (
      <View style={styles.meta}>
        <Text style={styles.texto}>{t('goal_question')}</Text>
        <View style={styles.opciones}>
          {OPCIONES.map((n) => (
            <TouchableOpacity
              key={n}
              accessibilityRole="button"
              accessibilityLabel={t(n === 1 ? 'goal_day' : 'goal_days', { total: n })}
              accessibilityState={{ selected: n === meta }}
              style={[styles.opcion, n === meta && styles.activa]}
              onPress={() => guardar(n)}
            >
              <Text style={[styles.numero, n === meta && styles.numeroActivo]}>{n}</Text>
            </TouchableOpacity>
          ))}
        </View>
        {meta
          ? <Enlace texto={t('goal_remove')} onPress={() => guardar(null)} />
          : <Enlace texto={t('cancel')} onPress={() => setEligiendo(false)} />}
      </View>
    );
  }

  if (!meta) return <View style={styles.meta}><Enlace texto={t('goal_set')} onPress={() => setEligiendo(true)} /></View>;

  const cumplida = dias >= meta;
  return (
    <View style={[styles.meta, styles.linea]}>
      {cumplida && <Ionicons name="checkmark-circle" size={22} color="#88ff88" />}
      <Text style={[styles.texto, styles.crece, cumplida && styles.cumplida]}>{t(cumplida ? 'goal_done' : 'goal_progress', { done: dias, total: meta })}</Text>
      <Enlace texto={t('goal_change')} onPress={() => setEligiendo(true)} />
    </View>
  );
}

const Enlace = ({ texto, onPress }) => (
  <TouchableOpacity accessibilityRole="button" style={styles.enlace} onPress={onPress}>
    <Text style={styles.enlaceTexto}>{texto}</Text>
  </TouchableOpacity>
);

const styles = StyleSheet.create({
  meta: { borderTopWidth: 1, borderTopColor: '#24282c', marginTop: 10, paddingTop: 6 },
  linea: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  crece: { flex: 1 },
  texto: { color: '#ffffff', fontFamily: 'Manrope_700Bold', fontSize: 16, lineHeight: 22 },
  cumplida: { color: '#88ff88' },
  opciones: { flexDirection: 'row', gap: 6, marginTop: 10 },
  opcion: { flex: 1, minHeight: 48, borderRadius: 12, backgroundColor: '#24282c', alignItems: 'center', justifyContent: 'center' },
  activa: { backgroundColor: '#88adff' },
  numero: { color: '#ffffff', fontFamily: 'Lexend_700Bold', fontSize: 17 },
  numeroActivo: { color: '#0c0e10' },
  enlace: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  enlaceTexto: { color: '#88adff', fontFamily: 'Manrope_700Bold', fontSize: 15 },
});
