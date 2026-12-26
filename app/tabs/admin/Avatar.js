import { Image } from "expo-image";
import React from "react";
import { StyleSheet, Text, View } from "react-native";

// Foto o, si no tiene, su inicial. Decorativo: el nombre siempre va al lado.
export default function Avatar({ usuario, tamano = 44 }) {
  const forma = { width: tamano, height: tamano, borderRadius: tamano / 2 };
  if (usuario.foto_url) {
    return <Image source={{ uri: usuario.foto_url }} style={[styles.base, forma]} contentFit="cover" accessible={false} />;
  }
  const inicial = (usuario.nombre || usuario.email || "?").trim().charAt(0).toUpperCase();
  return (
    <View style={[styles.base, forma]} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <Text style={styles.inicial}>{inicial}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: { backgroundColor: "#24282c", alignItems: "center", justifyContent: "center" },
  inicial: { color: "#eeeef0", fontSize: 17, fontFamily: "Lexend_700Bold" },
});
