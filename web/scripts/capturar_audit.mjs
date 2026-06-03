// Captura los mapas afectados por la auditoría cromática para validación visual.
import puppeteer from "puppeteer-core";
import { mkdirSync } from "node:fs";

const EDGE = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const URL = process.env.URL || "http://localhost:5174/";
const OUT = "captures/audit";
mkdirSync(OUT, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function esperarRender(page) {
  await page.waitForFunction(() => {
    const m = document.querySelector("arcgis-map");
    if (!m || !m.view || !m.view.ready) return false;
    const lyr = m.view.map.layers.find((l) => l.title && l.title.includes("Análisis"));
    if (!lyr) return false;
    const lv = m.view.allLayerViews.items.find((v) => v.layer === lyr);
    return lv && lv.updating === false && m.view.updating === false;
  }, { timeout: 90000, polling: 400 });
  await sleep(1500);
}

async function clicMapa(page, texto) {
  const ok = await page.evaluate((t) => {
    const b = [...document.querySelectorAll("#mapas button")].find((x) => x.textContent.trim() === t);
    if (b) { b.click(); return true; }
    return false;
  }, texto);
  if (!ok) console.log("  ⚠ botón no encontrado:", texto);
  await sleep(400);
  await esperarRender(page);
}

const browser = await puppeteer.launch({
  executablePath: EDGE,
  headless: "new",
  args: [
    "--enable-unsafe-swiftshader", "--use-gl=angle", "--use-angle=swiftshader",
    "--hide-scrollbars", "--window-size=1440,960",
  ],
  defaultViewport: { width: 1440, height: 960 },
});
const page = await browser.newPage();
page.on("console", (m) => { if (m.type() === "error") console.log("  [browser error]", m.text()); });
await page.goto(URL, { waitUntil: "networkidle2", timeout: 90000 });
await esperarRender(page);

const mapas = [
  ["Ganador × respaldo", "a01_bivariado"],     // alpha fix
  ["Competitividad", "a02_competitividad"],     // secuencial azul
  ["Fragmentación", "a03_fragmentacion"],       // verdes
  ["Polarización", "a04_polarizacion"],         // morados (referencia)
  ["Calidad del voto", "a05_calidad"],          // magenta (distinto de morado)
  ["Dot-density", "a06_dotdensity"],            // copy 2.500
  ["Residuos OLS", "a07_residuos"],             // rojos ORRd
];
for (const [txt, file] of mapas) {
  await clicMapa(page, txt);
  await page.screenshot({ path: `${OUT}/${file}.png` });
  console.log("✓", file);
}

await browser.close();
console.log("listo →", OUT);
