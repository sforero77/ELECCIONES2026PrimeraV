// IMPORTANTE: config primero — fija esriConfig.assetsPath ANTES de que el SDK
// (map-components) inicialice y lea la ruta de assets/workers.
import { BASEMAP, HOME } from "./config";

import "@arcgis/map-components/dist/components/arcgis-map";
import "@arcgis/map-components/dist/components/arcgis-zoom";
import "@arcgis/map-components/dist/components/arcgis-legend";
import "@arcgis/map-components/dist/components/arcgis-home";
import "@arcgis/map-components/dist/components/arcgis-fullscreen";
import "@arcgis/map-components/dist/components/arcgis-search";
import "@arcgis/map-components/dist/components/arcgis-expand";
import "@arcgis/map-components/dist/components/arcgis-layer-list";
import "@arcgis/map-components/dist/components/arcgis-scale-bar";
import LayerSearchSource from "@arcgis/core/widgets/Search/LayerSearchSource.js";

import { crearCapaAnalisis } from "./layers/analisis";
import { popupAnalisis } from "./ui/popup";
import { MAPAS } from "./mapas";
import { VIS } from "./state";

const mapEl = document.querySelector("arcgis-map") as any;
mapEl.basemap = BASEMAP;
mapEl.center = HOME.center;
mapEl.zoom = HOME.zoom;


// Estado compartido del visor: mapa temático y nivel geográfico activos.
let mapaActual = 0;
let nivelActual: "municipio" | "departamento" = "municipio";

// Consulta los codcanes que ganan algún territorio para filtrar la leyenda del
// bivariado (evita 39 entradas con candidatos que nunca pintan).
async function cargarGanadores(layer: any) {
  try {
    const q = layer.createQuery();
    q.where = "ganador_codcan IS NOT NULL";
    q.outFields = ["ganador_codcan"];
    q.returnDistinctValues = true;
    q.returnGeometry = false;
    const res = await layer.queryFeatures(q);
    VIS.ganadores = res.features
      .map((f: any) => String(f.attributes.ganador_codcan))
      .filter((v: string) => v && v !== "null");
  } catch {
    VIS.ganadores = [];
  }
}

// Buscador keyless: busca por nombre de territorio sobre la propia capa
// (sin geocoder mundial de Esri → no requiere API key ni manda a Medellín/Filipinas).
// Setear `sources` en el host NO basta: el componente conserva el geocoder por
// defecto en su searchViewModel. Hay que vaciar y poblar el viewModel.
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
    name: "Territorios",
    placeholder: "Buscar municipio o departamento…",
    zoomScale: 250000,
  });
  buscar.includeDefaultSources = false;
  buscar.allPlaceholder = "Buscar municipio o departamento…";
  buscar.sources = [src] as any;
  // El componente expone el viewModel como `viewModel` (a veces `searchViewModel`);
  // setear sólo el host no purga el geocoder mundial: hay que vaciar su Collection.
  const vm = buscar.viewModel ?? buscar.searchViewModel;
  if (vm) {
    vm.includeDefaultSources = false;
    vm.sources.removeAll();
    vm.sources.add(src);
  }
}

// Actualiza el panel de lectura (#info, sup. derecha): pregunta, título, cómo se lee y
// el INSIGHT — el hallazgo concreto que muestran los datos de ese mapa.
function describir(m: (typeof MAPAS)[number]) {
  const set = (sel: string, txt: string) => {
    const e = document.querySelector(sel);
    if (e) (e as HTMLElement).textContent = txt;
  };
  set(".info-cat", m.categoria);
  set(".info-tit", m.titulo);
  set(".info-leer", m.comoLeer);
  set(".info-insight", m.insight);
}

function construirSelector(layer: any, niveles: { sync: () => void }) {
  const cont = document.getElementById("mapas")!;
  const todos: HTMLButtonElement[] = [];
  // categorías (preguntas) en orden de aparición
  const cats: string[] = [];
  MAPAS.forEach((m) => { if (!cats.includes(m.categoria)) cats.push(m.categoria); });

  cats.forEach((cat) => {
    const label = document.createElement("p");
    label.className = "cat-label";
    label.textContent = cat;
    const grupo = document.createElement("div");
    grupo.className = "mapa-grupo";
    MAPAS.forEach((m, i) => {
      if (m.categoria !== cat) return;
      const b = document.createElement("button");
      b.textContent = m.titulo;
      b.className = "mapa-btn" + (i === 0 ? " activo" : "");
      b.dataset.mapId = m.id;   // para deep-link ?mapa=<id> desde la historia
      b.addEventListener("click", () => {
        todos.forEach((x) => x.classList.remove("activo"));
        b.classList.add("activo");
        mapaActual = i;
        // Mapas muni-only (LISA/Gi*/OLS): si veníamos de departamentos, volver a municipios.
        if (m.soloMunicipio && nivelActual === "departamento") {
          nivelActual = "municipio";
          layer.definitionExpression = "nivel = 'municipio'";
        }
        layer.renderer = m.renderer();
        layer.effect = m.efecto ?? "";   // glow sutil solo en mapas de intensidad/focos
        describir(m);
        niveles.sync();
        const lbl = document.getElementById("sheet-label");
        if (lbl) lbl.textContent = m.titulo;   // móvil: refleja el mapa activo en la gaveta
      });
      grupo.appendChild(b);
      todos.push(b);
    });
    cont.append(label, grupo);
  });
  describir(MAPAS[0]);
  return todos;
}

