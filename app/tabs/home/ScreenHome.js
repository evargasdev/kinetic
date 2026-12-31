import Ionicons from "@react-native-vector-icons/ionicons";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { Image } from "expo-image";
import React, { useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import AvisoMejoras from "../../componentes/AvisoMejoras";
import AvisoVersion from "../../componentes/AvisoVersion";
import { AuthContext } from "../../context/AuthContext";
import { mensajeDeError } from "../../utils/errores";
import { fechaLocalISO } from "../../utils/fechas";
import { cargarRegistros } from "../../utils/historial";
import { fechaHumana } from "../../utils/progreso";
import { claveDeRegistro, nombreDeRegistro, redondear, volumenDe } from "../../utils/registros";
import { diasDeLaSemana, mejorMarca, resumenSemana, sugerirZona, textoSugerencia } from "../../utils/resumen";
import { cargarRutinas, paraRepetir } from "../../utils/rutinas";
import MetaSemanal from "./MetaSemanal";
import RegistrarEntrenamiento from "./registro/RegistrarEntrenamiento";

const MAX_RUTINAS = 3;

// Inicio responde, por orden: qué hago hoy, cómo voy esta semana y qué hice antes
export default function ScreenHome() {
  const navigation = useNavigation();
  const { user } = useContext(AuthContext);
  const { t, i18n } = useTranslation();
  const idioma = i18n.language === "es" ? "es" : "en";

  const [registros, setRegistros] = useState(null); // null: aún no se han podido cargar
  const [rutinas, setRutinas] = useState([]);
  const [error, setError] = useState(null);
  const [registrando, setRegistrando] = useState(null); // { categoria, rutina }

  // Sin cuenta no hay nada que cargar. Al cambiar de cuenta no se enseñan datos de la anterior
  useEffect(() => {
    setRegistros(user?.id ? null : []);
    setRutinas([]);
  }, [user?.id]);

  const cargar = useCallback(async () => {
    if (!user?.id) return;
    setError(null);
    try {
      setRegistros(await cargarRegistros(user.id));
    } catch (fallo) {
      setError(fallo);
    }
  }, [user?.id]);

  const leerRutinas = useCallback(async () => {
    if (!user?.id) return;
    try {
      setRutinas(await cargarRutinas());
    } catch (fallo) {
      // Son un atajo: sin ellas Inicio sigue sirviendo, y Progreso explica el fallo
      console.warn("Rutinas no disponibles en Inicio:", fallo.message);
    }
  }, [user?.id]);

  useFocusEffect(useCallback(() => { cargar(); leerRutinas(); }, [cargar, leerRutinas]));

  const nombre = user?.profile?.nombre || user?.email?.split("@")[0] || t("default_athlete");
  const foto = user?.profile?.foto_url || user?.profile?.avatar_url || null;

  const contenido = () => {
    if (!registros && error) {
      return (
        <View style={styles.tarjeta}>
          <Text style={styles.texto}>{t("home_load_error")} {mensajeDeError(error)}</Text>
          <Enlace texto={t("retry")} onPress={cargar} />
        </View>
      );
    }
    if (!registros) return <ActivityIndicator size="large" color="#88adff" style={styles.cargando} />;
    return (
      <>
        <Hoy registros={registros} rutinas={rutinas} idioma={idioma} onRegistrar={setRegistrando} />
        {registros.length > 0 && (
          <>
            <Semana registros={registros} idioma={idioma} />
            <Ultimos registros={registros} idioma={idioma} onVerTodo={() => navigation.navigate("PROGRESS")} />
          </>
        )}
      </>
    );
  };

  return (
    <View style={styles.pantalla}>
      {registrando && (
        <RegistrarEntrenamiento
          registros={registros ?? []}
          categoriaInicial={registrando.categoria}
          rutina={registrando.rutina}
          onGuardado={(nuevo) => setRegistros((previos) => [nuevo, ...(previos ?? [])])}
          onCerrar={() => { setRegistrando(null); cargar(); }}
        />
      )}
      <ScrollView contentContainerStyle={styles.contenido} showsVerticalScrollIndicator={false}>
        <View style={styles.cabecera}>
          <Text style={styles.saludo} accessibilityRole="header" numberOfLines={2}>{user ? t("hello", { name: nombre }) : t("hello_guest")}</Text>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel={t("tab_profile")} onPress={() => navigation.navigate("PROFILE")}>
            {foto
              ? <Image source={{ uri: foto }} style={styles.foto} contentFit="cover" cachePolicy="memory-disk" transition={200} />
              : <View style={[styles.foto, styles.sinFoto]}><Ionicons name="person" size={24} color="#aaabad" /></View>}
          </TouchableOpacity>
        </View>

        <AvisoVersion />
        <AvisoMejoras />
        <Maximo registros={registros} idioma={idioma} onPress={() => navigation.navigate("ScreenCalculator")} />
        {contenido()}
      </ScrollView>
    </View>
  );
}

// Arriba del todo para que se descubra. Con registros enseña la mejor marca
function Maximo({ registros, idioma, onPress }) {
  const { t } = useTranslation();
  const mejor = useMemo(() => mejorMarca(registros ?? []), [registros]);
  return (
    <TouchableOpacity accessibilityRole="button" style={styles.maximo} onPress={onPress}>
      <View style={styles.maximoIcono}><Ionicons name="barbell-outline" size={26} color="#88adff" /></View>
      <View style={styles.crece}>
        <Text style={styles.maximoTitulo}>{t("calc_title")}</Text>
        <Text style={styles.filaDetalle} numberOfLines={2}>
          {mejor ? t("calc_best", { weight: redondear(mejor.kilos), exercise: nombreDeRegistro(mejor.registro, idioma) || t("workout_generic") }) : t("calc_hint")}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color="#aaabad" />
    </TouchableOpacity>
  );
}

// Una sola propuesta para hoy y un botón para empezar
function Hoy({ registros, rutinas, idioma, onRegistrar }) {
  const { t } = useTranslation();
  const deHoy = registros.filter((r) => r.fecha === fechaLocalISO());
  const sugerencia = sugerirZona(registros);
  const { titulo, motivo } = textoSugerencia(t, idioma, sugerencia);
  const libre = () => onRegistrar({ categoria: null });

  if (!registros.length) {
    return (
      <View style={styles.hoy}>
        <Text style={styles.hoyTitulo}>{t("first_title")}</Text>
        {["first_step_1", "first_step_2", "first_step_3"].map((paso, i) => (
          <View key={paso} style={styles.paso}>
            <Text style={styles.pasoNumero}>{i + 1}</Text>
            <Text style={styles.pasoTexto}>{t(paso)}</Text>
          </View>
        ))}
        <Principal texto={t("first_button")} onPress={libre} />
      </View>
    );
  }

  const repetir = paraRepetir(registros);

  let tarjeta;
  if (deHoy.length) {
    const ejercicios = new Set(deHoy.map(claveDeRegistro)).size;
    const kilos = redondear(deHoy.reduce((suma, r) => suma + volumenDe(r), 0));
    tarjeta = {
      titulo: t("today_done"),
      motivo: t("today_done_detail", { exercises: t(ejercicios === 1 ? "exercise_one" : "exercise_many", { total: ejercicios }), weight: kilos }),
      boton: t("add_another"),
      accion: libre,
    };
  } else if (sugerencia.tipo === "descanso") {
    tarjeta = { titulo, motivo, boton: t("train_anyway"), accion: libre };
  } else {
    tarjeta = {
      titulo: t("today_zone", { zone: titulo.toLowerCase() }),
      motivo,
      boton: t("train_zone", { zone: titulo.toLowerCase() }),
      accion: () => onRegistrar({ categoria: sugerencia.zona }),
      otra: true,
    };
  }

  return (
    <View style={styles.hoy}>
      <Text style={styles.hoyTitulo}>{tarjeta.titulo}</Text>
      <Text style={styles.hoyMotivo}>{tarjeta.motivo}</Text>
      <Principal texto={tarjeta.boton} onPress={tarjeta.accion} />
      {tarjeta.otra && <Enlace centrado texto={t("train_other")} onPress={libre} />}

      {repetir && (
        <TouchableOpacity
          accessibilityRole="button"
          style={[styles.rutinas, styles.repetir]}
          onPress={() => onRegistrar({ categoria: null, rutina: { nombre: t("repeat_name"), ejercicios: repetir.ejercicios } })}
        >
          <Ionicons name="repeat" size={24} color="#88adff" />
          <View style={styles.crece}>
            <Text style={styles.filaTitulo}>{t("repeat_last")}</Text>
            <Text style={styles.filaDetalle} numberOfLines={2}>
              {fechaHumana(t, repetir.fecha, idioma)}: {repetir.ejercicios.map((e) => nombreDeRegistro(e, idioma)).join(", ")}
            </Text>
          </View>
        </TouchableOpacity>
      )}

      {rutinas.length > 0 && (
        <View style={styles.rutinas}>
          <Text style={styles.rutinasTitulo}>{t("or_routine")}</Text>
          {rutinas.slice(0, MAX_RUTINAS).map((rutina) => (
            <TouchableOpacity
              key={rutina.id}
              accessibilityRole="button"
              accessibilityLabel={t("start_routine", { name: rutina.nombre })}
              style={styles.rutina}
              onPress={() => onRegistrar({ categoria: null, rutina })}
            >
              <Ionicons name="play" size={18} color="#88adff" />
              <Text style={styles.rutinaNombre} numberOfLines={1}>{rutina.nombre}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );
}

function Semana({ registros, idioma }) {
  const { t } = useTranslation();
  const semana = useMemo(() => resumenSemana(registros), [registros]);
  const dias = useMemo(() => diasDeLaSemana(registros), [registros]);
  const mayor = Math.max(...dias.map((d) => d.kilos), 1);

  // Se compara solo si hay con qué: sin semana anterior no se inventa un porcentaje
  const nota = () => {
    if (!semana.dias) return t("week_empty");
    if (semana.cambio === null) return t("week_explain");
    if (semana.cambio === 0) return t("week_same");
    return t(semana.cambio > 0 ? "week_more" : "week_less", { percent: Math.abs(semana.cambio) });
  };

  return (
    <>
      <Text style={styles.seccion} accessibilityRole="header">{t("last_7_days")}</Text>
      <View style={styles.tarjeta}>
        <View style={styles.cifras}>
          <Cifra valor={semana.dias} texto={t(semana.dias === 1 ? "stat_day" : "stat_days")} />
          <Cifra valor={`${semana.volumen} kg`} texto={t("stat_lifted")} />
          {semana.records > 0 && <Cifra logro valor={semana.records} texto={t(semana.records === 1 ? "stat_record" : "stat_records")} />}
        </View>
        <View style={styles.barras} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
          {dias.map((dia) => (
            <View key={dia.fecha} style={styles.columna}>
              <View style={styles.hueco}>
                {dia.entrenado && <View style={[styles.barra, { height: `${Math.max((dia.kilos / mayor) * 100, 12)}%` }]} />}
              </View>
              <Text style={[styles.dia, dia.entrenado && styles.diaEntrenado]}>{dia[idioma].slice(0, 3)}</Text>
            </View>
          ))}
        </View>
        <Text style={styles.nota}>{nota()}</Text>
        <MetaSemanal dias={semana.dias} />
      </View>
    </>
  );
}

function Ultimos({ registros, idioma, onVerTodo }) {
  const { t } = useTranslation();
  const dias = useMemo(() => {
    const porDia = new Map();
    for (const r of registros) {
      if (!r.fecha) continue;
      const dia = porDia.get(r.fecha) ?? { fecha: r.fecha, kilos: 0, nombres: new Set() };
      dia.kilos += volumenDe(r);
      dia.nombres.add(nombreDeRegistro(r, idioma) || t("workout_generic"));
      porDia.set(r.fecha, dia);
    }
    return [...porDia.values()].sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 3);
  }, [registros, idioma, t]);

  return (
    <>
      <Text style={styles.seccion} accessibilityRole="header">{t("latest_workouts")}</Text>
      <View style={styles.tarjeta}>
        {dias.map(({ fecha, kilos, nombres }, i) => (
          <View key={fecha} style={[styles.fila, i > 0 && styles.separada]} accessible>
            <View style={styles.crece}>
              <Text style={styles.filaTitulo}>{fechaHumana(t, fecha, idioma)}</Text>
              <Text style={styles.filaDetalle} numberOfLines={2}>{[...nombres].join(", ")}</Text>
            </View>
            {kilos > 0 && <Text style={styles.kilos}>{redondear(kilos)} kg</Text>}
          </View>
        ))}
        <Enlace texto={t("see_all_progress")} onPress={onVerTodo} />
      </View>
    </>
  );
}

const Cifra = ({ valor, texto, logro = false }) => (
  <View style={styles.cifra} accessible>
    <Text style={[styles.cifraValor, logro && styles.logro]} numberOfLines={1} adjustsFontSizeToFit>{valor}</Text>
    <Text style={styles.cifraTexto}>{texto}</Text>
  </View>
);

const Principal = ({ texto, onPress }) => (
  <TouchableOpacity accessibilityRole="button" style={styles.principal} onPress={onPress}>
    <Text style={styles.principalTexto}>{texto}</Text>
  </TouchableOpacity>
);

const Enlace = ({ texto, onPress, centrado = false }) => (
  <TouchableOpacity accessibilityRole="button" style={[styles.enlace, centrado && styles.enlaceCentrado]} onPress={onPress}>
    <Text style={styles.enlaceTexto}>{texto}</Text>
  </TouchableOpacity>
);

const styles = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: "#0c0e10" },
  contenido: { paddingHorizontal: 16, paddingTop: 52, paddingBottom: 130 },
  cargando: { marginTop: 80 },
  crece: { flex: 1 },
  cabecera: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 16, marginBottom: 18 },
  saludo: { flex: 1, color: "#ffffff", fontFamily: "Lexend_800ExtraBold", fontSize: 26 },
  foto: { width: 48, height: 48, borderRadius: 24 },
  sinFoto: { backgroundColor: "#24282c", alignItems: "center", justifyContent: "center" },

  tarjeta: { backgroundColor: "#171a1c", borderRadius: 16, borderWidth: 1, borderColor: "#24282c", paddingHorizontal: 16, paddingTop: 14, paddingBottom: 10 },
  texto: { color: "#eeeef0", fontFamily: "Manrope_500Medium", fontSize: 15, lineHeight: 22 },
  seccion: { color: "#ffffff", fontFamily: "Lexend_700Bold", fontSize: 18, marginTop: 28, marginBottom: 10 },

  hoy: { backgroundColor: "#171a1c", borderRadius: 20, borderWidth: 1, borderColor: "#24282c", padding: 20, paddingBottom: 14 },
  hoyTitulo: { color: "#ffffff", fontFamily: "Lexend_800ExtraBold", fontSize: 28, lineHeight: 36 },
  hoyMotivo: { color: "#aaabad", fontFamily: "Manrope_500Medium", fontSize: 16, lineHeight: 23, marginTop: 4 },
  paso: { flexDirection: "row", alignItems: "center", gap: 14, marginTop: 14 },
  pasoNumero: { width: 24, color: "#88adff", fontFamily: "Lexend_800ExtraBold", fontSize: 20, textAlign: "center" },
  pasoTexto: { flex: 1, color: "#eeeef0", fontFamily: "Manrope_600SemiBold", fontSize: 16, lineHeight: 22 },
  principal: { minHeight: 56, borderRadius: 14, backgroundColor: "#88adff", alignItems: "center", justifyContent: "center", paddingHorizontal: 14, paddingVertical: 8, marginTop: 20, marginBottom: 6 },
  principalTexto: { color: "#0c0e10", fontFamily: "Lexend_700Bold", fontSize: 17, textAlign: "center" },
  enlace: { minHeight: 44, justifyContent: "center", alignSelf: "flex-start" },
  enlaceCentrado: { alignSelf: "center" },
  enlaceTexto: { color: "#88adff", fontFamily: "Manrope_700Bold", fontSize: 15 },
  rutinas: { borderTopWidth: 1, borderTopColor: "#24282c", marginTop: 8, paddingTop: 12 },
  repetir: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 60, paddingBottom: 6 },
  rutinasTitulo: { color: "#aaabad", fontFamily: "Manrope_600SemiBold", fontSize: 14 },
  rutina: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 48 },
  rutinaNombre: { flex: 1, color: "#ffffff", fontFamily: "Manrope_700Bold", fontSize: 16 },

  cifras: { flexDirection: "row", gap: 16 },
  cifra: { flexShrink: 1, minWidth: 64 },
  cifraValor: { color: "#ffffff", fontFamily: "Lexend_800ExtraBold", fontSize: 24 },
  cifraTexto: { color: "#aaabad", fontFamily: "Manrope_600SemiBold", fontSize: 14 },
  logro: { color: "#88ff88" },
  barras: { flexDirection: "row", marginTop: 18 },
  columna: { flex: 1, alignItems: "center" },
  hueco: { width: 14, height: 72, borderRadius: 7, backgroundColor: "#24282c", justifyContent: "flex-end", overflow: "hidden" },
  barra: { width: "100%", borderRadius: 7, backgroundColor: "#88adff" },
  dia: { color: "#aaabad", fontFamily: "Manrope_500Medium", fontSize: 13, marginTop: 6 },
  diaEntrenado: { color: "#ffffff", fontFamily: "Manrope_700Bold" },
  nota: { color: "#eeeef0", fontFamily: "Manrope_500Medium", fontSize: 14, lineHeight: 20, marginTop: 14, marginBottom: 4 },

  fila: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10 },
  separada: { borderTopWidth: 1, borderTopColor: "#24282c" },
  filaTitulo: { color: "#ffffff", fontFamily: "Manrope_700Bold", fontSize: 16 },
  filaDetalle: { color: "#aaabad", fontFamily: "Manrope_500Medium", fontSize: 14, lineHeight: 20, marginTop: 1 },
  kilos: { color: "#eeeef0", fontFamily: "Lexend_700Bold", fontSize: 15 },
  maximo: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 72, backgroundColor: "#171a1c", borderRadius: 16, borderWidth: 1, borderColor: "#24282c", paddingHorizontal: 16, paddingVertical: 12, marginBottom: 14 },
  maximoIcono: { width: 48, height: 48, borderRadius: 12, backgroundColor: "#24282c", alignItems: "center", justifyContent: "center" },
  maximoTitulo: { color: "#ffffff", fontFamily: "Lexend_700Bold", fontSize: 17, lineHeight: 23 },
});
