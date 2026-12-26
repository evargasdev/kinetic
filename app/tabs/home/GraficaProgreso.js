import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Path, Text as TextoSvg } from 'react-native-svg';
import { escala, fechaCorta } from '../../utils/progreso';

const ALTO = 190;
const MARGEN = { arriba: 14, derecha: 14, abajo: 26, izquierda: 40 };

// Una sola línea sobre un solo eje. Los días se separan según el tiempo real.
// Es decorativa para el lector de pantalla: los mismos datos están en la lista.
export default function GraficaProgreso({ dias, medida, elegido, onElegir, idioma }) {
  const [ancho, setAncho] = useState(300);
  const valores = dias.map((d) => d[medida]);
  const marcas = escala(valores);
  const [minimo, maximo] = [marcas[0], marcas.at(-1)];
  const tiempos = dias.map((d) => Date.parse(d.fecha));
  const [inicio, fin] = [tiempos[0], tiempos.at(-1)];

  const x = (i) => MARGEN.izquierda + ((tiempos[i] - inicio) / (fin - inicio || 1)) * (ancho - MARGEN.izquierda - MARGEN.derecha);
  const y = (valor) => ALTO - MARGEN.abajo - ((valor - minimo) / (maximo - minimo)) * (ALTO - MARGEN.arriba - MARGEN.abajo);
  const linea = valores.map((v, i) => `${i ? 'L' : 'M'}${x(i)},${y(v)}`).join(' ');

  // El dedo no acierta un punto de 4 px: se elige el más cercano
  const elegir = ({ nativeEvent }) => {
    const distancias = dias.map((_, i) => Math.abs(x(i) - nativeEvent.locationX));
    onElegir(distancias.indexOf(Math.min(...distancias)));
  };

  return (
    <View
      onLayout={(e) => setAncho(e.nativeEvent.layout.width)}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      aria-hidden
    >
      <Svg width={ancho} height={ALTO}>
        {marcas.map((marca) => (
          <React.Fragment key={marca}>
            <Line x1={MARGEN.izquierda} x2={ancho - MARGEN.derecha} y1={y(marca)} y2={y(marca)} stroke="#24282c" strokeWidth={1} />
            <TextoSvg x={MARGEN.izquierda - 8} y={y(marca) + 4} fill="#aaabad" fontSize={12} fontFamily="Manrope_500Medium" textAnchor="end">{marca}</TextoSvg>
          </React.Fragment>
        ))}
        <Line x1={x(elegido)} x2={x(elegido)} y1={MARGEN.arriba} y2={ALTO - MARGEN.abajo} stroke="#46484a" strokeWidth={1} />
        <Path d={linea} stroke="#88adff" strokeWidth={2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
        {valores.map((v, i) => (
          <Circle key={dias[i].fecha} cx={x(i)} cy={y(v)} r={i === elegido ? 6 : 4} fill={i === elegido ? '#ffffff' : '#88adff'} stroke="#171a1c" strokeWidth={2} />
        ))}
        <TextoSvg x={MARGEN.izquierda} y={ALTO - 6} fill="#aaabad" fontSize={12} fontFamily="Manrope_500Medium">{fechaCorta(dias[0].fecha, idioma)}</TextoSvg>
        <TextoSvg x={ancho - MARGEN.derecha} y={ALTO - 6} fill="#aaabad" fontSize={12} fontFamily="Manrope_500Medium" textAnchor="end">{fechaCorta(dias.at(-1).fecha, idioma)}</TextoSvg>
      </Svg>
      <View testID="grafica-toque" style={StyleSheet.absoluteFill} onStartShouldSetResponder={() => true} onResponderGrant={elegir} onResponderMove={elegir} />
    </View>
  );
}
