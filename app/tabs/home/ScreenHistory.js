import { Ionicons } from '@expo/vector-icons';
import AwesomeIcon from "@react-native-vector-icons/material-design-icons";
import { useFocusEffect } from "@react-navigation/native";
import React, { useCallback, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import i18n from "../../i18n";
import { supabase } from "../../subapaseClient";
import { CATEGORIAS } from "../../utils/ejercicios";
import { errorApp, mensajeDeError } from "../../utils/errores";
import { COLOR_ZONA, claveDeRegistro, nombreDeRegistro, zonasDeRegistro } from "../../utils/registros";
import { sugerirZona } from "../../utils/resumen";
import { cargarRutinas, ejerciciosDeSesion } from "../../utils/rutinas";
import ModalEditarRegistro from "./ModalEditarRegistro";
import ProgresoEjercicio from "./ProgresoEjercicio";
import RegistrarEntrenamiento from "./registro/RegistrarEntrenamiento";
import EditarRutina from "./rutinas/EditarRutina";
import SeccionRutinas from "./rutinas/SeccionRutinas";


import { kineticService } from "../../../supabase/kineticService";

 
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
  
  const diasIngles = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
  const [historySessions, setHistorySessions] = useState([]);
  const [registroEditando, setRegistroEditando] = useState(null);
  const [borrandoId, setBorrandoId] = useState(null);
  
  // NUEVO ESTADO: Para guardar el conteo real que viene de la función de Supabase
  const [totalSesionesDB, setTotalSesionesDB] = useState(0);

  const lang = i18n.language === 'es' ? 'es' : 'en';

  const dayTranslations = {
    es: { MON: "LUN", TUE: "MAR", WED: "MIE", THU: "JUE", FRI: "VIE", SAT: "SAB", SUN: "DOM" },
    en: { MON: "MON", TUE: "TUE", WED: "WED", THU: "THU", FRI: "FRI", SAT: "SAT", SUN: "SUN" }
  };

  // --- SUGERENCIA SEGÚN LO QUE HAS ENTRENADO ---
  const sugerencia = sugerirZona(historySessions);
  const textosSugerencia = {
    inicio: () => ({ titulo: t("suggest_start"), motivo: t("suggest_start_why"), icono: "dumbbell", color: "#88adff" }),
    descanso: () => ({ titulo: t("suggest_rest"), motivo: t("suggest_rest_why", { days: sugerencia.dias }), icono: "yoga", color: COLOR_ZONA.cardio }),
    zona: () => ({
      titulo: CATEGORIAS[sugerencia.zona][lang],
      motivo: sugerencia.dias === null ? t("suggest_never")
        : sugerencia.dias === 0 ? t("suggest_today")
          : sugerencia.dias === 1 ? t("suggest_yesterday") : t("suggest_days_ago", { days: sugerencia.dias }),
      icono: "dumbbell",
      color: COLOR_ZONA[sugerencia.zona],
    }),
  };
  const sugerenciaHoy = textosSugerencia[sugerencia.tipo]();

  const nombreEnMayusculas = (registro) => nombreDeRegistro(registro, lang).toUpperCase();

  const getDayOfWeekAndMuscles = (dateStr, items) => {
    const dateObj = new Date(`${dateStr}T12:00:00`);
    const daysMapEs = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
    const daysMapEn = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    const dayName = lang === 'es' ? daysMapEs[dateObj.getDay()] : daysMapEn[dateObj.getDay()];

    const musclesFound = new Set(items.flatMap(zonasDeRegistro).map((zona) => CATEGORIAS[zona][lang]));

    const musclesStr = musclesFound.size > 0 ? Array.from(musclesFound).join(", ") : (lang === 'es' ? "Variado" : "Mixed");
    return { dayName, musclesStr };
  };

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
        // 1. Traemos el historial tradicional
        const { data, error } = await supabase
          .from("registro_progreso")
          .select("*")
          .eq("usuario_id", user.id)
          .order("fecha", { ascending: false });
        if (error) throw error;
        setHistorySessions(data || []);

        // 🛠️ INTEGRACIÓN: Usamos tu función optimizada de Postgres mediante el KineticService
        const totalDesdeBD = await kineticService.getTotalSesiones(user.id);
        setTotalSesionesDB(totalDesdeBD || 0);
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

  const datosGrafica = diasAgrupados.slice(0, 7).reverse();
  const maxVolumen = datosGrafica.reduce((max, d) => Math.max(max, d.volumenDia), 1);
  const sumaVolumen = datosGrafica.reduce((acc, d) => acc + d.volumenDia, 0);
  const promedioVolumen = datosGrafica.length > 0 ? (sumaVolumen / datosGrafica.length) : 0;

  //INTEGRACIÓN: En lugar de calcular el total basándonos solo en lo descargado por el array local,
  // mostramos el valor real y exacto calculado por tu función en Supabase (fn_total_sesiones_usuario).
  const totalSesiones = totalSesionesDB || diasAgrupados.length;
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
            <Text style={styles.statLabel}>{lang === 'es' ? "DÍAS ENTRENADOS" : "TRAINING DAYS"}</Text>
            {/* 🛠️ Muestra el número real directo de Supabase */}
            <Text style={styles.statValue}>{totalSesiones}</Text> 
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>{t("total_volume")}</Text>
            <Text style={styles.statValue}>{volumenAcumulado} kg</Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>{lang === 'es' ? "TENDENCIA DE VOLUMEN DIARIO" : "DAILY VOLUME TREND"}</Text>
        <View style={styles.proChartCard}>
          {datosGrafica.length === 0 ? (
            <View style={styles.emptyChartState}>
              <AwesomeIcon name="chart-bell-curve-cumulative" size={40} color="#24282c" />
              <Text style={styles.emptyChartText}>{t("empty_chart_msg")}</Text>
            </View>
          ) : (
            <>
            {promedioVolumen > 0 && (
              <Text style={styles.averageLabel}>{t("daily_average", { value: Math.round(promedioVolumen) })}</Text>
            )}
            <View style={styles.chartInnerContainer}>
              <View style={styles.yAxis}>
                <Text style={styles.yAxisText}>{(maxVolumen / 1000).toFixed(1)}k</Text>
                <Text style={styles.yAxisText}>{((maxVolumen / 2) / 1000).toFixed(1)}k</Text>
                <Text style={styles.yAxisText}>0k</Text>
              </View>
              
              <View style={styles.barsArea}>
                <View style={styles.gridLineTop} />
                <View style={styles.gridLineMiddle} />
                <View style={styles.gridLineBottom} />

                {promedioVolumen > 0 && (
                  <View style={[styles.averageLine, { bottom: Math.max((promedioVolumen / maxVolumen) * 120, 20) }]} />
                )}

                <View style={styles.barsWrapper}>
                  {datosGrafica.map((dia, i) => {
                    const barHeight = Math.max((dia.volumenDia / maxVolumen) * 120, 5); 
                    const esMaximo = dia.volumenDia === maxVolumen && maxVolumen > 1; 
                    
                    const dateObj = new Date(`${dia.dateStr}T12:00:00`); 
                    const dayKey = diasIngles[dateObj.getDay()];
                    const etiquetaDia = dayTranslations[lang][dayKey];

                    return (
                      <View key={i} style={styles.chartPointContainer}>
                        <Text style={[styles.volumenTextTop, esMaximo && { color: "#88adff" }]}>
                          {(dia.volumenDia / 1000).toFixed(1)}k
                        </Text>
                        <View style={[styles.chartBarPro, { height: barHeight }, esMaximo && styles.chartBarMax]} />
                        <Text style={[styles.chartDate, esMaximo && { color: "#fff" }]} numberOfLines={1}>
                          {etiquetaDia}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              </View>
            </View>
            </>
          )}
        </View>

        <Text style={styles.sectionTitle}>{t("workout_history_title")}</Text>
        
        {diasVisiblesUI.length === 0 ? (
          <Text style={styles.emptyText}>{t("empty_history_msg")}</Text>
        ) : (
          diasVisiblesUI.map((diaInfo, index) => {
            const { dayName, musclesStr } = getDayOfWeekAndMuscles(diaInfo.dateStr, diaInfo.items);
            return (
              <View key={index} style={styles.sesionCard}>
                <View style={styles.sesionHeader}>
                  <View style={{flexDirection: 'column'}}>
                    <View style={{flexDirection: 'row', alignItems: 'center'}}>
                      <AwesomeIcon name="calendar-month" size={16} color="#88adff" />
                      <Text style={styles.sesionDateText}>{dayName} • {diaInfo.dateStr}</Text>
                    </View>
                    <Text style={styles.sesionMusclesText}>{musclesStr}</Text>
                  </View>
                  <Text style={styles.sesionVolTotal}>{diaInfo.volumenDia} kg</Text>
                </View>
                
                {diaInfo.items.map((item) => (
                  <View key={item.id} style={styles.historyRow}>
                    <TouchableOpacity
                      style={styles.infoBox}
                      onPress={() => setViendoProgreso(item)}
                      accessibilityRole="button"
                      accessibilityLabel={`${t("see_progress")}: ${nombreEnMayusculas(item)}`}
                    >
                      <Text style={styles.exerciseName}>{nombreEnMayusculas(item)}</Text>
                      <Text style={styles.exerciseDetail}>
                        {item.series || 0}x{item.repeticiones || 0} • {item.peso_kg || 0} kg 
                      </Text>
                      <Text style={styles.verProgreso}>{t("see_progress")}</Text>
                    </TouchableOpacity>
                    <View style={styles.ptsBadge}>
                      <Text style={styles.ptsText}>1RM: {item.pr_calculado_1rm || 0}</Text>
                    </View>
                    <TouchableOpacity
                      style={styles.rowAction}
                      onPress={() => setRegistroEditando(item)}
                      disabled={borrandoId === item.id}
                      accessibilityRole="button"
                      accessibilityLabel={`${t("edit")}: ${nombreEnMayusculas(item)}`}
                    >
                      <Ionicons name="pencil-outline" size={18} color="#88adff" />
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.rowAction}
                      onPress={() => confirmarBorrado(item)}
                      disabled={borrandoId === item.id}
                      accessibilityRole="button"
                      accessibilityLabel={`${t("delete")}: ${nombreEnMayusculas(item)}`}
                    >
                      {borrandoId === item.id
                        ? <ActivityIndicator size="small" color="#ff716c" />
                        : <Ionicons name="trash-outline" size={18} color="#ff716c" />}
                    </TouchableOpacity>
                  </View>
                ))}
                {rutinas && (
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel={`${t("save_as_routine")}: ${dayName} ${diaInfo.dateStr}`}
                    style={styles.comoRutina}
                    onPress={() => setRutinaEditando({ nombre: "", ejercicios: ejerciciosDeSesion(diaInfo.items) })}
                  >
                    <Text style={styles.comoRutinaTexto}>{t("save_as_routine")}</Text>
                  </TouchableOpacity>
                )}
              </View>
            );
          })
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
  rowAction: { width: 40, height: 44, alignItems: "center", justifyContent: "center" },
  statsGrid: { flexDirection: "row", gap: 12, marginBottom: 25 },
  statCard: { flex: 1, backgroundColor: "#171a1c", padding: 14, borderRadius: 16, borderWidth: 1, borderColor: "#24282c" },
  statLabel: { color: "#aaabad", fontSize: 13, fontFamily: "Manrope_500Medium" },
  statValue: { color: "#fff", fontSize: 20, fontFamily: "Lexend_700Bold", marginTop: 4 },
  sectionTitle: { color: "#fff", fontSize: 15, fontFamily: "Lexend_700Bold", marginBottom: 15, marginTop: 5 },
  proChartCard: { backgroundColor: "#171a1c", padding: 16, borderRadius: 16, borderWidth: 1, borderColor: "#24282c", marginBottom: 25 },
  chartInnerContainer: { flexDirection: "row", height: 160, paddingTop: 10 },
  yAxis: { justifyContent: "space-between", paddingRight: 10, paddingBottom: 20 },
  yAxisText: { color: "#aaabad", fontSize: 12, fontFamily: "Manrope_500Medium" },
  barsArea: { flex: 1, position: "relative" },
  gridLineTop: { position: "absolute", top: 0, left: 0, right: 0, height: 1, backgroundColor: "#24282c" },
  gridLineMiddle: { position: "absolute", top: "50%", left: 0, right: 0, height: 1, backgroundColor: "#24282c" },
  gridLineBottom: { position: "absolute", bottom: 20, left: 0, right: 0, height: 1, backgroundColor: "#24282c" },
  averageLine: { position: "absolute", left: 0, right: 0, borderBottomWidth: 1, borderColor: "#ff716c", borderStyle: "dashed", zIndex: 1 },
  averageLabel: { color: "#ff716c", fontSize: 13, fontFamily: "Manrope_600SemiBold", marginBottom: 10 },
  barsWrapper: { flex: 1, flexDirection: "row", justifyContent: "space-around", alignItems: "flex-end", paddingBottom: 20, zIndex: 2 },
  chartPointContainer: { alignItems: "center", width: 40 },
  volumenTextTop: { color: "#aaabad", fontSize: 12, marginBottom: 4, fontFamily: "Lexend_700Bold" },
  chartBarPro: { width: 14, backgroundColor: "#2a2f35", borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  chartBarMax: { backgroundColor: "#88adff" }, 
  chartDate: { color: "#aaabad", fontSize: 12, marginTop: 6, position: "absolute", bottom: -18, fontFamily: "Manrope_500Medium" },
  emptyChartState: { alignItems: "center", padding: 10, justifyContent: 'center', minHeight: 120 },
  emptyChartText: { color: "#aaabad", fontSize: 13, textAlign: "center", marginTop: 8, fontFamily: "Manrope_400Regular" },
  sesionCard: { backgroundColor: "#171a1c", borderRadius: 16, padding: 14, marginBottom: 20, borderWidth: 1, borderColor: "#24282c" },
  sesionHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", paddingBottom: 12, marginBottom: 12, borderBottomWidth: 1, borderBottomColor: "#24282c" },
  sesionDateText: { color: "#fff", fontSize: 14, fontFamily: "Lexend_700Bold", marginLeft: 8 },
  sesionMusclesText: { color: "#aaabad", fontSize: 13, fontFamily: "Manrope_500Medium", marginLeft: 24, marginTop: 2 },
  sesionVolTotal: { color: "#88ff88", fontSize: 13, fontFamily: "Lexend_700Bold", marginTop: 2 },
  historyRow: { flexDirection: "row", alignItems: "center", backgroundColor: "#0c0e10", padding: 12, borderRadius: 10, marginBottom: 8 },
  infoBox: { flex: 1, minHeight: 44, justifyContent: "center" },
  exerciseName: { color: "#fff", fontSize: 13, fontFamily: "Manrope_700Bold" },
  exerciseDetail: { color: "#aaabad", fontSize: 13, marginTop: 2, fontFamily: "Manrope_400Regular" },
  verProgreso: { color: "#88adff", fontSize: 13, marginTop: 4, fontFamily: "Manrope_700Bold" },
  comoRutina: { minHeight: 44, justifyContent: "center", alignSelf: "flex-start" },
  comoRutinaTexto: { color: "#88adff", fontSize: 14, fontFamily: "Manrope_700Bold" },
  ptsBadge: { backgroundColor: "#1a2f2b", paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  ptsText: { color: "#88ff88", fontSize: 12, fontFamily: "Lexend_700Bold" },
  emptyText: { color: "#aaabad", textAlign: "center", marginTop: 15, fontFamily: "Manrope_400Regular" },
  
  // --- ESTILOS DEL BOTÓN DE CARGAR MÁS ---
  loadMoreBtn: { padding: 14, borderRadius: 12, alignItems: "center", borderWidth: 1, borderColor: "#24282c", marginTop: 10, marginBottom: 40 },
  loadMoreText: { color: "#88adff", fontFamily: "Lexend_700Bold", fontSize: 13 }
});