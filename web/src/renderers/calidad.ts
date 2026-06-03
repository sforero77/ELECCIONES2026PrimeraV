import { rendererCortes, SECUENCIAL } from "../util/simbologia";

const C = SECUENCIAL.RdPu;

// MAPA G — Calidad del voto / descontento activo:
// (blanco + nulo + no marcado) sobre quienes votaron. A más oscuro, más
// descontento activo entre quienes sí fueron a las urnas.
export function rendererCalidad() {
  return rendererCortes("descontento_activo", [
    { min: 0,  max: 3,   color: C[0], label: "< 3 %" },
    { min: 3,  max: 5,   color: C[1], label: "3 – 5 %" },
    { min: 5,  max: 8,   color: C[2], label: "5 – 8 %" },
    { min: 8,  max: 12,  color: C[3], label: "8 – 12 %" },
    { min: 12, max: 101, color: C[4], label: "≥ 12 %" },
  ], "Blanco + nulo + no marcado (% de votantes)");
}
