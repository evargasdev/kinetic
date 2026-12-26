import Ionicons from '@react-native-vector-icons/ionicons';
import React, { useContext, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { mensajeDeError } from '../../../utils/errores';
import { claveDeRegistro, nombreDeRegistro } from '../../../utils/registros';
import { MAX_EJERCICIOS, MAX_NOMBRE, borrarRutina, guardarRutina, paraRutina } from '../../../utils/rutinas';
import ElegirEjercicio from '../registro/ElegirEjercicio';

const SIN_MARGEN = { top: 0, bottom: 0 };

// Crea una rutina o cambia una existente (si trae id)
export default function EditarRutina({ rutina, registros, onGuardada, onBorrada, onCerrar }) {
  const { t, i18n } = useTranslation();
  const idioma = i18n.language === 'es' ? 'es' : 'en';
  const margen = useContext(SafeAreaInsetsContext) || SIN_MARGEN;
  const [nombre, setNombre] = useState(rutina.nombre ?? '');
  const [ejercicios, setEjercicios] = useState(rutina.ejercicios ?? []);
  const [eligiendo, setEligiendo] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const enviando = useRef(false); // evita guardar dos veces con un doble toque

  const cambiada = nombre !== (rutina.nombre ?? '') || ejercicios !== rutina.ejercicios;
  const lista = nombre.trim().length > 0 && ejercicios.length > 0;
  const falta = !ejercicios.length ? t('routine_needs_exercise') : !nombre.trim() ? t('routine_needs_name') : null;

  const mover = (i, salto) => setEjercicios((previos) => {
    const nuevos = [...previos];
    [nuevos[i], nuevos[i + salto]] = [nuevos[i + salto], nuevos[i]];
    return nuevos;
  });
  const quitar = (i) => setEjercicios((previos) => previos.filter((_, j) => j !== i));
  const anadir = (elegido) => {
    setEligiendo(false);
    // Repetido no se añade: el avance de la rutina va por ejercicio
    setEjercicios((previos) => (previos.some((e) => claveDeRegistro(e) === elegido.clave) ? previos : [...previos, paraRutina(elegido)]));
  };

  const enviar = async (accion, clave) => {
    if (enviando.current) return;
    enviando.current = true;
    setOcupado(true);
    try {
      await accion();
    } catch (error) {
      Alert.alert(t('error'), `${t(clave)}\n\n${mensajeDeError(error)}`);
      enviando.current = false;
      setOcupado(false);
    }
  };
  const guardar = () => enviar(async () => onGuardada(await guardarRutina({ id: rutina.id, nombre, ejercicios })), 'routine_save_error');
  const borrar = () => Alert.alert(t('routine_delete_title'), t('routine_delete_msg', { name: rutina.nombre }), [
    { text: t('cancel'), style: 'cancel' },
    { text: t('delete'), style: 'destructive', onPress: () => enviar(async () => { await borrarRutina(rutina.id); onBorrada(rutina.id); }, 'routine_delete_error') },
  ]);

  const volver = () => {
    if (ocupado) return;
    if (eligiendo) { setEligiendo(false); return; }
    if (!cambiada) { onCerrar(); return; }
    Alert.alert(t('discard_title'), t('discard_msg'), [
      { text: t('keep_editing'), style: 'cancel' },
      { text: t('discard'), style: 'destructive', onPress: onCerrar },
    ]);
  };

  return (
    <Modal visible animationType="slide" onRequestClose={volver} statusBarTranslucent navigationBarTranslucent>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={[styles.pantalla, { paddingTop: margen.top, paddingBottom: margen.bottom }]}
      >
        <View style={styles.cabecera}>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel={eligiendo ? t('back_to_routine') : t('close')} style={styles.volver} onPress={volver}>
            <Ionicons name={eligiendo ? 'arrow-back' : 'close'} size={26} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.titulo} accessibilityRole="header">
            {eligiendo ? t('add_exercise') : t(rutina.id ? 'edit_routine' : 'new_routine')}
          </Text>
        </View>

        {eligiendo ? <ElegirEjercicio registros={registros} onElegir={anadir} /> : (
          <>
            <ScrollView contentContainerStyle={styles.contenido} keyboardShouldPersistTaps="handled">
              <Text style={styles.etiqueta}>{t('routine_name')}</Text>
              <TextInput
                style={styles.campo}
                value={nombre}
                onChangeText={setNombre}
                placeholder={t('routine_name_example')}
                placeholderTextColor="#aaabad"
                maxLength={MAX_NOMBRE}
                editable={!ocupado}
                accessibilityLabel={t('routine_name')}
              />

              <Text style={[styles.etiqueta, styles.ejercicios]}>{t('routine_exercises')}</Text>
              {ejercicios.map((ejercicio, i) => {
                const texto = nombreDeRegistro(ejercicio, idioma);
                return (
                  <View key={claveDeRegistro(ejercicio)} style={styles.fila}>
                    <Text style={styles.nombre}>{texto}</Text>
                    <Accion icono="arrow-up" texto={t('move_up', { name: texto })} onPress={() => mover(i, -1)} disabled={i === 0} />
                    <Accion icono="arrow-down" texto={t('move_down', { name: texto })} onPress={() => mover(i, 1)} disabled={i === ejercicios.length - 1} />
                    <Accion icono="close" texto={t('remove_exercise', { name: texto })} onPress={() => quitar(i)} />
                  </View>
                );
              })}
              {ejercicios.length < MAX_EJERCICIOS && (
                <TouchableOpacity accessibilityRole="button" style={styles.anadir} onPress={() => setEligiendo(true)}>
                  <Ionicons name="add" size={22} color="#88adff" />
                  <Text style={styles.anadirTexto}>{t('add_exercise')}</Text>
                </TouchableOpacity>
              )}

              {!!rutina.id && (
                <TouchableOpacity accessibilityRole="button" style={styles.borrar} onPress={borrar} disabled={ocupado}>
                  <Text style={styles.borrarTexto}>{t('delete_routine')}</Text>
                </TouchableOpacity>
              )}
            </ScrollView>

            <View style={styles.pie}>
              {!!falta && <Text style={styles.falta}>{falta}</Text>}
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel={t('save_routine')}
                accessibilityState={{ disabled: !lista || ocupado, busy: ocupado }}
                disabled={!lista || ocupado}
                style={[styles.guardar, !lista && styles.guardarInactivo]}
                onPress={guardar}
              >
                {ocupado
                  ? <ActivityIndicator color="#0c0e10" />
                  : <Text style={[styles.guardarTexto, !lista && styles.guardarTextoInactivo]}>{t('save_routine')}</Text>}
              </TouchableOpacity>
            </View>
          </>
        )}
      </KeyboardAvoidingView>
    </Modal>
  );
}

