import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

// Aviso de Inicio con una acción principal y, si se pasa, otra para dejarlo
export default function TarjetaAviso({ titulo, texto, boton, onPress, ocupado = false, dejar, onDejar }) {
  return (
    <View style={styles.tarjeta}>
      <Text style={styles.titulo} accessibilityLiveRegion="polite">{titulo}</Text>
      <Text style={styles.texto}>{texto}</Text>
      <View style={styles.botones}>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityState={{ disabled: ocupado, busy: ocupado }}
          style={[styles.boton, styles.principal, ocupado && styles.ocupado]}
          onPress={onPress}
          disabled={ocupado}
        >
          <Text style={styles.principalTexto}>{boton}</Text>
        </TouchableOpacity>
        {!!dejar && (
          <TouchableOpacity accessibilityRole="button" style={styles.boton} onPress={onDejar}>
            <Text style={styles.secundarioTexto}>{dejar}</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tarjeta: { backgroundColor: '#171a1c', borderRadius: 16, borderWidth: 1, borderColor: '#88adff', padding: 16, marginBottom: 16 },
  titulo: { color: '#ffffff', fontSize: 16, fontFamily: 'Lexend_700Bold' },
  texto: { color: '#eeeef0', fontSize: 15, lineHeight: 21, fontFamily: 'Manrope_500Medium', marginTop: 4 },
  botones: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  boton: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 20, borderRadius: 10 },
  ocupado: { opacity: 0.6 },
  principal: { backgroundColor: '#88adff' },
  principalTexto: { color: '#0c0e10', fontSize: 15, fontFamily: 'Manrope_700Bold' },
  secundarioTexto: { color: '#88adff', fontSize: 15, fontFamily: 'Manrope_700Bold' },
});
