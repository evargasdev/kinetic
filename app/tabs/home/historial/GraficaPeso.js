import AwesomeIcon from "@react-native-vector-icons/material-design-icons";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";

const DIAS = {
  es: ["DOM", "LUN", "MAR", "MIE", "JUE", "VIE", "SAB"],
  en: ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"],
};

// Kilos levantados en los últimos 7 días entrenados. `dias` va del más nuevo al más viejo.
export default function GraficaPeso({ dias, idioma }) {
  const { t } = useTranslation();
  const datosGrafica = dias.slice(0, 7).reverse();
  const maxVolumen = datosGrafica.reduce((max, d) => Math.max(max, d.volumenDia), 1);
  const sumaVolumen = datosGrafica.reduce((acc, d) => acc + d.volumenDia, 0);
  const promedioVolumen = datosGrafica.length > 0 ? (sumaVolumen / datosGrafica.length) : 0;

  return (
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
            <Text style={styles.yAxisText}>{Math.round(maxVolumen)}</Text>
            <Text style={styles.yAxisText}>{Math.round(maxVolumen / 2)}</Text>
            <Text style={styles.yAxisText}>0</Text>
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
                const etiquetaDia = DIAS[idioma][dateObj.getDay()];

                return (
                  <View key={i} style={styles.chartPointContainer}>
                    <Text style={[styles.volumenTextTop, esMaximo && { color: "#88adff" }]}>
                      {Math.round(dia.volumenDia)}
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
  );
}

const styles = StyleSheet.create({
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
});
