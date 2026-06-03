import { rendererCortes, SECUENCIAL } from "../util/simbologia";

const C = SECUENCIAL.Blues;

// MAPA D — Competitividad: margen 1º–2º sobre válidos.
// SECUENCIAL (no divergente): el margen es unidireccional (siempre ≥ 0), no tiene
// dos polos. Convención del visor "más del fenómeno = más oscuro" (como abstención):
// reñido = azul intenso (el hallazgo: dónde se jugó por poco); aplastado = azul pálido.
export function rendererMargen() {
  return rendererCortes("margen_pct_validos", [
    { min: 0,   max: 5,   color: C[4], label: "< 5 % (empate técnico)" },
    { min: 5,   max: 15,  color: C[3], label: "5 – 15 % (reñido)" },
    { min: 15,  max: 30,  color: C[2], label: "15 – 30 % (cómodo)" },
    { min: 30,  max: 50,  color: C[1], label: "30 – 50 % (holgado)" },
    { min: 50,  max: 101, color: C[0], label: "≥ 50 % (aplastado)" },
  ], "Margen 1º–2º (% válidos)");
}
