// Scrollytelling "Colombia votó. El mapa miente." — un mapa fijo (sticky) que cambia
// de renderer/cámara por ACTO conforme el lector hace scroll. Reusa el GeoParquet (una
// sola carga) y los renderers del visor; cada `.step[data-beat]` dispara un beat vía
// IntersectionObserver. config primero (assetsPath, basemap, esriConfig).
import { BASEMAP, HOME, DATA } from "./config";
import "@arcgis/map-components/dist/components/arcgis-map";
import "@arcgis/map-components/dist/components/arcgis-legend";
import FeatureLayer from "@arcgis/core/layers/FeatureLayer.js";
import GeoJSONLayer from "@arcgis/core/layers/GeoJSONLayer.js";
import SpatialReference from "@arcgis/core/geometry/SpatialReference.js";
import UniqueValueRenderer from "@arcgis/core/renderers/UniqueValueRenderer.js";
import SimpleMarkerSymbol from "@arcgis/core/symbols/SimpleMarkerSymbol.js";
import { nuevaParquetLayer } from "./layers/analisis";
import { VIS } from "./state";
import { POR_CODCAN } from "./data/candidatos";
import { rendererBivariado } from "./renderers/bivariado";
import { rendererGanadorInclAbst } from "./renderers/ganadorInclAbst";
import { rendererGiStar } from "./renderers/giStar";
import { rendererLeanLR } from "./renderers/leanLR";
import { rendererPolarizacion } from "./renderers/polarizacion";

VIS.ganadores = ["1", "4"]; // Cepeda + De la Espriella (los únicos que ganan territorio)

const mapEl = document.querySelector("arcgis-map") as any;
mapEl.basemap = BASEMAP;
mapEl.center = HOME.center;
mapEl.zoom = HOME.zoom;

// Burbujas (acto 2): mismo criterio que el cartograma — color = candidato ganador,
// tamaño = votantes reales (área ∝ votantes).
function marcador(color: string) {
  return new SimpleMarkerSymbol({ color, style: "circle", outline: { color: [10, 12, 17, 0.85], width: 0.5 } });
}
function rendererBurbujas() {
  return new UniqueValueRenderer({
    valueExpression: "Text($feature.ganador_codcan)",
    legendOptions: { title: "Candidato ganador" },
    uniqueValueInfos: [
      { value: "1", symbol: marcador(POR_CODCAN["1"].color), label: POR_CODCAN["1"].apellido },
      { value: "4", symbol: marcador(POR_CODCAN["4"].color), label: POR_CODCAN["4"].apellido },
    ],
    visualVariables: [
      {
        type: "size", field: "votantes", legendOptions: { title: "Votantes (tamaño ∝ votantes)" },
        stops: [
          { value: 2000, size: 2.5 }, { value: 50000, size: 4.9 }, { value: 200000, size: 8 },
          { value: 800000, size: 14 }, { value: 2200000, size: 22 },
        ],
      } as any,
    ],
  });
}

// Cámara por acto: la mayoría nacional; el acto 2 (burbujas) entra al triángulo
// Bogotá–Medellín–Cali; el acto 4 (focos) mira al Pacífico/suroccidente.
const VISTAS: Record<string, { center: [number, number]; zoom: number }> = {
  bivariado:    { center: HOME.center, zoom: 5 },
  burbujas:     { center: [-74.6, 5.4], zoom: 6 },
  abstencion:   { center: HOME.center, zoom: 5 },
  gi:           { center: [-76.4, 3.9], zoom: 6 },
  lean:         { center: HOME.center, zoom: 5 },
  polarizacion: { center: HOME.center, zoom: 5 },
};

function whenView(): Promise<any> {
  return new Promise((res) => {
    if (mapEl.view) return res(mapEl.view);
    mapEl.addEventListener(
      "arcgisViewReadyChange",
      (e: Event) => { const v = (e as CustomEvent).detail?.view; if (v) res(v); },
      { once: true },
    );
  });
}

