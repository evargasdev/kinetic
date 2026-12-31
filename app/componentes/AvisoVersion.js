import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Linking, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { DESCARGA, buscarVersion, posponerVersion } from '../utils/version';

// Tarjeta que aparece solo si hay un APK más nuevo que el instalado
export default function AvisoVersion() {
  const { t } = useTranslation();
  const [version, setVersion] = useState(null);

  useEffect(() => {
    let montado = true;
    buscarVersion().then((nueva) => { if (montado) setVersion(nueva); });
    return () => { montado = false; };
  }, []);

  if (!version) return null;

  const descargar = () => Linking.openURL(DESCARGA).catch(() => Alert.alert(t('error'), t('update_open_error')));
  const posponer = () => {
    posponerVersion(version);
    setVersion(null);
  };

  return (
    <View style={styles.tarjeta}>
      <Text style={styles.titulo} accessibilityLiveRegion="polite">{t('update_title')}</Text>
      <Text style={styles.texto}>{t('update_text', { version })}</Text>
      <View style={styles.botones}>
        <TouchableOpacity accessibilityRole="button" style={[styles.boton, styles.principal]} onPress={descargar}>
          <Text style={styles.principalTexto}>{t('update_download')}</Text>
        </TouchableOpacity>
        <TouchableOpacity accessibilityRole="button" style={styles.boton} onPress={posponer}>
          <Text style={styles.secundarioTexto}>{t('update_later')}</Text>
        </TouchableOpacity>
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
  principal: { backgroundColor: '#88adff' },
  principalTexto: { color: '#0c0e10', fontSize: 15, fontFamily: 'Manrope_700Bold' },
  secundarioTexto: { color: '#88adff', fontSize: 15, fontFamily: 'Manrope_700Bold' },
});
