// Identidad y color de los 13 candidatos presidenciales (codcan 1..13).
// Paleta categórica color-blind safe (base Okabe-Ito + extensión Tol).
export interface Candidato {
  codcan: string;
  apellido: string;   // etiqueta corta para leyendas
  nombre: string;     // nombre completo
  color: string;      // hex
}

export const CANDIDATOS: Candidato[] = [
  // Cepeda = MORADO y De la Espriella = NARANJA: identidad cromática fija por decisión
  // editorial (sobreescribe el azul Okabe-Ito original). El morado violeta se distingue
  // del magenta de P. Valencia (#AA4499) y contrasta con el naranja de De la Espriella.
  { codcan: "1",  apellido: "Cepeda",          nombre: "Iván Cepeda Castro",            color: "#7E4FC0" },
  { codcan: "2",  apellido: "C. López",        nombre: "Claudia López",                 color: "#E69F00" },
  { codcan: "3",  apellido: "Botero",          nombre: "Raúl Santiago Botero Jaramillo", color: "#009E73" },
  { codcan: "4",  apellido: "De la Espriella", nombre: "Abelardo De la Espriella",      color: "#D55E00" },
  { codcan: "5",  apellido: "Lizcano",         nombre: "Óscar Mauricio Lizcano Arango", color: "#56B4E9" },
  { codcan: "6",  apellido: "M. Uribe",        nombre: "Miguel Uribe Londoño",          color: "#CC79A7" },
  { codcan: "7",  apellido: "Garvin",          nombre: "Sondra Macollins Garvin Pinto", color: "#F0E442" },
  { codcan: "8",  apellido: "Barreras",        nombre: "Roy Leonardo Barreras Montealegre", color: "#882255" },
  { codcan: "9",  apellido: "Caicedo",         nombre: "Carlos Eduardo Caicedo Omar",   color: "#117733" },
  { codcan: "10", apellido: "Matamoros",       nombre: "Gustavo Matamoros Camacho",     color: "#332288" },
  { codcan: "11", apellido: "P. Valencia",     nombre: "Paloma Valencia Laserna",       color: "#AA4499" },
  { codcan: "12", apellido: "Fajardo",         nombre: "Sergio Fajardo Valderrama",     color: "#44AA99" },
  { codcan: "13", apellido: "Murillo",         nombre: "Luis Gilberto Murillo Urrutia", color: "#999999" },
];

export const POR_CODCAN: Record<string, Candidato> = Object.fromEntries(
  CANDIDATOS.map((c) => [c.codcan, c]),
);

// Candidatos con presencia real (≥ ~2% nacional sobre válidos): Cepeda 41.2%,
// De la Espriella 43.5%, P. Valencia 6.9%, Fajardo 4.2%. El resto (cada uno <1%)
// aporta puntos despreciables en el dot-density; se omiten para no inflar la leyenda.
export const RELEVANTES_CODCAN = ["1", "4", "11", "12"] as const;
export const RELEVANTES: Candidato[] = CANDIDATOS.filter((c) =>
  (RELEVANTES_CODCAN as readonly string[]).includes(c.codcan),
);

// % nacional sobre votos válidos (preconteo, suma de municipios). Para etiquetar y
// ordenar los small multiples: de un vistazo se ve quién pesa y quién no.
export const NACIONAL_PCT: Record<string, number> = {
  "4": 43.48, "1": 41.22, "11": 6.86, "12": 4.23, "2": 0.95, "3": 0.88,
  "5": 0.23, "6": 0.12, "7": 0.08, "13": 0.06, "8": 0.06, "9": 0.05, "10": 0.02,
};
