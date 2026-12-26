import React, { useEffect, useState } from 'react';
import { Alert, Modal, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

// react-native-web trae un Alert.alert que no hace nada: en web, los errores no
// se veían y las confirmaciones no respondían. Aquí se muestran como ventana.
// En Android y iOS se sigue usando el aviso del sistema.
export default function AvisosWeb() {
  const [avisos, setAvisos] = useState([]);

  useEffect(() => {
    if (Platform.OS !== 'web') return undefined;
    const original = Alert.alert;
    Alert.alert = (titulo, mensaje, botones, opciones) => setAvisos((previos) => [...previos, {
      id: `${Date.now()}-${Math.random()}`,
      titulo,
      mensaje,
      botones: botones?.length ? botones : [{ text: 'OK' }],
      opciones,
    }]);
    return () => { Alert.alert = original; };
  }, []);

  const aviso = avisos[0];
  if (!aviso) return null;

  const cerrar = (accion) => {
    setAvisos((previos) => previos.filter((a) => a.id !== aviso.id));
    accion?.();
  };
  const cancelar = aviso.botones.find((b) => b.style === 'cancel');
  // Escape: como "Cancelar". Sin ese botón solo se cierra si es un simple aviso
  const salir = () => {
    if (cancelar) cerrar(cancelar.onPress);
    else if (aviso.botones.length === 1) cerrar(aviso.botones[0].onPress);
  };

  return (
    <Modal key={aviso.id} visible transparent animationType="fade" onRequestClose={salir}>
      <View style={styles.fondo}>
        <View style={styles.tarjeta} accessibilityViewIsModal role="alertdialog" aria-label={aviso.titulo}>
          <Text style={styles.titulo}>{aviso.titulo}</Text>
          {!!aviso.mensaje && <Text style={styles.mensaje}>{aviso.mensaje}</Text>}
          <View style={styles.botones}>
            {aviso.botones.map((boton, i) => (
              <TouchableOpacity
                key={i}
                accessibilityRole="button"
                style={[styles.boton, boton.style === 'cancel' && styles.cancelar, boton.style === 'destructive' && styles.peligro]}
                onPress={() => cerrar(boton.onPress)}
              >
                <Text style={[styles.texto, boton.style === 'cancel' && styles.cancelarTexto]}>{boton.text}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fondo: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: 'rgba(0,0,0,0.75)' },
  tarjeta: { width: '100%', maxWidth: 420, backgroundColor: '#171a1c', borderRadius: 16, borderWidth: 1, borderColor: '#24282c', padding: 20 },
  titulo: { color: '#ffffff', fontFamily: 'Lexend_700Bold', fontSize: 18 },
  mensaje: { color: '#eeeef0', fontFamily: 'Manrope_500Medium', fontSize: 15, lineHeight: 22, marginTop: 8 },
  botones: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 20 },
  boton: { flexGrow: 1, minHeight: 48, borderRadius: 10, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: '#88adff' },
  cancelar: { backgroundColor: 'transparent', borderWidth: 1, borderColor: '#46484a' },
  peligro: { backgroundColor: '#ff716c' },
  texto: { color: '#0c0e10', fontFamily: 'Manrope_700Bold', fontSize: 15 },
  cancelarTexto: { color: '#eeeef0' },
});
