import { rendererCortes, DIVERGENTE } from "../util/simbologia";

const D = DIVERGENTE; // azul → gris → rojo (lo reasignamos por convención política)

// lean_lr = share_der − share_izq sobre el universo de votos (votantes). Centrado en 0.
// Convención política tradicional (Latinoamérica): IZQUIERDA = rojo, DERECHA = azul.
export function rendererLeanLR() {
  return rendererCortes("lean_lr", [
    { min: -1,    max: -0.30, color: D[6], label: "≪ izquierda" },   // rojo intenso
    { min: -0.30, max: -0.10, color: D[4], label: "izquierda" },     // rojo claro
    { min: -0.10, max: 0.10,  color: D[3], label: "equilibrado" },   // gris
    { min: 0.10,  max: 0.30,  color: D[2], label: "derecha" },       // azul claro
    { min: 0.30,  max: 1,     color: D[0], label: "≫ derecha" },     // azul intenso
  ], "Inclinación izquierda ↔ derecha");
}
