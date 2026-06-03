// config primero (assetsPath)
import { BASEMAP, HOME, DATA } from "./config";
import "@arcgis/map-components/dist/components/arcgis-map";
import "@arcgis/map-components/dist/components/arcgis-zoom";
import "@arcgis/map-components/dist/components/arcgis-home";
import "@arcgis/map-components/dist/components/arcgis-legend";
import "@arcgis/map-components/dist/components/arcgis-search";
import GeoJSONLayer from "@arcgis/core/layers/GeoJSONLayer.js";
import UniqueValueRenderer from "@arcgis/core/renderers/UniqueValueRenderer.js";
import SimpleMarkerSymbol from "@arcgis/core/symbols/SimpleMarkerSymbol.js";
import PopupTemplate from "@arcgis/core/PopupTemplate.js";
import LayerSearchSource from "@arcgis/core/widgets/Search/LayerSearchSource.js";
import { POR_CODCAN } from "./data/candidatos";

const mapEl = document.querySelector("arcgis-map") as any;
mapEl.basemap = BASEMAP;
mapEl.center = HOME.center;
mapEl.zoom = HOME.zoom;

function marcador(color: string): SimpleMarkerSymbol {
  return new SimpleMarkerSymbol({
    color, style: "circle", outline: { color: [10, 12, 17, 0.85], width: 0.5 },
  });
}

// Burbujas: color = candidato GANADOR; tamaño ∝ √votantes (área ∝ votantes).
// Bogotá/Medellín/Cali dominan → se ve dónde se decidió la elección.
function rendererBurbujas() {
  return new UniqueValueRenderer({
    valueExpression: "Text($feature.ganador_codcan)",
    legendOptions: { title: "Candidato ganador" },
    uniqueValueInfos: [
      { value: "1", symbol: marcador(POR_CODCAN["1"].color), label: POR_CODCAN["1"].apellido },
      { value: "4", symbol: marcador(POR_CODCAN["4"].color), label: POR_CODCAN["4"].apellido },
    ],
    visualVariables: [
      // Tamaño sobre el CAMPO `votantes` (no √): así la leyenda muestra cifras REALES
      // de votantes. Los `size` en cada stop siguen la curva √ (área ∝ votantes) — se
      // calculan con size(v)=2.5+(√v−√2000)/(√2.2M−√2000)·19.5 — pero las etiquetas que
      // ve el usuario son los votantes reales, no su raíz cuadrada.
      {
        type: "size",
        field: "votantes",
        legendOptions: { title: "Votantes (tamaño ∝ votantes)" },
        stops: [
          { value: 2000,    size: 2.5, label: "< 2.000" },
          { value: 50000,   size: 4.9, label: "50.000" },
          { value: 200000,  size: 8,   label: "200.000" },
          { value: 800000,  size: 14,  label: "800.000" },
          { value: 2200000, size: 22,  label: "> 2 millones" },
        ],
      } as any,
    ],
  });
}

function popup(): PopupTemplate {
  const n = (places = 0) => ({ digitSeparator: true, places });
  return new PopupTemplate({
    title: "{nombre}",
    overwriteActions: true,
    actions: [] as any,
    expressionInfos: [
      {
        name: "gana",
        title: "",
        expression:
          "IIf($feature.abstencion_supera_ganador == 1, " +
          "'Dato: aquí se abstuvieron más personas que las que votaron por el ganador.', '')",
      },
      {
        // % del ganador formateado a 2 decimales con coma (es-CO). La interpolación
        // cruda `{pct_ganador_validos}` mostraba 41.67164895025239%; aquí → "41,67".
        name: "pct",
        title: "",
        expression: "Replace(Text(Round($feature.pct_ganador_validos, 2)), '.', ',')",
      },
    ],
    content: [
      { type: "text", text: "<b>{ganador_nombre}</b> ganó con <b>{expression/pct}%</b> de los válidos. <br>{expression/gana}" },
      {
        type: "fields",
        fieldInfos: [
          { fieldName: "segundo_nombre", label: "2º lugar" },
          { fieldName: "margen_pct_validos", label: "Margen 1º–2º (válidos)", format: n(2) },
          { fieldName: "votantes", label: "Votantes", format: n(0) },
          { fieldName: "censo", label: "Censo electoral", format: n(0) },
          { fieldName: "pct_abstencion", label: "Abstención (padrón)", format: n(2) },
        ],
      },
    ],
  });
}

async function montar(view: any) {
  await view.when?.();
  const map = view.map ?? mapEl.map;
  const layer = new GeoJSONLayer({
    url: DATA.cartograma,
    title: "Municipios por votantes",
    renderer: rendererBurbujas(),
    popupTemplate: popup(),
  });
  layer.effect = "bloom(0.85, 0.3px, 0.15)";   // glow firefly SUTIL (no satura)
  map.add(layer);
  try { await view.whenLayerView(layer); } catch { /* noop */ }
  void configurarBuscador(layer);
  document.getElementById("loading")?.classList.add("oculto");
}

// Móvil: panel como gaveta inferior y leyenda como chip colapsable (toggles ocultos
// en escritorio por CSS). Mismo patrón que el visor.
function configurarMovil() {
  const panel = document.getElementById("panel");
  document.getElementById("sheet-handle")?.addEventListener("click", () => panel?.classList.toggle("abierto"));
  const ley = document.getElementById("leyenda");
  document.getElementById("ley-toggle")?.addEventListener("click", () => ley?.classList.toggle("colapsada"));
  if (window.matchMedia("(max-width: 700px)").matches) ley?.classList.add("colapsada");
}
configurarMovil();

// Buscador keyless sobre la propia capa (sin geocoder mundial de Esri): paridad de
// capacidades con el visor principal — "ir a tal municipio" desde el cartograma.
async function configurarBuscador(layer: any) {
  const buscar = document.getElementById("buscar") as any;
  if (!buscar) return;
  if (buscar.componentOnReady) await buscar.componentOnReady();
  const src = new LayerSearchSource({
    layer,
    searchFields: ["nombre"],
    displayField: "nombre",
    suggestionTemplate: "{nombre}",
    exactMatch: false,
    outFields: ["*"],
    name: "Municipios",
    placeholder: "Buscar municipio…",
    zoomScale: 250000,
  });
  buscar.includeDefaultSources = false;
  buscar.allPlaceholder = "Buscar municipio…";
  buscar.sources = [src] as any;
  const vm = buscar.viewModel ?? buscar.searchViewModel;
  if (vm) {
    vm.includeDefaultSources = false;
    vm.sources.removeAll();
    vm.sources.add(src);
  }
}

if (mapEl.view) void montar(mapEl.view);
else mapEl.addEventListener(
  "arcgisViewReadyChange",
  (e: Event) => { const v = (e as CustomEvent).detail?.view; if (v) void montar(v); },
  { once: true },
);
