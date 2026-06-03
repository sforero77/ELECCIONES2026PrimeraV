import { rendererCortes } from "../util/simbologia";

// MAPA E′ — Residuos de la regresión OLS de abstención (Fase 4).
// El patrón espacial que el tamaño + fragmentación NO explican. Centrado en 0:
// azul = menos abstención de la predicha; rojo = más de la predicha.
export function rendererResiduo() {
  // Extremos vívidos (azul = menos abstención de la predicha; rojo = más); el centro
  // "≈ predicho" recede en oscuro translúcido para que el patrón no-explicado resalte.
  return rendererCortes("residuo_abst", [
    { min: -100, max: -10, color: "#2166ac",                 label: "≪ predicho (menos abst.)" },
    { min: -10,  max: -3,  color: "#7fb0d8",                 label: "−10 a −3 pp" },
    { min: -3,   max: 3,   color: "rgba(130,138,150,0.16)",  label: "≈ predicho" },
    { min: 3,    max: 10,  color: "#e34a33",                 label: "+3 a +10 pp" },
    { min: 10,   max: 100, color: "#b30000",                 label: "≫ predicho (más abst.)" },
  ], "Abstención no explicada por el modelo (pp)");
}
