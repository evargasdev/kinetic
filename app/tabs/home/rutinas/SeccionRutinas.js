import Ionicons from '@react-native-vector-icons/ionicons';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { CATEGORIAS } from '../../../utils/ejercicios';
import { mensajeDeError } from '../../../utils/errores';
import { zonasDeRegistro } from '../../../utils/registros';

// `rutinas` es null hasta que se cargan
export default function SeccionRutinas({ rutinas, error, onReintentar, onEmpezar, onEditar, onNueva }) {
  const { t, i18n } = useTranslation();
  const idioma = i18n.language === 'es' ? 'es' : 'en';
  if (!rutinas && !error) return null;

  const detalle = ({ ejercicios }) => {
    const zonas = [...new Set(ejercicios.flatMap(zonasDeRegistro))].map((z) => CATEGORIAS[z][idioma]);
    return [t(ejercicios.length === 1 ? 'exercise_one' : 'exercise_many', { total: ejercicios.length }), zonas.join(', ')].filter(Boolean).join(' · ');
  };

  return (
    <View style={styles.seccion}>
      <View style={styles.cabecera}>
        <Text style={styles.titulo} accessibilityRole="header">{t('my_routines')}</Text>
        {rutinas?.length > 0 && (
          <TouchableOpacity accessibilityRole="button" accessibilityLabel={t('new_routine')} style={styles.enlace} onPress={onNueva}>
            <Text style={styles.enlaceTexto}>{t('new_short')}</Text>
          </TouchableOpacity>
        )}
      </View>

      {error ? (
        <View style={styles.vacia}>
          <Text style={styles.texto}>{t('routines_load_error')} {mensajeDeError(error)}</Text>
          <TouchableOpacity accessibilityRole="button" style={styles.enlace} onPress={onReintentar}>
            <Text style={styles.enlaceTexto}>{t('retry')}</Text>
          </TouchableOpacity>
        </View>
      ) : rutinas.length === 0 ? (
        <View style={styles.vacia}>
          <Text style={styles.texto}>{t('routines_empty')}</Text>
          <TouchableOpacity accessibilityRole="button" style={styles.enlace} onPress={onNueva}>
            <Text style={styles.enlaceTexto}>{t('create_routine')}</Text>
          </TouchableOpacity>
        </View>
      ) : rutinas.map((rutina) => (
        <View key={rutina.id} style={styles.fila}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={`${t('start_routine', { name: rutina.nombre })}, ${detalle(rutina)}`}
            style={styles.empezar}
            onPress={() => onEmpezar(rutina)}
          >
            <View style={styles.icono}><Ionicons name="play" size={18} color="#0c0e10" /></View>
            <View style={styles.datos}>
              <Text style={styles.nombre} numberOfLines={1}>{rutina.nombre}</Text>
              <Text style={styles.detalle} numberOfLines={1}>{detalle(rutina)}</Text>
            </View>
          </TouchableOpacity>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel={`${t('edit')}: ${rutina.nombre}`} style={styles.editar} onPress={() => onEditar(rutina)}>
            <Ionicons name="pencil-outline" size={20} color="#88adff" />
          </TouchableOpacity>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  seccion: { marginBottom: 25 },
  cabecera: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 },
  titulo: { color: '#fff', fontFamily: 'Lexend_700Bold', fontSize: 18 },
  enlace: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  enlaceTexto: { color: '#88adff', fontFamily: 'Manrope_700Bold', fontSize: 15 },
  vacia: { backgroundColor: '#171a1c', borderRadius: 16, borderWidth: 1, borderColor: '#24282c', paddingHorizontal: 16, paddingTop: 14, paddingBottom: 4 },
  texto: { color: '#eeeef0', fontFamily: 'Manrope_500Medium', fontSize: 15, lineHeight: 22 },
  fila: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#171a1c', borderRadius: 16, borderWidth: 1, borderColor: '#24282c', marginBottom: 8 },
  empezar: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 68, paddingLeft: 14 },
  icono: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#88adff', alignItems: 'center', justifyContent: 'center', paddingLeft: 2 },
  datos: { flex: 1 },
  nombre: { color: '#fff', fontFamily: 'Lexend_700Bold', fontSize: 16 },
  detalle: { color: '#aaabad', fontFamily: 'Manrope_500Medium', fontSize: 14, marginTop: 2 },
  editar: { width: 52, height: 52, alignItems: 'center', justifyContent: 'center' },
});
