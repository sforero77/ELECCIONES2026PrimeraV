import { chromium } from "playwright";

const URL = process.argv[2] || "http://localhost:5174/";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });

const logs = [];
page.on("console", (m) => logs.push(`[${m.type()}] ${m.text()}`));
page.on("pageerror", (e) => logs.push(`[pageerror] ${e.message}`));
page.on("requestfailed", (r) => logs.push(`[reqfailed] ${r.url()} ${r.failure()?.errorText}`));

await page.goto(URL, { waitUntil: "load", timeout: 60000 });

// Esperar a que la capa cargue (marcador de consola o timeout)
await page.waitForTimeout(12000);

const info = await page.evaluate(async () => {
  const el = document.querySelector("arcgis-map");
  const view = el && el.view;
  if (!view) return { ready: false };
  await view.when?.();
  const layer = view.map.layers.getItemAt(0);
  let count = null, geomType = null, fields = null, nFields = 0;
  if (layer) {
    geomType = layer.geometryType;
    const fs = (layer.fields || []).map((f) => f.name);
    nFields = fs.length;
    fields = fs;
    try { count = await layer.queryFeatureCount(); } catch (e) { count = "err:" + e.message; }
  }
  // chequear que los campos clave para los mapas sobreviven
  const claves = ["pct_abstencion","ganador_codcan","margen_pct_padron","descontento_activo",
                  "nec","biv_class","abstencion_supera_ganador","pct_c1_validos","pct_c4_validos"];
  const presentes = layer ? layer.fields.map((f) => f.name) : [];
  const faltan = claves.filter((c) => !presentes.includes(c));
  return {
    ready: true,
    numLayers: view.map.layers.length,
    layerType: layer && layer.type,
    geomType, count, nFields,
    claves_faltantes: faltan,
    fields,
    badge: document.getElementById("fuente")?.textContent,
  };
});

await page.screenshot({ path: "val_scaffold.png" });
console.log("INFO:", JSON.stringify(info, null, 2));
console.log("--- CONSOLE ---");
console.log(logs.filter((l) => /analisis|error|pageerror|reqfailed|Parquet|GeoJSON/i.test(l)).join("\n"));
await browser.close();
