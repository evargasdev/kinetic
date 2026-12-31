import React, { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Searchbar } from "react-native-paper";
import { AuthContext } from "../../context/AuthContext";
import { FILTROS, contarUsuarios, filtrarUsuarios, invocarAdmin } from "../../utils/admin";
import { mensajeDeError } from "../../utils/errores";
import Confirmacion from "./Confirmacion";
import Contador from "./Contador";
import FichaUsuario from "./FichaUsuario";
import FilaUsuario from "./FilaUsuario";

export default function ScreenAdmin() {
  const { t } = useTranslation();
  const { user, logout } = useContext(AuthContext);
  const [usuarios, setUsuarios] = useState(null); // null: aún no se han podido cargar
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [aviso, setAviso] = useState(null);
  const [filtro, setFiltro] = useState("all");
  const [busqueda, setBusqueda] = useState("");
  const [abierto, setAbierto] = useState(null);
  const [saliendo, setSaliendo] = useState(false);
  const peticion = useRef(0);

  // Se carga todo una vez: buscar y filtrar se hace en el teléfono, al momento
  const cargar = useCallback(async () => {
    const esta = ++peticion.current;
    setCargando(true);
    setError(null);
    setAviso(null);
    try {
      const data = await invocarAdmin({ action: "list" });
      if (esta === peticion.current) setUsuarios(Array.isArray(data?.users) ? data.users : []);
    } catch (fallo) {
      if (esta === peticion.current) setError(mensajeDeError(fallo));
    } finally {
      if (esta === peticion.current) setCargando(false);
    }
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  // Solo cambia la fila afectada: la lista no se recarga ni pierde su posición.
  // Una carga en curso traería datos de antes del cambio, así que se descarta.
  const modificar = (cambio) => {
    peticion.current++;
    setCargando(false);
    setUsuarios(cambio);
  };
  const onCambio = (id, cambio) => modificar((lista) => lista.map((u) => (u.id === id ? { ...u, ...cambio } : u)));
  const onEliminado = (eliminado) => {
    modificar((lista) => lista.filter((u) => u.id !== eliminado.id));
    setAbierto(null);
    setAviso(t("adm_delete_done", { name: eliminado.nombre || t("adm_no_name") }));
  };

  const cuentas = useMemo(() => contarUsuarios(usuarios ?? []), [usuarios]);
  const visibles = useMemo(() => filtrarUsuarios(usuarios ?? [], filtro, busqueda), [usuarios, filtro, busqueda]);
  const seleccionado = usuarios?.find((u) => u.id === abierto);

  const contador = (clave) => (
    <Contador
      key={clave}
      texto={t(`adm_filter_${clave}`)}
      total={usuarios ? cuentas[clave] : "–"}
      activo={filtro === clave}
      onPress={() => setFiltro(clave)}
    />
  );

  const vacio = () => {
    if (error) return null; // el error ya se explica arriba
    return <Text style={styles.vacio}>{usuarios?.length ? t("adm_no_matches") : t("adm_empty")}</Text>;
  };

  return (
    <View style={styles.pantalla}>
      <View style={styles.barra}>
        <Text style={styles.marca}>K I N E T I C</Text>
        <TouchableOpacity style={styles.salir} onPress={() => setSaliendo(true)} accessibilityRole="button">
          <Text style={styles.salirTexto}>{t("adm_logout")}</Text>
        </TouchableOpacity>
      </View>

      {saliendo && (
        <View style={styles.salida}>
          <Confirmacion pregunta={t("adm_logout_ask")} boton={t("adm_logout")} onCancelar={() => setSaliendo(false)} onConfirmar={logout} />
        </View>
      )}

      <View style={styles.contenido}>
        <Text style={styles.titulo} accessibilityRole="header">{t("adm_title")}</Text>

        <View style={styles.contadores}>{FILTROS.slice(0, 2).map(contador)}</View>
        <View style={styles.contadores}>{FILTROS.slice(2).map(contador)}</View>

        <Searchbar
          accessibilityLabel={t("adm_search")}
          clearAccessibilityLabel={t("clear_search")}
          placeholder={t("adm_search")}
          placeholderTextColor="#aaabad"
          value={busqueda}
          onChangeText={setBusqueda}
          style={styles.buscador}
          inputStyle={styles.buscadorTexto}
          iconColor="#aaabad"
        />

        {!!aviso && <Text style={styles.aviso} accessibilityLiveRegion="polite">{aviso}</Text>}
        {!!error && (
          <View style={styles.error}>
            <Text style={styles.errorTexto} accessibilityLiveRegion="polite">{t("panel_load_error")} {error}</Text>
            <TouchableOpacity style={styles.reintentar} onPress={cargar} accessibilityRole="button">
              <Text style={styles.reintentarTexto}>{t("retry")}</Text>
            </TouchableOpacity>
          </View>
        )}

        {cargando && !usuarios ? (
          <ActivityIndicator size="large" color="#88adff" style={styles.cargando} />
        ) : (
          <FlatList
            style={styles.lista}
            data={visibles}
            keyExtractor={(item) => String(item.id)}
            renderItem={({ item }) => (
              <FilaUsuario usuario={item} esPropia={item.userId === user?.id} onPress={() => { setAviso(null); setAbierto(item.id); }} />
            )}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.listaContenido}
            keyboardShouldPersistTaps="handled"
            refreshControl={<RefreshControl refreshing={cargando} onRefresh={cargar} tintColor="#88adff" />}
            ListEmptyComponent={vacio()}
          />
        )}
      </View>

      {seleccionado && (
        <FichaUsuario
          key={seleccionado.id}
          usuario={seleccionado}
          esPropia={seleccionado.userId === user?.id}
          onCerrar={() => setAbierto(null)}
          onCambio={onCambio}
          onEliminado={onEliminado}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: "#0c0e10" },
  barra: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 40, paddingHorizontal: 16, paddingVertical: 6, backgroundColor: "#111416" },
  marca: { color: "#ffffff", fontSize: 18, fontFamily: "Lexend_800ExtraBold" },
  salir: { minHeight: 44, justifyContent: "center", paddingLeft: 16 },
  salirTexto: { color: "#88adff", fontSize: 15, fontFamily: "Manrope_600SemiBold" },
  salida: { backgroundColor: "#171a1c", padding: 16 },

  contenido: { flex: 1, paddingHorizontal: 16, paddingTop: 18 },
  titulo: { color: "#ffffff", fontSize: 26, fontFamily: "Lexend_800ExtraBold", marginBottom: 14 },

  contadores: { flexDirection: "row", gap: 8, marginBottom: 8 },

  buscador: { backgroundColor: "#24282c", borderRadius: 12, height: 50, marginTop: 6, marginBottom: 12 },
  buscadorTexto: { color: "#ffffff", minHeight: 0, fontFamily: "Manrope_500Medium" },

  aviso: { color: "#eeeef0", fontSize: 15, fontFamily: "Manrope_600SemiBold", backgroundColor: "#24282c", borderRadius: 10, overflow: "hidden", padding: 12, marginBottom: 8 },
  error: { backgroundColor: "#171a1c", borderRadius: 12, borderWidth: 1, borderColor: "#ff716c", padding: 14, marginBottom: 8 },
  errorTexto: { color: "#eeeef0", fontSize: 15, lineHeight: 21, fontFamily: "Manrope_500Medium" },
  reintentar: { minHeight: 44, justifyContent: "center", alignSelf: "flex-start", paddingRight: 16 },
  reintentarTexto: { color: "#88adff", fontSize: 15, fontFamily: "Manrope_700Bold" },
  cargando: { marginTop: 40 },

  lista: { flex: 1 },
  listaContenido: { paddingBottom: 120 },
  vacio: { color: "#aaabad", fontSize: 15, textAlign: "center", marginTop: 40, fontFamily: "Manrope_500Medium" },
});