// Deep-link: ?mapa=<id> activa ese mapa al cargar (los enlaces "explorar este mapa →"
// de la historia). Si no hay match, deja el primero (bivariado).
function activarDesdeURL(botones: HTMLButtonElement[]) {
  const id = new URLSearchParams(location.search).get("mapa");
  if (!id) return;
  const b = botones.find((x) => x.dataset.mapId === id);
  if (b) b.click();
}

// Móvil: panel como gaveta inferior (peek + tap para abrir) y leyenda como chip
// colapsable. Sin tocar el escritorio (los toggles van display:none por CSS).
function configurarMovil() {
  const esMovil = () => window.matchMedia("(max-width: 700px)").matches;
  const panel = document.getElementById("panel");
  const handle = document.getElementById("sheet-handle");
  handle?.addEventListener("click", () => panel?.classList.toggle("abierto"));
  // cerrar la gaveta al elegir un mapa (para ver el resultado en el mapa)
  document.getElementById("mapas")?.addEventListener("click", (e) => {
    if (esMovil() && (e.target as HTMLElement).closest(".mapa-btn")) panel?.classList.remove("abierto");
  });
  const ley = document.getElementById("leyenda");
  const leyToggle = document.getElementById("ley-toggle");
  leyToggle?.addEventListener("click", () => ley?.classList.toggle("colapsada"));
  if (esMovil()) ley?.classList.add("colapsada");   // leyenda colapsada por defecto en móvil
}

function construirNiveles(layer: any) {
  const cont = document.getElementById("niveles")!;
  const defs = [
    { id: "municipio" as const, txt: "Municipios" },
    { id: "departamento" as const, txt: "Departamentos" },
  ];
  const btns = defs.map((n, i) => {
    const b = document.createElement("button");
    b.textContent = n.txt;
    b.className = "mapa-btn" + (i === 0 ? " activo" : "");
    b.addEventListener("click", () => {
      if (b.disabled) return;
      nivelActual = n.id;
      cont.querySelectorAll("button").forEach((x) => x.classList.remove("activo"));
      b.classList.add("activo");
      layer.definitionExpression = `nivel = '${n.id}'`;
    });
    cont.appendChild(b);
    return b;
  });
  // Refleja el estado: deshabilita "Departamentos" en mapas municipales y marca el activo.
  const sync = () => {
    const soloMuni = !!MAPAS[mapaActual].soloMunicipio;
    const depBtn = btns[1];
    depBtn.disabled = soloMuni;
    depBtn.style.opacity = soloMuni ? "0.4" : "1";
    depBtn.style.cursor = soloMuni ? "not-allowed" : "pointer";
    depBtn.title = soloMuni ? "Este análisis solo aplica a nivel municipal" : "";
    btns.forEach((x) => x.classList.remove("activo"));
    btns[nivelActual === "municipio" ? 0 : 1].classList.add("activo");
  };
  return { sync };
}

// Resalta el territorio bajo el cursor (hitTest + layerView.highlight). Throttle a
// ~55ms para no saturar con 1121 features. Da sensación de mapa "vivo".
function habilitarHover(view: any, layer: any, lv: any) {
  let hl: any = null;
  let ultimo = 0;
  view.on("pointer-move", (ev: any) => {
    const ahora = performance.now();
    if (ahora - ultimo < 55) return;
    ultimo = ahora;
    view.hitTest(ev, { include: [layer] })
      .then((r: any) => {
        hl?.remove();
        hl = null;
        const g = r.results?.[0]?.graphic;
        if (g) hl = lv.highlight(g);
      })
      .catch(() => {});
  });
}

async function montarCapa(view: any) {
  try {
    const { layer, fuente } = await crearCapaAnalisis(MAPAS[0].renderer(), popupAnalisis());
    // Deptos y municipios se solapan: mostramos un nivel a la vez (default municipio).
    layer.definitionExpression = "nivel = 'municipio'";
    // Profundidad cinematográfica: la coropleta "flota" sobre el basemap oscuro.
    layer.effect = "drop-shadow(0px, 3px, 7px, rgba(0,0,0,0.7))";
    view.map.add(layer);
    await cargarGanadores(layer);
    configurarBuscador(layer);

    const niveles = construirNiveles(layer);
    const botones = construirSelector(layer, niveles);
    niveles.sync();
    configurarMovil();
    activarDesdeURL(botones);

    const badge = document.getElementById("fuente");
    if (badge) badge.textContent = `capa: ${fuente} · basemap: Esri gris oscuro`;

    // Ocultar overlay de carga cuando la capa tiene su layerView (primer paint).
    let lv: any = null;
    try { lv = await view.whenLayerView(layer); } catch { /* noop */ }
    document.getElementById("loading")?.classList.add("oculto");
    if (lv) habilitarHover(view, layer, lv);
  } catch (e) {
    console.error("[main] no se pudo montar la capa:", e);
    document.getElementById("loading")?.classList.add("oculto");
    const badge = document.getElementById("fuente");
    if (badge) badge.textContent = "error cargando la capa (ver consola)";
  }
}

if (mapEl.view) {
  void montarCapa(mapEl.view);
} else {
  mapEl.addEventListener(
    "arcgisViewReadyChange",
    (ev: Event) => {
      const view = (ev as CustomEvent).detail?.view;
      if (view) void montarCapa(view);
    },
    { once: true },
  );
}
