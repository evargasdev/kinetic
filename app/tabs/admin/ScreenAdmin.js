import Ionicons from "@react-native-vector-icons/ionicons";
import React, { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Searchbar } from "react-native-paper";
import { AuthContext } from "../../context/AuthContext";
import { FILTROS, contarUsuarios, filtrarUsuarios, invocarAdmin } from "../../utils/admin";
import { mensajeDeError } from "../../utils/errores";
import Avatar from "./Avatar";
import Confirmacion from "./Confirmacion";
import FichaUsuario from "./FichaUsuario";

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

  const renderUsuario = ({ item }) => {
    const nombre = item.nombre || t("adm_no_name");
    const correo = item.email || t("adm_no_email");
    const rol = item.role || "user";
    const suspendida = item.active === false;
    const etiquetas = [
      item.userId === user?.id && t("adm_you"),
      suspendida && t("adm_suspended"),
      rol !== "user" && t(`role_${rol}`),
    ].filter(Boolean);

    return (
      <TouchableOpacity
        style={styles.fila}
        onPress={() => { setAviso(null); setAbierto(item.id); }}
        accessibilityRole="button"
        accessibilityLabel={[nombre, correo, ...etiquetas].join(", ")}
      >
        <Avatar usuario={item} />
        <View style={styles.filaDatos}>
          <Text style={styles.nombre} numberOfLines={1}>{nombre}</Text>
          <Text style={styles.correo} numberOfLines={1}>{correo}</Text>
          {etiquetas.length > 0 && (
            <Text style={[styles.etiquetas, suspendida && styles.suspendida]}>{etiquetas.join(" · ")}</Text>
          )}
        </View>
        <Ionicons name="chevron-forward" size={18} color="#aaabad" />
      </TouchableOpacity>
    );
  };

  const contador = (clave) => {
    const activo = filtro === clave;
    const total = usuarios ? cuentas[clave] : "–";
    return (
      <TouchableOpacity
        key={clave}
        style={[styles.contador, activo && styles.contadorActivo]}
        onPress={() => setFiltro(clave)}
        accessibilityRole="button"
        accessibilityLabel={`${t(`adm_filter_${clave}`)}: ${total}`}
        accessibilityState={{ selected: activo }}
      >
        <Text style={[styles.contadorNumero, activo && styles.textoActivo]}>{total}</Text>
        <Text style={[styles.contadorTexto, activo && styles.textoActivo]} numberOfLines={1}>{t(`adm_filter_${clave}`)}</Text>
      </TouchableOpacity>
    );
  };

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
            renderItem={renderUsuario}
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
  contador: { flex: 1, minHeight: 58, justifyContent: "center", paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12, backgroundColor: "#171a1c", borderWidth: 1, borderColor: "#24282c" },
  contadorActivo: { backgroundColor: "#88adff", borderColor: "#88adff" },
  contadorNumero: { color: "#ffffff", fontSize: 19, lineHeight: 24, fontFamily: "Lexend_700Bold" },
  contadorTexto: { color: "#aaabad", fontSize: 14, fontFamily: "Manrope_600SemiBold" },
  textoActivo: { color: "#0c0e10" },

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
  fila: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 68, paddingVertical: 10, borderBottomWidth: 1, borderColor: "#24282c" },
  filaDatos: { flex: 1 },
  nombre: { color: "#ffffff", fontSize: 16, fontFamily: "Lexend_700Bold" },
  correo: { color: "#aaabad", fontSize: 14, fontFamily: "Manrope_500Medium", marginTop: 1 },
  etiquetas: { color: "#88adff", fontSize: 13, fontFamily: "Manrope_700Bold", marginTop: 2 },
  suspendida: { color: "#ffb86c" },
  vacio: { color: "#aaabad", fontSize: 15, textAlign: "center", marginTop: 40, fontFamily: "Manrope_500Medium" },
});
