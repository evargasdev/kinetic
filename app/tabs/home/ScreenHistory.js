import Ionicons from '@react-native-vector-icons/ionicons';
import AwesomeIcon from "@react-native-vector-icons/material-design-icons";
import { useFocusEffect } from "@react-navigation/native";
import React, { useCallback, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import i18n from "../../i18n";
import { supabase } from "../../supabaseClient";
import { errorApp, mensajeDeError } from "../../utils/errores";
import { cargarRegistros } from "../../utils/historial";
import { claveDeRegistro, nombreDeRegistro } from "../../utils/registros";
import { sugerirZona, textoSugerencia } from "../../utils/resumen";
import { cargarRutinas, ejerciciosDeSesion } from "../../utils/rutinas";
import DiaEntrenado from "./historial/DiaEntrenado";
import GraficaPeso from "./historial/GraficaPeso";
import ModalEditarRegistro from "./ModalEditarRegistro";
import ProgresoEjercicio from "./ProgresoEjercicio";
import RegistrarEntrenamiento from "./registro/RegistrarEntrenamiento";
import EditarRutina from "./rutinas/EditarRutina";
import SeccionRutinas from "./rutinas/SeccionRutinas";

export default function ScreenHistory() {
  const { t } = useTranslation(); 
  const [loading, setLoading] = useState(true);
  const [registrando, setRegistrando] = useState(null); // null o { categoria }
  const pagina = useRef(null);
  const [rutinas, setRutinas] = useState(null); // null: aún no se han cargado
  const [errorRutinas, setErrorRutinas] = useState(null);
  const [rutinaEditando, setRutinaEditando] = useState(null);
  const [viendoProgreso, setViendoProgreso] = useState(null);
  
  // --- NUEVO ESTADO PARA PAGINACIÓN DEL HISTORIAL ---
  const [limiteDiasVisibles, setLimiteDiasVisibles] = useState(7); 
  
  const [historySessions, setHistorySessions] = useState([]);
  const [registroEditando, setRegistroEditando] = useState(null);
  const [borrandoId, setBorrandoId] = useState(null);
  
  const lang = i18n.language === 'es' ? 'es' : 'en';

  // --- SUGERENCIA SEGÚN LO QUE HAS ENTRENADO ---
  const sugerencia = sugerirZona(historySessions);
  const sugerenciaHoy = textoSugerencia(t, lang, sugerencia);

  const nombreEnMayusculas = (registro) => nombreDeRegistro(registro, lang).toUpperCase();

  useFocusEffect(
    useCallback(() => {
      fetchSupabaseHistory();
      leerRutinas();
    }, [])
  );

  const fetchSupabaseHistory = async ({ silencioso = false } = {}) => {
    try {
      if (!silencioso) setLoading(true);
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setHistorySessions(await cargarRegistros(user.id));
      }
    } catch (error) {
      console.error("Error cargando historial:", error.message);
    } finally { 
      setLoading(false);
    }
  };

  const leerRutinas = async () => {
    setErrorRutinas(null);
    try {
      setRutinas(await cargarRutinas());
    } catch (error) {
      setErrorRutinas(error);
    }
  };
  const guardarEnLista = (guardada) => {
    pagina.current?.scrollTo({ y: 0, animated: true }); // las rutinas están arriba: que se vea dónde quedó
    setRutinas((previas) => [...(previas ?? []).filter((r) => r.id !== guardada.id), guardada].sort((a, b) => a.nombre.localeCompare(b.nombre)));
    setRutinaEditando(null);
  };

  const cerrarRegistro = () => {
    setRegistrando(null);
    fetchSupabaseHistory({ silencioso: true });
  };

  const borrarRegistro = async (id) => {
    try {
      setBorrandoId(id);
      const { data, error } = await supabase.from("registro_progreso").delete().eq("id", id).select("id");
      if (error) throw error;
      // RLS no da error si la fila ya no existe o no es del usuario: devuelve 0 filas
      if (!data?.length) throw errorApp("record_not_found");
      setHistorySessions(prev => prev.filter(r => r.id !== id));
    } catch (error) {
      Alert.alert(t("error"), `${t("delete_record_error")}\n\n${mensajeDeError(error)}`);
    } finally {
      setBorrandoId(null);
    }
  };

  const confirmarBorrado = (item) => {
    Alert.alert(
      t("delete_record_title"),
      t("delete_record_msg", { name: nombreEnMayusculas(item), date: item.fecha }),
      [
        { text: t("cancel"), style: "cancel" },
        { text: t("delete"), style: "destructive", onPress: () => borrarRegistro(item.id) },
      ]
    );
  };

  const groupedHistory = historySessions.reduce((acc, curr) => {
    const date = curr.fecha || "0000-00-00";
    if (!acc[date]) {
      acc[date] = { dateStr: date, volumenDia: 0, items: [] };
    }
    acc[date].items.push(curr);
    acc[date].volumenDia += parseFloat(curr.volumen_total || 0);
    return acc;
  }, {});

  const diasAgrupados = Object.values(groupedHistory).sort((a, b) => new Date(b.dateStr) - new Date(a.dateStr));

  const volumenAcumulado = historySessions.reduce((acc, item) => acc + (parseFloat(item.volumen_total) || 0), 0);

  // --- LÓGICA DE PAGINACIÓN ---
  const diasVisiblesUI = diasAgrupados.slice(0, limiteDiasVisibles);
  const hayMasDias = limiteDiasVisibles < diasAgrupados.length;

  const cargarMasDias = () => {
    setLimiteDiasVisibles(prev => prev + 7); 
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#88adff" />
        <Text style={styles.loadingText}>{t("loading_analytics")}</Text>
      </View>
    );
  }

  return (
    <View style={styles.containerX}>
      {registroEditando && (
        <ModalEditarRegistro
          key={registroEditando.id}
          registro={registroEditando}
          nombre={nombreEnMayusculas(registroEditando)}
          onCerrar={() => setRegistroEditando(null)}
          onGuardado={(actualizado) => {
            setHistorySessions(prev => prev.map(r => (r.id === actualizado.id ? actualizado : r)));
            setRegistroEditando(null);
          }}
        />
      )}
      {registrando && (
        <RegistrarEntrenamiento
          registros={historySessions}
          categoriaInicial={registrando.categoria}
          rutina={registrando.rutina}
          onGuardado={(nuevo) => setHistorySessions(prev => [nuevo, ...prev])}
          onCerrar={cerrarRegistro}
        />
      )}
      {rutinaEditando && (
        <EditarRutina
          rutina={rutinaEditando}
          registros={historySessions}
          onGuardada={guardarEnLista}
          onBorrada={(id) => { setRutinas((previas) => previas.filter((r) => r.id !== id)); setRutinaEditando(null); }}
          onCerrar={() => setRutinaEditando(null)}
        />
      )}
      {viendoProgreso && (
        <ProgresoEjercicio
          registros={historySessions}
          clave={claveDeRegistro(viendoProgreso)}
          nombre={nombreDeRegistro(viendoProgreso, lang)}
          onCerrar={() => setViendoProgreso(null)}
        />
      )}
      <View style={styles.headeXr}>
        <Text style={styles.headerTitleX}>K I N E T I C</Text>
      </View>
         
      <ScrollView ref={pagina} style={styles.container} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>{t("history_title")}</Text>
          <Text style={styles.headerSubtitle}>{t("history_subtitle")}</Text>
        </View>

        <TouchableOpacity accessibilityRole="button" style={styles.primaryLogBtn} onPress={() => setRegistrando({ categoria: null })}>
          <AwesomeIcon name="plus" size={20} color="#0c0e10" />
          <Text style={styles.primaryLogBtnText}>{t("register_workout_btn")}</Text>
        </TouchableOpacity>

        {/* La sugerencia abre el registro con esa zona ya filtrada */}
        <TouchableOpacity accessibilityRole="button" style={styles.suggestionCard} onPress={() => setRegistrando({ categoria: sugerencia.zona })}>
          <View style={[styles.suggestionIconBox, { backgroundColor: sugerenciaHoy.color + '20' }]}>
            <AwesomeIcon name={sugerenciaHoy.icono} size={28} color={sugerenciaHoy.color} />
          </View>
          <View style={styles.suggestionTexts}>
            <Text style={styles.suggestionTitle}>{t("suggestion_today")}</Text>
            <Text style={[styles.suggestionMainText, { color: sugerenciaHoy.color }]}>{sugerenciaHoy.titulo}</Text>
            <Text style={styles.suggestionSubText}>{sugerenciaHoy.motivo}</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color="#aaabad" />
        </TouchableOpacity>

        <SeccionRutinas
          rutinas={rutinas}
          error={errorRutinas}
          onReintentar={leerRutinas}
          onEmpezar={(rutina) => setRegistrando({ categoria: null, rutina })}
          onEditar={setRutinaEditando}
          onNueva={() => setRutinaEditando({ nombre: "", ejercicios: [] })}
        />

        <View style={styles.statsGrid}>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>{t("total_days")}</Text>
            <Text style={styles.statValue}>{diasAgrupados.length}</Text> 
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>{t("total_volume")}</Text>
            <Text style={styles.statValue}>{volumenAcumulado} kg</Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>{t("weight_per_day")}</Text>
        <GraficaPeso dias={diasAgrupados} idioma={lang} />

        <Text style={styles.sectionTitle}>{t("workout_history_title")}</Text>
        
        {diasVisiblesUI.length === 0 ? (
          <Text style={styles.emptyText}>{t("empty_history_msg")}</Text>
        ) : (
          diasVisiblesUI.map((dia) => (
            <DiaEntrenado
              key={dia.dateStr}
              dia={dia}
              idioma={lang}
              borrandoId={borrandoId}
              onVerProgreso={setViendoProgreso}
              onEditar={setRegistroEditando}
              onBorrar={confirmarBorrado}
              onGuardarRutina={rutinas ? () => setRutinaEditando({ nombre: "", ejercicios: ejerciciosDeSesion(dia.items) }) : null}
            />
          ))
        )}

        {hayMasDias && (
          <TouchableOpacity accessibilityRole="button" style={styles.loadMoreBtn} onPress={cargarMasDias}>
            <Text style={styles.loadMoreText}>
              {lang === 'es' ? "Cargar semanas anteriores" : "Load previous weeks"}
            </Text>
          </TouchableOpacity>
        )}

      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  containerX: { flex: 1, backgroundColor: "#0c0e10" },
  headeXr: { marginTop: 40, padding: 16, backgroundColor: "#111416", alignItems: "center" },
  headerTitleX: { fontFamily: "Lexend_800ExtraBold", fontSize: 18, color: "#eeeef0" },
  container: { flex: 1, backgroundColor: "#0c0e10", paddingHorizontal: 16 },
  scrollContent: { paddingBottom: 140 }, 
  loadingContainer: { flex: 1, backgroundColor: "#0c0e10", justifyContent: "center", alignItems: "center" },
  loadingText: { color: "#aaabad", marginTop: 12, fontFamily: "Manrope_500Medium" },
  header: { marginTop: 60, marginBottom: 15 },
  headerTitle: { color: "#fff", fontSize: 24, fontFamily: "Lexend_700Bold" },
  headerSubtitle: { color: "#aaabad", fontSize: 14, fontFamily: "Manrope_400Regular" },
  primaryLogBtn: { backgroundColor: "#88adff", flexDirection: "row", justifyContent: "center", alignItems: "center", padding: 14, borderRadius: 12, gap: 8, marginBottom: 15 },
  primaryLogBtnText: { color: "#0c0e10", fontFamily: "Lexend_700Bold", fontSize: 14 },
  
  suggestionCard: { flexDirection: "row", alignItems: "center", backgroundColor: "#171a1c", borderRadius: 16, padding: 16, borderWidth: 1, borderColor: "#24282c", marginBottom: 25 },
  suggestionIconBox: { width: 48, height: 48, borderRadius: 12, justifyContent: "center", alignItems: "center", marginRight: 15 },
  suggestionTexts: { flex: 1 },
  suggestionTitle: { color: "#aaabad", fontSize: 13, fontFamily: "Manrope_600SemiBold", marginBottom: 2 },
  suggestionMainText: { fontSize: 16, fontFamily: "Lexend_700Bold", marginBottom: 2 },
  suggestionSubText: { color: "#aaabad", fontSize: 13, fontFamily: "Manrope_500Medium" },
  statsGrid: { flexDirection: "row", gap: 12, marginBottom: 25 },
  statCard: { flex: 1, backgroundColor: "#171a1c", padding: 14, borderRadius: 16, borderWidth: 1, borderColor: "#24282c" },
  statLabel: { color: "#aaabad", fontSize: 13, fontFamily: "Manrope_500Medium" },
  statValue: { color: "#fff", fontSize: 20, fontFamily: "Lexend_700Bold", marginTop: 4 },
  sectionTitle: { color: "#fff", fontSize: 15, fontFamily: "Lexend_700Bold", marginBottom: 15, marginTop: 5 },
  emptyText: { color: "#aaabad", textAlign: "center", marginTop: 15, fontFamily: "Manrope_400Regular" },
  
  // --- ESTILOS DEL BOTÓN DE CARGAR MÁS ---
  loadMoreBtn: { padding: 14, borderRadius: 12, alignItems: "center", borderWidth: 1, borderColor: "#24282c", marginTop: 10, marginBottom: 40 },
  loadMoreText: { color: "#88adff", fontFamily: "Lexend_700Bold", fontSize: 13 }
});