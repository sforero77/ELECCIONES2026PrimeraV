// config primero (assetsPath)
import { BASEMAP, HOME } from "./config";
import EsriMap from "@arcgis/core/Map.js";
import MapView from "@arcgis/core/views/MapView.js";
import FeatureLayer from "@arcgis/core/layers/FeatureLayer.js";
import SpatialReference from "@arcgis/core/geometry/SpatialReference.js";
import { nuevaParquetLayer } from "./layers/analisis";
import { rendererCortes, rampaCandidato } from "./util/simbologia";
import { CANDIDATOS, NACIONAL_PCT } from "./data/candidatos";

// Renderer secuencial de respaldo (% sobre válidos) para un candidato, en SU color.
// Mismo dominio (0/5/15/30/50) en todos los paneles → comparables entre sí.
function rendererCandidato(codcan: string, color: string) {
  const C = rampaCandidato(color);
  return rendererCortes(`pct_c${codcan}_validos`, [
    { min: 0,  max: 5,   color: C[0], label: "< 5 %" },
    { min: 5,  max: 15,  color: C[1], label: "5 – 15 %" },
    { min: 15, max: 30,  color: C[2], label: "15 – 30 %" },
    { min: 30, max: 50,  color: C[3], label: "30 – 50 %" },
    { min: 50, max: 101, color: C[4], label: "≥ 50 %" },
  ]);
}

const fmt = (v: number) => v.toLocaleString("es-CO", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const grid = document.getElementById("grid")!;
const ordenados = [...CANDIDATOS].sort(
  (a, b) => (NACIONAL_PCT[b.codcan] ?? 0) - (NACIONAL_PCT[a.codcan] ?? 0),
);

async function init() {
  // Cargar el GeoParquet UNA sola vez (desde R2) y traer los municipios con geometría;
  // luego 13 FeatureLayers cliente con esos mismos features (uno por candidato).
  const pq = await nuevaParquetLayer({ definitionExpression: "nivel = 'municipio'" });
  const q = pq.createQuery();
  q.where = "nivel = 'municipio'";
  q.outFields = ["*"];
  q.returnGeometry = true;
  const { features } = await pq.queryFeatures(q);
  const fields = pq.fields;
  const oidField = pq.objectIdField;
  const sr = new SpatialReference({ wkid: 4326 });

  for (const cand of ordenados) {
    const nac = NACIONAL_PCT[cand.codcan] ?? 0;
    const cell = document.createElement("div");
    cell.className = "cell";
    const cap = document.createElement("div");
    cap.className = "cap";
    const nom = document.createElement("span");
    nom.className = "cap-nom";
    nom.textContent = cand.apellido;
    const pct = document.createElement("span");
    pct.className = "cap-pct";
    pct.textContent = `${fmt(nac)}%`;
    pct.style.color = cand.color;
    cap.append(nom, pct);
    const sub = document.createElement("div");
    sub.className = "cap-sub";
    sub.textContent = cand.nombre;
    const mini = document.createElement("div");
    mini.className = "mini";
    cell.append(cap, sub, mini);
    grid.appendChild(cell);

    const layer = new FeatureLayer({
      source: features.map((f: any) => f.clone()),
      fields,
      objectIdField: oidField,
      geometryType: "polygon",
      spatialReference: sr,
      renderer: rendererCandidato(cand.codcan, cand.color),
    } as any);
    new MapView({
      container: mini,
      map: new EsriMap({ basemap: BASEMAP, layers: [layer] }),
      center: HOME.center,
      zoom: 4,
      ui: { components: [] },
      constraints: { snapToZoom: false },
    });
  }
}
void init();
