import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

// Fila de filtros de un solo valor. Pulsar el que está activo lo quita.
export default function FilaFiltros({ titulo, opciones, nombres, idioma, valor, onCambiar, textoTodos }) {
  const lista = textoTodos ? [null, ...opciones] : opciones;
  return (
    <View style={styles.fila}>
      {titulo && <Text style={styles.titulo}>{titulo}</Text>}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {lista.map((opcion) => {
          const activa = valor === opcion;
          return (
            <TouchableOpacity
              key={opcion ?? 'todos'}
              accessibilityRole="button"
              accessibilityState={{ selected: activa }}
              hitSlop={{ top: 6, bottom: 6 }}
              style={[styles.chip, activa && styles.chipActivo]}
              onPress={() => onCambiar(activa ? null : opcion)}
            >
              <Text style={[styles.texto, activa && styles.textoActivo]}>{opcion ? nombres[opcion][idioma] : textoTodos}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  fila: { marginBottom: 14 },
  titulo: { color: '#aaabad', fontFamily: 'Manrope_600SemiBold', fontSize: 13, marginBottom: 8 },
  chip: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, backgroundColor: '#232629', marginRight: 10, borderWidth: 1, borderColor: '#333' },
  chipActivo: { backgroundColor: '#88adff', borderColor: '#88adff' },
  texto: { color: '#aaabad', fontFamily: 'Manrope_600SemiBold', fontSize: 14 },
  textoActivo: { color: '#002052', fontWeight: 'bold' },
});
