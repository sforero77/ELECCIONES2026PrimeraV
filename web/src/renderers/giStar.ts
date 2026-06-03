import UniqueValueRenderer from "@arcgis/core/renderers/UniqueValueRenderer.js";
import { relleno } from "../util/simbologia";

// MAPA E — Hotspots Getis-Ord Gi*. Rojos = hotspots (agrupamiento de valores
// altos), azules = coldspots (valores bajos), por nivel de significancia.
export function rendererGiStar(field = "gi_abst") {
  return new UniqueValueRenderer({
    field,
    legendOptions: { title: "Focos de abstención (calientes / fríos)" },
    uniqueValueInfos: [
      { value: "hot99", symbol: relleno("#d6261f"), label: "Foco caliente 99% (alta abst.)" },
      { value: "hot95", symbol: relleno("#f08a3c"), label: "Foco caliente 95%" },
      { value: "cold95", symbol: relleno("#67a9cf"), label: "Foco frío 95% (baja abst.)" },
      { value: "cold99", symbol: relleno("#2166ac"), label: "Foco frío 99%" },
      // no significativo: oscuro translúcido → recede, resaltan los focos
      { value: "ns", symbol: relleno([130, 138, 150, 48]), label: "no significativo" },
    ],
  });
}
