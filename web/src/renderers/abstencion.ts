import { rendererCortes, SECUENCIAL } from "../util/simbologia";

const C = SECUENCIAL.ORRd;

// MAPA A — Abstención sobre el padrón (% de censo que no votó).
// Secuencial: a más oscuro, más abstención. Denominador correcto = padrón.
export function rendererAbstencion() {
  return rendererCortes("pct_abstencion", [
    { min: 0,  max: 30,  color: C[0], label: "< 30 %" },
    { min: 30, max: 40,  color: C[1], label: "30 – 40 %" },
    { min: 40, max: 50,  color: C[2], label: "40 – 50 %" },
    { min: 50, max: 60,  color: C[3], label: "50 – 60 %" },
    { min: 60, max: 101, color: C[4], label: "≥ 60 %" },
  ], "Abstención (% del padrón)");
}
