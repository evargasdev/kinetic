import Ionicons from '@react-native-vector-icons/ionicons';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';

const numero = (valor) => Number(String(valor).replace(',', '.')) || 0;

// Número grande con − y +. También se puede escribir.
export default function Contador({ etiqueta, valor, onCambiar, paso = 1, minimo = 0, decimal = false }) {
  const { t } = useTranslation();
  const mover = (cantidad) => onCambiar(String(Math.max(minimo, Math.round((numero(valor) + cantidad) * 100) / 100)));
  const enMinimo = valor !== '' && numero(valor) <= minimo;

  return (
    <View style={styles.fila}>
      <Text style={styles.etiqueta}>{etiqueta}</Text>
      <View style={styles.controles}>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={t('decrease', { field: etiqueta })}
          accessibilityState={{ disabled: enMinimo }}
          disabled={enMinimo}
          style={[styles.boton, enMinimo && styles.apagado]}
          onPress={() => mover(-paso)}
        >
          <Ionicons name="remove" size={24} color="#fff" />
        </TouchableOpacity>
        <TextInput
          accessibilityLabel={etiqueta}
          style={styles.valor}
          value={valor}
          onChangeText={onCambiar}
          keyboardType={decimal ? 'decimal-pad' : 'number-pad'}
          placeholder="0"
          placeholderTextColor="#aaabad"
          maxLength={6}
          selectTextOnFocus
        />
        <TouchableOpacity accessibilityRole="button" accessibilityLabel={t('increase', { field: etiqueta })} style={styles.boton} onPress={() => mover(paso)}>
          <Ionicons name="add" size={24} color="#fff" />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fila: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 8 },
  etiqueta: { flex: 1, color: '#eeeef0', fontFamily: 'Manrope_600SemiBold', fontSize: 16, paddingRight: 8 },
  controles: { flexDirection: 'row', alignItems: 'center' },
  boton: { width: 52, height: 52, borderRadius: 26, backgroundColor: '#24282c', alignItems: 'center', justifyContent: 'center' },
  apagado: { opacity: 0.35 },
  valor: { width: 96, color: '#fff', fontFamily: 'Lexend_700Bold', fontSize: 30, textAlign: 'center', paddingVertical: 4 },
});
