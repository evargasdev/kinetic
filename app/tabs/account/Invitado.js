import Ionicons from '@react-native-vector-icons/ionicons';
import { useContext, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, TouchableOpacity } from 'react-native';
import { AuthContext } from '../../context/AuthContext';
import Acceso from './Acceso';

const MOTIVOS = {
  progreso: { icono: 'stats-chart-outline', titulo: 'guest_progress_title', texto: 'guest_progress_text' },
  gimnasios: { icono: 'map-outline', titulo: 'guest_gyms_title', texto: 'guest_gyms_text' },
  perfil: { icono: 'person-outline', titulo: 'guest_profile_title', texto: 'guest_profile_text' },
};

// Lo que ve quien aún no tiene cuenta: qué encontrará aquí y cómo conseguirlo
export default function Invitado({ motivo }) {
  const { t, i18n } = useTranslation();
  const [modo, setModo] = useState(null);
  const { icono, titulo, texto } = MOTIVOS[motivo];
  const otroIdioma = i18n.language === 'es' ? { codigo: 'en', nombre: 'English' } : { codigo: 'es', nombre: 'Español' };

  return (
    <ScrollView style={styles.pantalla} contentContainerStyle={styles.contenido}>
      {modo && <Acceso modoInicial={modo} onListo={() => setModo(null)} onCerrar={() => setModo(null)} />}
      <Ionicons name={icono} size={48} color="#88adff" />
      <Text style={styles.titulo} accessibilityRole="header">{t(titulo)}</Text>
      <Text style={styles.texto}>{t(texto)}</Text>
      <TouchableOpacity accessibilityRole="button" style={styles.principal} onPress={() => setModo('crear')}>
        <Text style={styles.principalTexto}>{t('access_create')}</Text>
      </TouchableOpacity>
      <TouchableOpacity accessibilityRole="button" style={styles.enlace} onPress={() => setModo('entrar')}>
        <Text style={styles.enlaceTexto}>{t('access_have_account')}</Text>
      </TouchableOpacity>
      {motivo === 'perfil' && (
        <TouchableOpacity accessibilityRole="button" style={styles.enlace} onPress={() => i18n.changeLanguage(otroIdioma.codigo)}>
          <Text style={styles.enlaceTexto}>{otroIdioma.nombre}</Text>
        </TouchableOpacity>
      )}
    </ScrollView>
  );
}

// La pantalla no se monta sin cuenta: así tampoco pide permisos ni datos antes de tiempo
export const conCuenta = (Pantalla, motivo) => function ConCuenta(props) {
  const { user } = useContext(AuthContext);
  return user ? <Pantalla {...props} /> : <Invitado motivo={motivo} />;
};

const styles = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: '#0c0e10' },
  contenido: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 24, paddingTop: 52, paddingBottom: 130 },
  titulo: { color: '#ffffff', fontFamily: 'Lexend_800ExtraBold', fontSize: 28, lineHeight: 36, marginTop: 16 },
  texto: { color: '#eeeef0', fontFamily: 'Manrope_500Medium', fontSize: 16, lineHeight: 23, marginTop: 8 },
  principal: { minHeight: 56, borderRadius: 14, backgroundColor: '#88adff', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14, marginTop: 28, marginBottom: 6 },
  principalTexto: { color: '#0c0e10', fontFamily: 'Lexend_700Bold', fontSize: 17, textAlign: 'center' },
  enlace: { minHeight: 44, justifyContent: 'center', alignSelf: 'center' },
  enlaceTexto: { color: '#88adff', fontFamily: 'Manrope_700Bold', fontSize: 15 },
});
