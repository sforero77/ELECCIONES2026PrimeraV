import { rendererAbstencion } from "./renderers/abstencion";
import { rendererGanadorInclAbst } from "./renderers/ganadorInclAbst";
import { rendererMargen } from "./renderers/margen";
import { rendererCalidad } from "./renderers/calidad";
import { rendererBivariado } from "./renderers/bivariado";
import { rendererDotDensity } from "./renderers/dotDensity";
import { rendererLisa } from "./renderers/lisa";
import { rendererGiStar } from "./renderers/giStar";
import { rendererResiduo } from "./renderers/residuo";
import { rendererPolarizacion } from "./renderers/polarizacion";
import { rendererLeanLR } from "./renderers/leanLR";
import { rendererEntropia } from "./renderers/entropia";

export interface MapaDef {
  id: string;
  titulo: string;        // botón
  categoria: string;     // pregunta que responde (agrupa el selector)
  subtitulo: string;     // tagline corto bajo el título
  comoLeer: string;      // método estadístico + cómo se lee (para público no técnico)
  insight: string;       // QUÉ MUESTRA: el hallazgo concreto que revelan los datos
  renderer: () => any;
  soloMunicipio?: boolean;  // análisis municipal: sin datos a nivel departamento
  efecto?: string;          // layer.effect (ej. glow sutil) cuando el objetivo es intensidad/focos
}

