import React from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, StyleSheet, Text, TouchableOpacity } from 'react-native';
import { URL_CREDITO } from '../../utils/ejercicios';

// Las condiciones de la API gratuita exigen este crédito: no quitarlo
export default function CreditoEjercicios() {
  const { t } = useTranslation();
  return (
    <TouchableOpacity accessibilityRole="link" style={styles.boton} onPress={() => Linking.openURL(URL_CREDITO).catch(() => {})}>
      <Text style={styles.texto}>{t('exercise_credit')}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  boton: { paddingVertical: 16, alignItems: 'center' },
  texto: { color: '#aaabad', fontFamily: 'Manrope_400Regular', fontSize: 12, textDecorationLine: 'underline' },
});
