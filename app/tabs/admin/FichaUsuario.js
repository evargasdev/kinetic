import Ionicons from "@react-native-vector-icons/ionicons";
import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { recuperacion } from "../../supabaseClient";
import { ROLES, invocarAdmin } from "../../utils/admin";
import { mensajeDeError } from "../../utils/errores";
import Avatar from "./Avatar";
import Confirmacion from "./Confirmacion";

// Todo lo que se puede hacer con una cuenta. Cada acción se confirma en esta misma ventana.
export default function FichaUsuario({ usuario, esPropia, onCerrar, onCambio, onEliminado }) {
  const { t } = useTranslation();
  const [pendiente, setPendiente] = useState(null); // { tipo, rol }
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState(null);
  const [hecho, setHecho] = useState(null);

  const { userId, email } = usuario;
  const nombre = usuario.nombre || t("adm_no_name");
  const rolActual = usuario.role || "user";
  const suspendida = usuario.active === false;

  const preguntar = (tipo, rol) => {
    setError(null);
    setHecho(null);
    setPendiente({ tipo, rol });
  };
  const cancelar = () => {
    setError(null);
    setPendiente(null);
  };
  const cerrar = () => { if (!ocupado) onCerrar(); };

  const ACCIONES = {
    rol: () => {
      const role = t(`role_${pendiente.rol}`);
      return {
        pregunta: t("adm_role_ask", { role, name: nombre }),
        nota: t(`adm_role_note_${pendiente.rol}`),
        boton: t("adm_role_confirm", { role }),
        hacer: () => invocarAdmin({ action: "update-role", userId, role: pendiente.rol }),
        cambio: { role: pendiente.rol },
        hecho: t("adm_role_done", { role }),
      };
    },
    suspender: () => ({
      pregunta: t("adm_suspend_ask", { name: nombre }),
      nota: t("adm_suspend_note"),
      boton: t("adm_suspend"),
      hacer: () => invocarAdmin({ action: "toggle-active", userId, active: false }),
      cambio: { active: false },
      hecho: t("adm_suspend_done"),
    }),
    reactivar: () => ({
      pregunta: t("adm_reactivate_ask", { name: nombre }),
      nota: t("adm_reactivate_note"),
      boton: t("adm_reactivate"),
      hacer: () => invocarAdmin({ action: "toggle-active", userId, active: true }),
      cambio: { active: true },
      hecho: t("adm_reactivate_done"),
    }),
    enlace: () => ({
      pregunta: t("adm_link_ask", { email }),
      nota: t("adm_link_note"),
      boton: t("adm_link_confirm"),
      hacer: async () => {
        const { error: fallo } = await recuperacion.auth.resetPasswordForEmail(email, { redirectTo: "kinetic://reset-password" });
        if (fallo) throw fallo;
      },
      hecho: t("adm_link_done", { email }),
    }),
    eliminar: () => ({
      pregunta: t("adm_delete_ask", { name: nombre }),
      nota: t("adm_delete_note"),
      boton: t("adm_delete"),
      peligro: true,
      escribir: usuario.nombre?.trim() || email || t("adm_no_name"),
      hacer: () => invocarAdmin({ action: "delete-user", userId }),
    }),
  };
  const accion = pendiente && ACCIONES[pendiente.tipo]();

  const confirmar = async () => {
    setOcupado(true);
    setError(null);
    try {
      await accion.hacer();
    } catch (fallo) {
      setError(mensajeDeError(fallo));
      setOcupado(false);
      return;
    }
    if (pendiente.tipo === "eliminar") {
      onEliminado(usuario);
      return;
    }
    if (accion.cambio) onCambio(usuario.id, accion.cambio);
    setHecho(accion.hecho);
    setPendiente(null);
    setOcupado(false);
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={cerrar}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.fondo}>
        <View style={styles.hoja} accessibilityViewIsModal>
          <View style={styles.cabecera}>
            <Avatar usuario={usuario} tamano={52} />
            <View style={styles.datos}>
              <Text style={styles.nombre} numberOfLines={2}>{nombre}</Text>
              <Text style={styles.correo} numberOfLines={1}>{email || t("adm_no_email")}</Text>
              {suspendida && <Text style={styles.suspendida}>{t("adm_suspended")}</Text>}
            </View>
            <TouchableOpacity style={styles.cerrar} onPress={cerrar} disabled={ocupado} accessibilityRole="button" accessibilityLabel={t("close")}>
              <Ionicons name="close" size={24} color="#eeeef0" />
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={styles.cuerpo} keyboardShouldPersistTaps="handled">
            {esPropia ? (
              <Text style={styles.propia}>{t("adm_own_account")}</Text>
            ) : accion ? (
              <Confirmacion
                key={pendiente.tipo}
                pregunta={accion.pregunta}
                nota={accion.nota}
                boton={accion.boton}
                peligro={accion.peligro}
                escribir={accion.escribir}
                error={error}
                ocupado={ocupado}
                onCancelar={cancelar}
                onConfirmar={confirmar}
              />
            ) : (
              <>
                {!!hecho && <Text style={styles.hecho} accessibilityLiveRegion="polite">{hecho}</Text>}

                <Text style={styles.seccion} accessibilityRole="header">{t("adm_role")}</Text>
                <View style={styles.roles} accessibilityRole="radiogroup">
                  {ROLES.map((rol) => {
                    const actual = rol === rolActual;
                    return (
                      <TouchableOpacity
                        key={rol}
                        style={[styles.rol, actual && styles.rolActual]}
                        onPress={() => preguntar("rol", rol)}
                        disabled={actual}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: actual, disabled: actual }}
                      >
                        <Text style={[styles.rolTexto, actual && styles.rolTextoActual]}>{t(`role_${rol}`)}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <Text style={styles.seccion} accessibilityRole="header">{t("adm_access")}</Text>
                <Opcion
                  icono={suspendida ? "lock-open-outline" : "ban-outline"}
                  color={suspendida ? "#88adff" : "#ffb86c"}
                  texto={t(suspendida ? "adm_reactivate" : "adm_suspend")}
                  onPress={() => preguntar(suspendida ? "reactivar" : "suspender")}
                />
                {!!email && <Opcion icono="mail-outline" color="#88adff" texto={t("adm_link")} onPress={() => preguntar("enlace")} />}

                <View style={styles.separador} />
                <Opcion icono="trash-outline" color="#ff716c" colorTexto="#ff716c" texto={t("adm_delete")} onPress={() => preguntar("eliminar")} />
              </>
            )}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function Opcion({ icono, color, colorTexto = "#eeeef0", texto, onPress }) {
  return (
    <TouchableOpacity style={styles.opcion} onPress={onPress} accessibilityRole="button" accessibilityLabel={texto}>
      <Ionicons name={icono} size={22} color={color} />
      <Text style={[styles.opcionTexto, { color: colorTexto }]}>{texto}</Text>
      <Ionicons name="chevron-forward" size={18} color="#aaabad" />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  fondo: { flex: 1, justifyContent: "flex-end", alignItems: "center", backgroundColor: "rgba(0,0,0,0.75)" },
  hoja: { width: "100%", maxWidth: 560, maxHeight: "90%", backgroundColor: "#171a1c", borderTopLeftRadius: 20, borderTopRightRadius: 20, borderWidth: 1, borderBottomWidth: 0, borderColor: "#24282c" },
  cabecera: { flexDirection: "row", alignItems: "center", gap: 12, paddingLeft: 20, paddingRight: 10, paddingVertical: 16, borderBottomWidth: 1, borderColor: "#24282c" },
  datos: { flex: 1 },
  nombre: { color: "#ffffff", fontSize: 18, fontFamily: "Lexend_700Bold" },
  correo: { color: "#aaabad", fontSize: 14, fontFamily: "Manrope_500Medium", marginTop: 2 },
  suspendida: { color: "#ffb86c", fontSize: 14, fontFamily: "Manrope_700Bold", marginTop: 2 },
  cerrar: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  cuerpo: { padding: 20, paddingBottom: 36 },
  propia: { color: "#eeeef0", fontSize: 15, lineHeight: 22, fontFamily: "Manrope_500Medium" },
  hecho: { color: "#eeeef0", fontSize: 15, lineHeight: 21, fontFamily: "Manrope_600SemiBold", backgroundColor: "#24282c", borderRadius: 10, padding: 12, marginBottom: 18, overflow: "hidden" },
  seccion: { color: "#aaabad", fontSize: 14, fontFamily: "Manrope_600SemiBold", marginBottom: 8 },
  roles: { flexDirection: "row", backgroundColor: "#0c0e10", borderRadius: 12, padding: 4, marginBottom: 22 },
  rol: { flex: 1, minHeight: 44, borderRadius: 9, alignItems: "center", justifyContent: "center" },
  rolActual: { backgroundColor: "#88adff" },
  rolTexto: { color: "#eeeef0", fontSize: 15, fontFamily: "Manrope_600SemiBold" },
  rolTextoActual: { color: "#0c0e10", fontFamily: "Manrope_700Bold" },
  opcion: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 52 },
  opcionTexto: { flex: 1, fontSize: 16, fontFamily: "Manrope_600SemiBold" },
  separador: { height: 1, backgroundColor: "#24282c", marginVertical: 14 },
});
