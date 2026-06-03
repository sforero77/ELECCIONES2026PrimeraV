import UniqueValueRenderer from "@arcgis/core/renderers/UniqueValueRenderer.js";
import { relleno } from "../util/simbologia";
import { CANDIDATOS } from "../data/candidatos";

// Renderer categórico de GANADOR (color cualitativo por candidato).
// Útil para el mapa de ganador y para colorear el cartograma.
export function rendererGanador() {
  return new UniqueValueRenderer({
    field: "ganador_codcan",
    defaultSymbol: relleno("#dddddd"),
    defaultLabel: "sin ganador",
    uniqueValueInfos: CANDIDATOS.map((c) => ({
      value: c.codcan,
      symbol: relleno(c.color),
      label: c.apellido,
    })),
  });
}