// Mapas organizados por la PREGUNTA que responden (no por técnica), con una explicación
// llana del método. El selector los agrupa por `categoria`; la leyenda se actualiza sola.
export const MAPAS: MapaDef[] = [
  // ── ¿Quién ganó y por cuánto? ──────────────────────────────────────────────
  {
    id: "bivariado", categoria: "¿Quién ganó y por cuánto?",
    titulo: "Ganador × respaldo",
    subtitulo: "Bivariado (mapa B): quién gana y con cuánto respaldo real.",
    comoLeer: "El color indica el candidato ganador; la intensidad, su respaldo sobre el padrón. Un color pálido = ganó, pero con poco apoyo del total de habilitados.",
    insight: "Solo dos candidatos ganan territorio (Cepeda y De la Espriella). El color pálido delata dónde se ganó con poco respaldo real del padrón.",
    renderer: rendererBivariado,
  },
  {
    id: "margen", categoria: "¿Quién ganó y por cuánto?",
    titulo: "Competitividad",
    subtitulo: "Margen 1º–2º sobre válidos (mapa D): reñido vs aplastado.",
    comoLeer: "Diferencia en puntos entre el 1º y el 2º sobre los votos válidos. Azul = empate técnico/reñido; rojo = victoria aplastante.",
    insight: "Gran parte del país se definió por márgenes amplios, pero persiste un cinturón de municipios en empate técnico donde todo se jugó por poco.",
    renderer: rendererMargen,
  },

  // ── ¿Dónde no votaron? ─────────────────────────────────────────────────────
  {
    id: "abstencion", categoria: "¿Dónde no votaron?",
    titulo: "Abstención",
    subtitulo: "Abstención sobre el padrón (mapa A). Denominador correcto = censo.",
    comoLeer: "% del censo electoral que no votó. Coropleta secuencial: a más oscuro, más abstención.",
    insight: "La abstención nacional fue del 41,5% (sobre el censo). Pero no es uniforme ni aleatoria: se concentra en regiones enteras, no en municipios sueltos.",
    renderer: rendererAbstencion,
  },
  {
    id: "ganadorAbst", categoria: "¿Dónde no votaron?",
    titulo: "Ganador (con abstención)",
    subtitulo: "Quién es el bloque más grande si la abstención compite como un candidato más.",
    comoLeer: "En cada municipio se compara al candidato más votado contra los que NO votaron. Rojo = la abstención es el bloque más grande; un color de candidato = ahí ese candidato superó a la abstención.",
    insight: "Tratada como un competidor más, la abstención sería la fuerza más votada del país: “gana” en 824 de 1.121 municipios; solo en 297 un candidato la supera.",
    renderer: rendererGanadorInclAbst,
  },
  {
    id: "puntos", categoria: "¿Dónde no votaron?",
    titulo: "Dot-density",
    subtitulo: "1 punto = 2.500 votos por candidato (mapa C′): el tamaño real de la gente.",
    comoLeer: "Cada punto representa 2.500 votos de un candidato (solo los 4 candidatos con >2% nacional, para no saturar). Desarma el “mar de color”: el peso visual pasa a ser proporcional a la cantidad de votantes.",
    insight: "El “mar de color” engaña: el electorado se apiña en pocas zonas densas; buena parte del territorio casi no pesa en votos.",
    renderer: rendererDotDensity,
  },

  // ── ¿Qué tan dividido está el voto? ────────────────────────────────────────
  {
    id: "polarizacion", categoria: "¿Qué tan dividido está el voto?",
    titulo: "Polarización",
    subtitulo: "Qué tan dividido está el electorado entre bloques (sobre el universo de votos).",
    comoLeer: "Fraccionalización de Rae sobre TODO el universo de votos (izquierda/centro/derecha/blanco/nulo): a más oscuro, más repartido. La clasificación de candidatos por bloque es una asignación editorial del equipo (la fuente no la provee).",
    insight: "Los municipios más polarizados son también los más reñidos (correlación 0,89): donde el país se parte en dos, la elección se decide por poco.",
    renderer: rendererPolarizacion,
  },
  {
    id: "lean", categoria: "¿Qué tan dividido está el voto?",
    titulo: "Izquierda ↔ Derecha",
    subtitulo: "Inclinación del voto por bloques (share derecha − share izquierda).",
    comoLeer: "Diferencia entre el apoyo a la derecha y a la izquierda, sobre quienes votaron. Rojo = inclina a la izquierda; azul = a la derecha (convención política tradicional). Clasificación de bloques: editorial.",
    insight: "El país se parte geográficamente: el sur y el Pacífico se inclinan a la izquierda; el interior andino y los Llanos, a la derecha.",
    renderer: rendererLeanLR,
  },
  {
    id: "entropia", categoria: "¿Qué tan dividido está el voto?",
    titulo: "Fragmentación",
    subtitulo: "Entropía del voto a candidatos: un favorito claro vs voto repartido.",
    comoLeer: "Entropía de Shannon normalizada sobre los votos a candidatos. Bajo (claro) = hay un favorito dominante; alto (oscuro) = el voto se reparte entre varios.",
    insight: "Donde el voto se fragmenta entre muchos candidatos, ningún bloque logra imponerse: la fragmentación va de la mano de la indecisión.",
    renderer: rendererEntropia,
  },
  {
    id: "calidad", categoria: "¿Qué tan dividido está el voto?",
    titulo: "Calidad del voto",
    subtitulo: "Blanco + nulo + no marcado entre quienes votaron (mapa G).",
    comoLeer: "Suma de voto en blanco, nulo y no marcado, sobre quienes sí fueron a votar. A más oscuro, más “descontento activo” entre los que participaron.",
    insight: "El voto blanco y nulo añade una capa de rechazo a la abstención: el descontento va más allá de quedarse en casa.",
    renderer: rendererCalidad,
  },

  // ── ¿Hay patrones regionales? ──────────────────────────────────────────────
  {
    id: "lisa", categoria: "¿Hay patrones regionales?",
    titulo: "Clusters LISA",
    subtitulo: "Clusters locales de abstención (Local Moran, p<0.05).",
    comoLeer: "Local Moran (p<0.05): rojo = clúster de alta abstención rodeado de alta (HH); azul = baja rodeada de baja (LL); naranja/celeste = atípicos espaciales.",
    insight: "La abstención forma clústeres regionales nítidos (no es ruido): manchas contiguas de alta y de baja participación.",
    renderer: () => rendererLisa("lisa_abst"),
    soloMunicipio: true,
  },
  {
    id: "gi", categoria: "¿Hay patrones regionales?",
    titulo: "Hotspots Gi*",
    subtitulo: "Hotspots/coldspots de abstención (Getis-Ord Gi*).",
    comoLeer: "Getis-Ord Gi*: rojo = foco caliente (hotspot) de abstención estadísticamente significativo; azul = foco frío (coldspot). El tono indica la confianza (95%/99%).",
    insight: "Los focos calientes de abstención están en la periferia (Pacífico, Amazonía); los fríos, en el altiplano cundiboyacense.",
    renderer: () => rendererGiStar("gi_abst"),
    soloMunicipio: true,
  },
  {
    id: "residuo", categoria: "¿Hay patrones regionales?",
    titulo: "Residuos OLS",
    subtitulo: "Abstención que el tamaño y la fragmentación NO explican (Fase 4).",
    comoLeer: "Residuos de una regresión OLS de la abstención contra tamaño (log censo) y fragmentación (nec). Rojo = más abstención de la predicha; azul = menos. Lo que el modelo no explica.",
    insight: "Ni el tamaño del municipio ni la fragmentación explican la abstención (R²=0,02): el patrón es regional y reclama causas externas.",
    renderer: rendererResiduo,
    soloMunicipio: true,
  },
];
