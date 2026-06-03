import { rendererCortes, SECUENCIAL } from "../util/simbologia";

const C = SECUENCIAL.Greens;

// Entropía de Shannon normalizada (sobre votos a candidatos): qué tan repartido está el
// voto entre candidatos. Bajo = hay un favorito claro; alto = voto fragmentado.
export function rendererEntropia() {
  return rendererCortes("entropia", [
    { min: 0,    max: 0.20, color: C[0], label: "< 0.20 · un favorito" },
    { min: 0.20, max: 0.32, color: C[1], label: "0.20 – 0.32" },
    { min: 0.32, max: 0.42, color: C[2], label: "0.32 – 0.42" },
    { min: 0.42, max: 0.50, color: C[3], label: "0.42 – 0.50" },
    { min: 0.50, max: 1,    color: C[4], label: "≥ 0.50 · repartido" },
  ], "Fragmentación del voto");
}