async function init() {
  const view = await whenView();

  // GeoParquet → municipios, una sola vez, render con FeatureLayer cliente (igual que el visor).
  const pq = await nuevaParquetLayer({});
  const q = pq.createQuery();
  q.where = "nivel = 'municipio'";
  q.outFields = ["*"];
  q.returnGeometry = true;
  const { features } = await pq.queryFeatures(q);

  const capa = new FeatureLayer({
    source: features,
    fields: pq.fields,
    objectIdField: pq.objectIdField,
    geometryType: "polygon",
    spatialReference: new SpatialReference({ wkid: 4326 }),
    renderer: rendererBivariado(),
    title: "Análisis electoral 2026",
  } as any);

  const burbujas = new GeoJSONLayer({
    url: DATA.cartograma,
    title: "Municipios por votantes",
    renderer: rendererBurbujas(),
    visible: false,
  });
  burbujas.effect = "bloom(0.85, 0.3px, 0.15)";

  view.map.addMany([capa, burbujas]);
  await capa.load();
  document.getElementById("loading")?.classList.add("oculto");

  const beats: Record<string, () => void> = {
    bivariado:    () => { capa.renderer = rendererBivariado();        capa.visible = true;  burbujas.visible = false; },
    burbujas:     () => {                                              capa.visible = false; burbujas.visible = true;  },
    abstencion:   () => { capa.renderer = rendererGanadorInclAbst();  capa.visible = true;  burbujas.visible = false; },
    gi:           () => { capa.renderer = rendererGiStar("gi_abst");  capa.visible = true;  burbujas.visible = false; },
    lean:         () => { capa.renderer = rendererLeanLR();           capa.visible = true;  burbujas.visible = false; },
    polarizacion: () => { capa.renderer = rendererPolarizacion();     capa.visible = true;  burbujas.visible = false; },
  };

  let actual = "";
  const aplicar = (beat?: string) => {
    if (!beat || beat === actual || !beats[beat]) return;
    actual = beat;
    beats[beat]();
    const v = VISTAS[beat];
    if (v) view.goTo({ center: v.center, zoom: v.zoom }, { duration: 1200, easing: "ease-in-out" }).catch(() => {});
  };

  // Activa el acto cuyo `.step` cruza la banda central de la pantalla.
  const obs = new IntersectionObserver(
    (entries) => entries.forEach((e) => { if (e.isIntersecting) aplicar((e.target as HTMLElement).dataset.beat); }),
    { rootMargin: "-45% 0px -45% 0px", threshold: 0 },
  );
  document.querySelectorAll<HTMLElement>(".step[data-beat]").forEach((s) => obs.observe(s));
  aplicar("bivariado");

  // "explorar este mapa →": cada acto enlaza al visor con ESE mapa activo (deep-link
  // ?mapa=<id>); el acto de burbujas salta al cartograma. La interacción total vive allí.
  const EXPLORAR: Record<string, string> = {
    bivariado: "/?mapa=bivariado",
    burbujas: "/cartograma.html",
    abstencion: "/?mapa=ganadorAbst",
    gi: "/?mapa=gi",
    lean: "/?mapa=lean",
    polarizacion: "/?mapa=polarizacion",
  };
  document.querySelectorAll<HTMLElement>(".step[data-beat]").forEach((s) => {
    const beat = s.dataset.beat;
    const card = s.querySelector(".card");
    if (!beat || !card || !EXPLORAR[beat]) return;
    const a = document.createElement("a");
    a.className = "explorar";
    a.href = EXPLORAR[beat];
    a.textContent = beat === "burbujas" ? "explorar el cartograma →" : "explorar este mapa →";
    card.appendChild(a);
  });

  // Leyenda colapsable (chip) en móvil: ocupa poco; el texto del acto explica los colores.
  const ley = document.getElementById("leyenda");
  document.getElementById("ley-toggle")?.addEventListener("click", () => ley?.classList.toggle("colapsada"));
  if (window.matchMedia("(max-width: 700px)").matches) ley?.classList.add("colapsada");
}

void init();
