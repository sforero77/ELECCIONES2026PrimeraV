import DotDensityRenderer from "@arcgis/core/renderers/DotDensityRenderer.js";
import { RELEVANTES } from "../data/candidatos";

// MAPA C′ — Dot-density: 1 punto = N votos por candidato. Desmonta el "mar de
// color": el tamaño visual pasa a ser proporcional a la cantidad de gente.
// Solo candidatos con presencia real (≥2% nacional): los 9 restantes (<1% c/u)
// aportan puntos despreciables y saturaban la leyenda con 13 entradas.
export function rendererDotDensity() {
  return new DotDensityRenderer({
    dotValue: 2500,                 // votos por punto
    dotSize: 2.4,                   // px por punto (default 1 = casi invisible)
    referenceScale: null as any,    // densidad fija por área (no escala con zoom)
    outline: { width: 0.3, color: [120, 120, 120, 0.4] } as any,
    legendOptions: { unit: "votos por punto" },
    attributes: RELEVANTES.map((c) => ({
      field: `votos_c${c.codcan}`,
      color: c.color,
      label: c.apellido,
    })),
  });
}
