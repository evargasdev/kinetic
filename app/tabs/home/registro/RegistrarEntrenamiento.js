import Ionicons from '@react-native-vector-icons/ionicons';
import React, { useContext, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, KeyboardAvoidingView, Modal, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { supabase } from '../../../supabaseClient';
import { mensajeDeError } from '../../../utils/errores';
import { ultimosDias } from '../../../utils/fechas';
import { elegirDeRegistro } from '../../../utils/registros';
import { avanceDeRutina } from '../../../utils/rutinas';
import Acceso from '../../account/Acceso';
import PasosRutina from '../rutinas/PasosRutina';
import DatosSerie from './DatosSerie';
import ElegirEjercicio from './ElegirEjercicio';
import SerieGuardada from './SerieGuardada';

const SIN_MARGEN = { top: 0, bottom: 0 };

// Elegir → ajustar → guardado, y vuelta a elegir sin salir de la ventana.
// Con `rutina`, lo que se elige son sus ejercicios, uno tras otro.
export default function RegistrarEntrenamiento({ registros, categoriaInicial = null, rutina = null, onGuardado, onCerrar }) {
  const { t, i18n } = useTranslation();
  const idioma = i18n.language === 'es' ? 'es' : 'en';
  const margen = useContext(SafeAreaInsetsContext) || SIN_MARGEN;
  const [dias] = useState(() => ultimosDias().map((dia, i) => ({
    fecha: dia.fecha,
    nombre: i === 0 ? t('today') : i === 1 ? t('yesterday') : dia[idioma],
  })));
  const [fecha, setFecha] = useState(dias[0].fecha);
  const [categoria, setCategoria] = useState(categoriaInicial);
  const [ejercicio, setEjercicio] = useState(null);
  const [guardado, setGuardado] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const [fueraDeRutina, setFueraDeRutina] = useState(false); // añadir otro ejercicio con la rutina en marcha
  const [pendiente, setPendiente] = useState(null); // serie que espera a que haya cuenta
  const enviando = useRef(false); // evita guardar dos veces con un doble toque

  const sesion = registros.filter((r) => r.fecha === fecha);
  const nombreDia = dias.find((d) => d.fecha === fecha).nombre;
  const avance = rutina && avanceDeRutina(rutina, sesion);
  const siguiente = avance?.siguiente && elegirDeRegistro(avance.siguiente);

  const guardar = async (datos, resultado) => {
    if (enviando.current) return;
    enviando.current = true;
    setGuardando(true);
    try {
      const { data: { user }, error: fallo } = await supabase.auth.getUser();
      if (!user) {
        // Sin red también falta el usuario, pero ahí hay cuenta: no se pide otra
        if (fallo && fallo.name !== 'AuthSessionMissingError') throw fallo;
        setPendiente(datos);
        return;
      }
      const { data, error } = await supabase
        .from('registro_progreso')
        .insert([{
          usuario_id: user.id,
          ejercicio_api_id: ejercicio.id ?? ejercicio.idAntiguo ?? null,
          nombre_ejercicio: ejercicio.original,
          ...datos,
          fecha,
        }])
        .select('*')
        .single();
      if (error) throw error;
      onGuardado(data);
      setGuardado({ registro: data, resultado });
    } catch (error) {
      Alert.alert(t('error_logged'), `${t('workout_save_error')}\n\n${mensajeDeError(error)}`);
    } finally {
      enviando.current = false;
      setGuardando(false);
    }
  };

  // No se compara con el historial: quien ya tenía cuenta puede haber hecho antes ese ejercicio
  const conCuentaLista = () => { setPendiente(null); guardar(pendiente, null); };

  const elegirOtro = () => { setGuardado(null); setEjercicio(null); setCategoria(null); setFueraDeRutina(false); };
  const seguirRutina = () => { setGuardado(null); setEjercicio(siguiente); setFueraDeRutina(false); };
  const hayAtras = !guardado && Boolean(ejercicio || fueraDeRutina);
  const volver = () => {
    if (guardando) return;
    if (!hayAtras) onCerrar();
    else if (ejercicio) setEjercicio(null);
    else setFueraDeRutina(false);
  };

  return (
    <Modal visible animationType="slide" onRequestClose={volver} statusBarTranslucent navigationBarTranslucent>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={[styles.pantalla, { paddingTop: margen.top, paddingBottom: margen.bottom }]}
      >
        {pendiente && <Acceso guardando onListo={conCuentaLista} onCerrar={() => setPendiente(null)} />}
        <View style={styles.cabecera}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={hayAtras ? t('back_to_exercises') : t('close')}
            style={styles.volver}
            onPress={volver}
          >
            <Ionicons name={hayAtras ? 'arrow-back' : 'close'} size={26} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.titulo} numberOfLines={1}>{rutina?.nombre ?? t('register_workout_btn')}</Text>
        </View>

        {guardado ? (
          <SerieGuardada
            {...guardado}
            sesion={sesion}
            nombreDia={nombreDia}
            enRutina={Boolean(rutina)}
            siguiente={siguiente?.[idioma]}
            onSiguiente={seguirRutina}
            onOtro={elegirOtro}
            onTerminar={onCerrar}
          />
        ) : ejercicio ? (
          <DatosSerie ejercicio={ejercicio} registros={registros} nombreDia={nombreDia} guardando={guardando} onGuardar={guardar} />
        ) : rutina && !fueraDeRutina ? (
          <PasosRutina
            avance={avance}
            registros={registros}
            sesion={sesion}
            nombreDia={nombreDia}
            onElegir={setEjercicio}
            onOtro={() => setFueraDeRutina(true)}
            onTerminar={onCerrar}
          />
        ) : (
          <ElegirEjercicio
            registros={registros}
            sesion={sesion}
            dias={dias}
            fecha={fecha}
            onFecha={setFecha}
            categoriaInicial={categoria}
            onElegir={setEjercicio}
          />
        )}
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: '#0c0e10' },
  cabecera: { flexDirection: 'row', alignItems: 'center', minHeight: 56, paddingRight: 16, marginBottom: 8 },
  volver: { width: 56, height: 56, alignItems: 'center', justifyContent: 'center' },
  titulo: { flex: 1, color: '#fff', fontFamily: 'Lexend_700Bold', fontSize: 18 },
});
