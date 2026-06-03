import { rendererCortes, SECUENCIAL } from "../util/simbologia";

const C = SECUENCIAL.Purples;

// Polarización = fraccionalización de Rae sobre el UNIVERSO de votos (izq/centro/der/
// blanco/nulo). A más oscuro, electorado más dividido entre opciones. La asignación
// de bloques es editorial (ver disclaimer en el popup/cómo-leer).
export function rendererPolarizacion() {
  return rendererCortes("polarizacion", [
    { min: 0,    max: 0.30, color: C[0], label: "< 0.30 · concentrado" },
    { min: 0.30, max: 0.42, color: C[1], label: "0.30 – 0.42" },
    { min: 0.42, max: 0.50, color: C[2], label: "0.42 – 0.50" },
    { min: 0.50, max: 0.58, color: C[3], label: "0.50 – 0.58" },
    { min: 0.58, max: 1,    color: C[4], label: "≥ 0.58 · muy dividido" },
  ], "Polarización del electorado");
}
