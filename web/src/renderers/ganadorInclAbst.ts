import UniqueValueRenderer from "@arcgis/core/renderers/UniqueValueRenderer.js";
import { relleno } from "../util/simbologia";
import { CANDIDATOS } from "../data/candidatos";
import { VIS } from "../state";

// "Ganador contando la abstención como un competidor más": en cada municipio, ¿quién es
// el bloque MÁS GRANDE — un candidato o los que NO votaron? La abstención "gana" donde
// supera al candidato más votado (los 824 municipios del "tercer competidor"); en el
// resto pinta el color del candidato que sí superó a la abstención.
// Se resuelve en el renderer con Arcade (valueExpression) — sin columna nueva en datos.
export function rendererGanadorInclAbst() {
  const cands = VIS.ganadores.length
    ? CANDIDATOS.filter((c) => VIS.ganadores.includes(c.codcan))
    : CANDIDATOS;
  const infos: any[] = [
    { value: "ABST", symbol: relleno("#b30000"), label: "Abstención (el “tercer competidor”)" },
  ];
  for (const c of cands) {
    infos.push({ value: c.codcan, symbol: relleno(c.color), label: c.apellido });
  }
  return new UniqueValueRenderer({
    valueExpression:
      "IIf($feature.abstencion_supera_ganador == 1, 'ABST', Text($feature.ganador_codcan))",
    valueExpressionTitle: "Bloque más grande",
    legendOptions: { title: "Bloque más grande (incl. abstención)" },
    defaultSymbol: relleno("#888888"),
    defaultLabel: "sin dato",
    uniqueValueInfos: infos,
  });
}
