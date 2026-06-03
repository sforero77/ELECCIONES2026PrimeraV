import SimpleFillSymbol from "@arcgis/core/symbols/SimpleFillSymbol.js";
import ClassBreaksRenderer from "@arcgis/core/renderers/ClassBreaksRenderer.js";

// hex "#rrggbb" -> [r,g,b] (para componer rgba con opacidad por bin).
export function hexRgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

// Rampa secuencial de 5 tonos EN EL COLOR del candidato, por ALPHA
// (transparente → pleno). Sobre el basemap OSCURO el bajo apoyo se funde con el
// fondo y el alto resalta en el color del candidato. Mantiene su identidad cromática.
export function rampaCandidato(hex: string): string[] {
  const [r, g, b] = hexRgb(hex);
  return [0.14, 0.34, 0.56, 0.78, 1].map((a) => `rgba(${r}, ${g}, ${b}, ${a})`);
}

// Relleno con hairline claro sutil: define los polígonos sobre el basemap OSCURO.
export function relleno(color: string | number[], anchoBorde = 0.3): SimpleFillSymbol {
  return new SimpleFillSymbol({
    color: color as any,
    outline: { color: [255, 255, 255, 0.16], width: anchoBorde },
  });
}

export interface Corte {
  min: number;
  max: number;
  color: string;
  label: string;
}

// Helper para construir un ClassBreaksRenderer a partir de cortes declarativos.
// `title` da un encabezado de leyenda legible (en vez del nombre crudo del campo).
export function rendererCortes(field: string, cortes: Corte[], title?: string): ClassBreaksRenderer {
  return new ClassBreaksRenderer({
    field,
    legendOptions: title ? { title } : undefined,
    defaultSymbol: relleno("#f0f0f0"),
    defaultLabel: "sin dato",
    classBreakInfos: cortes.map((c) => ({
      minValue: c.min,
      maxValue: c.max,
      symbol: relleno(c.color),
      label: c.label,
    })),
  });
}

// Paletas secuenciales color-blind safe (ColorBrewer).
export const SECUENCIAL = {
  // naranjas-rojos para magnitudes "negativas" (abstención, descontento)
  ORRd: ["#fef0d9", "#fdcc8a", "#fc8d59", "#e34a33", "#b30000"],
  // morados para magnitudes neutras
  Purples: ["#f2f0f7", "#cbc9e2", "#9e9ac8", "#756bb1", "#54278f"],
  // azules para respaldo/apoyo (no se confunde con el rojo de abstención)
  Blues: ["#eff3ff", "#bdd7e7", "#6baed6", "#3182bd", "#08519c"],
  // verdes = diversidad/fragmentación (no choca con la identidad azul de Cepeda)
  Greens: ["#edf8e9", "#bae4b3", "#74c476", "#31a354", "#006d2c"],
  // magenta = descontento/calidad del voto (distinto del morado de polarización)
  RdPu: ["#feebe2", "#fbb4b9", "#f768a1", "#c51b8a", "#7a0177"],
} as const;

// Paleta divergente (azul–gris–rojo) centrada en el empate (mapa D).
export const DIVERGENTE = ["#2166ac", "#67a9cf", "#d1e5f0", "#f7f7f7", "#fddbc7", "#ef8a62", "#b2182b"] as const;
