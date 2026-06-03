import UniqueValueRenderer from "@arcgis/core/renderers/UniqueValueRenderer.js";
import { relleno } from "../util/simbologia";

// MAPA E — Clusters LISA (Local Moran). Convención GeoDa:
// HH (rojo) = clúster de valores altos; LL (azul) = clúster de valores bajos;
// HL/LH = atípicos espaciales; ns = no significativo (p≥0.05).
export function rendererLisa(field = "lisa_abst") {
  return new UniqueValueRenderer({
    field,
    legendOptions: { title: "Zonas agrupadas de abstención" },
    uniqueValueInfos: [
      { value: "HH", symbol: relleno("#e8261c"), label: "Alta abstención agrupada (HH)" },
      { value: "LL", symbol: relleno("#2c7bb6"), label: "Baja abstención agrupada (LL)" },
      { value: "HL", symbol: relleno("#fdae61"), label: "Alta atípica (HL)" },
      { value: "LH", symbol: relleno("#abd9e9"), label: "Baja atípica (LH)" },
      // no significativo: oscuro y translúcido → recede sobre el basemap, resaltan los clusters
      { value: "ns", symbol: relleno([130, 138, 150, 48]), label: "no significativo" },
    ],
  });
}