function Accion({ icono, texto, onPress, disabled = false }) {
  return (
    <TouchableOpacity accessibilityRole="button" accessibilityLabel={texto} accessibilityState={{ disabled }} disabled={disabled} style={[styles.accion, disabled && styles.accionInactiva]} onPress={onPress}>
      <Ionicons name={icono} size={20} color="#eeeef0" />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: '#0c0e10' },
  cabecera: { flexDirection: 'row', alignItems: 'center', minHeight: 56, paddingRight: 16, marginBottom: 8 },
  volver: { width: 56, height: 56, alignItems: 'center', justifyContent: 'center' },
  titulo: { flex: 1, color: '#fff', fontFamily: 'Lexend_700Bold', fontSize: 18 },
  contenido: { paddingHorizontal: 16, paddingBottom: 24 },
  etiqueta: { color: '#aaabad', fontFamily: 'Manrope_600SemiBold', fontSize: 15, marginBottom: 8 },
  ejercicios: { marginTop: 24, marginBottom: 0 },
  campo: { minHeight: 52, backgroundColor: '#24282c', color: '#fff', borderRadius: 12, paddingHorizontal: 16, fontFamily: 'Manrope_600SemiBold', fontSize: 17 },
  fila: { flexDirection: 'row', alignItems: 'center', minHeight: 60, borderBottomWidth: 1, borderBottomColor: '#24282c' },
  nombre: { flex: 1, color: '#fff', fontFamily: 'Manrope_700Bold', fontSize: 16, paddingVertical: 10, paddingRight: 8 },
  accion: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  accionInactiva: { opacity: 0.3 },
  anadir: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 56 },
  anadirTexto: { color: '#88adff', fontFamily: 'Manrope_700Bold', fontSize: 16 },
  borrar: { minHeight: 48, justifyContent: 'center', marginTop: 28 },
  borrarTexto: { color: '#ff716c', fontFamily: 'Manrope_700Bold', fontSize: 16 },
  pie: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 16, borderTopWidth: 1, borderTopColor: '#24282c' },
  falta: { color: '#aaabad', fontFamily: 'Manrope_600SemiBold', fontSize: 15, textAlign: 'center', marginBottom: 10 },
  guardar: { minHeight: 56, borderRadius: 14, backgroundColor: '#88adff', alignItems: 'center', justifyContent: 'center' },
  guardarInactivo: { backgroundColor: '#24282c' },
  guardarTexto: { color: '#0c0e10', fontFamily: 'Lexend_700Bold', fontSize: 17 },
  guardarTextoInactivo: { color: '#aaabad' },
});
