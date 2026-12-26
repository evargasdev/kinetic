import Ionicons from '@react-native-vector-icons/ionicons';
import { Image } from 'expo-image';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

// GIF de un ejercicio. Varios no existen en el servidor de la API (404):
// en ese caso se muestra un aviso en lugar de un hueco vacío.
export default function GifEjercicio({ url, style, compacto = false, ...props }) {
  const { t } = useTranslation();
  const [urlRota, setUrlRota] = useState(null);

  if (!url || urlRota === url) {
    return (
      <View style={[styles.aviso, style]}>
        <Ionicons name="barbell-outline" size={compacto ? 24 : 40} color="#88adff" />
        {!compacto && <Text style={styles.texto}>{t('no_animation')}</Text>}
      </View>
    );
  }

  // contain y fondo blanco: los GIF son cuadrados, con fondo blanco, y así no se recortan
  return <Image {...props} source={{ uri: url }} style={[styles.gif, style]} contentFit="contain" onError={() => setUrlRota(url)} />;
}

const styles = StyleSheet.create({
  gif: { backgroundColor: '#fff' },
  aviso: { backgroundColor: '#232629', alignItems: 'center', justifyContent: 'center' },
  texto: { color: '#aaabad', fontFamily: 'Manrope_600SemiBold', fontSize: 14, marginTop: 8 },
});
