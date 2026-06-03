import UniqueValueRenderer from "@arcgis/core/renderers/UniqueValueRenderer.js";
import { relleno, hexRgb } from "../util/simbologia";
import { CANDIDATOS } from "../data/candidatos";
import { VIS } from "../state";

// MAPA B — Bivariado: COLOR = quién gana, INTENSIDAD = respaldo sobre el padrón.
// Usa la clase precomputada `biv_class` = "{codcan}|{bin}" (bin ∈ bajo/medio/alto),
// porque el SDK no trae un renderer de relación. La intensidad se simula con alpha.
// Alpha 0–1 (el array Color de ArcGIS espera 0–1; pasar 0–255 lo clampea a 1 = sólido).
// Sobre el basemap oscuro, alpha bajo deja ver el fondo → simula "pálido" (poco respaldo).
const ALPHA: Record<string, number> = { alto: 0.95, medio: 0.5, bajo: 0.2 };
const ETIQ: Record<string, string> = { alto: "≥30% padrón", medio: "20–30%", bajo: "<20%" };

export function rendererBivariado() {
  // Solo candidatos que ganan algún territorio (evita una leyenda de 39 entradas
  // con 11 candidatos que nunca pintan). Si aún no se cargó la capa, mostrar todos.
  const cands = VIS.ganadores.length
    ? CANDIDATOS.filter((c) => VIS.ganadores.includes(c.codcan))
    : CANDIDATOS;
  const infos: any[] = [];
  for (const c of cands) {
    const [r, g, b] = hexRgb(c.color);
    for (const bin of ["alto", "medio", "bajo"] as const) {
      infos.push({
        value: `${c.codcan}|${bin}`,
        symbol: relleno([r, g, b, ALPHA[bin]]),
        label: `${c.apellido} · ${ETIQ[bin]}`,
      });
    }
  }
  return new UniqueValueRenderer({
    field: "biv_class",
    legendOptions: { title: "Ganador × respaldo (padrón)" },
    defaultSymbol: relleno([220, 220, 220, 180]),
    defaultLabel: "otro / sin dato",
    uniqueValueInfos: infos,
  });
}
