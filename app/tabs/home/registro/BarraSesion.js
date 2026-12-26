import React, { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, Animated, StyleSheet, Text, View } from 'react-native';
import { claveDeRegistro, redondear, volumenDe, zonasDeRegistro } from '../../../utils/registros';

const COLORES = {
  chest: '#ffd166', back: '#88adff', legs: '#ff716c', shoulders: '#88ff88', arms: '#eeeef0', core: '#ffb86c', cardio: '#c9a7ff',
};
const MAX_DISCOS = 8; // por lado, para que quepa en pantallas estrechas

// La sesión del día como una barra: cada ejercicio guardado es un disco.
// El color indica la zona y la altura, cuánto volumen movió.
export default function BarraSesion({ registros, nuevoId, dia }) {
  const { t } = useTranslation();
  const entrada = useRef(new Animated.Value(nuevoId ? 0 : 1)).current;

  useEffect(() => {
    if (!nuevoId) return undefined;
    let vigente = true;
    let animacion;
    AccessibilityInfo.isReduceMotionEnabled().catch(() => false).then((reducir) => {
      if (!vigente) return;
      if (reducir) { entrada.setValue(1); return; }
      animacion = Animated.spring(entrada, { toValue: 1, friction: 6, tension: 60, useNativeDriver: true });
      animacion.start();
    });
    return () => { vigente = false; animacion?.stop(); };
  }, [nuevoId, entrada]);

  const volumen = redondear(registros.reduce((suma, r) => suma + volumenDe(r), 0));
  const mayor = Math.max(...registros.map(volumenDe), 1);
  const ejercicios = new Set(registros.map(claveDeRegistro)).size;
  // Del primero (dentro) al último (fuera). El recién guardado entra siempre por fuera.
  const discos = [...registros]
    .sort((a, b) => (a.id === nuevoId) - (b.id === nuevoId) || (a.creado_el || '').localeCompare(b.creado_el || ''))
    .slice(-MAX_DISCOS);

  const lado = (signo) => discos.map((r) => {
    const estilo = { height: 34 + 38 * (volumenDe(r) / mayor), backgroundColor: COLORES[zonasDeRegistro(r)[0]] || '#8b8d91' };
    const mover = entrada.interpolate({ inputRange: [0, 1], outputRange: [signo * 90, 0] });
    return r.id === nuevoId
      ? <Animated.View key={r.id} style={[styles.disco, estilo, { transform: [{ translateX: mover }] }]} />
      : <View key={r.id} style={[styles.disco, estilo]} />;
  });

  const resumen = registros.length
    ? t('session_summary', { day: dia, exercises: t(ejercicios === 1 ? 'exercise_one' : 'exercise_many', { total: ejercicios }), volume: volumen })
    : t('session_empty');

  return (
    <View style={styles.caja}>
      <View style={styles.barra} accessible={false} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        <View style={styles.eje} />
        <View style={[styles.lado, styles.izquierda]}>{lado(-1).reverse()}</View>
        <View style={styles.centro} />
        <View style={styles.lado}>{lado(1)}</View>
      </View>
      <Text style={styles.resumen}>{resumen}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  caja: { alignItems: 'center', paddingVertical: 12, overflow: 'hidden' },
  barra: { height: 76, width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  eje: { position: 'absolute', left: '6%', right: '6%', height: 6, borderRadius: 3, backgroundColor: '#5b5f64' },
  lado: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 2 },
  izquierda: { justifyContent: 'flex-end' },
  centro: { width: 72, height: 12, marginHorizontal: 2, borderRadius: 2, borderLeftWidth: 6, borderRightWidth: 6, borderColor: '#aaabad' },
  disco: { width: 12, borderRadius: 4 },
  resumen: { color: '#eeeef0', fontFamily: 'Manrope_600SemiBold', fontSize: 15, textAlign: 'center', marginTop: 8 },
});
