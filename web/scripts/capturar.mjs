// Captura screenshots reales del visor esperando a que la vista termine de
// renderizar (puppeteer-core sobre el Edge del sistema, WebGL por swiftshader).
import puppeteer from "puppeteer-core";
import { mkdirSync } from "node:fs";

const EDGE = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const URL = process.env.URL || "http://localhost:5173/";
const OUT = "captures";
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
  await sleep(1500); // colita para tiles del basemap
}

async function clicMapa(page, texto) {
  await page.evaluate((t) => {
    const b = [...document.querySelectorAll("#mapas button")].find((x) => x.textContent.trim() === t);
    if (b) b.click();
  }, texto);
  await sleep(400);
  await esperarRender(page);
}

async function irA(page, center, zoom) {
  await page.evaluate(async (c, z) => {
    const m = document.querySelector("arcgis-map");
    await m.view.goTo({ center: c, zoom: z }, { animate: false });
  }, center, zoom);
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
  ["Abstención", "01_abstencion"],
  ["Abstención > ganador", "02_rodolfo"],
  ["Competitividad", "03_margen"],
  ["Bivariado", "04_bivariado"],
  ["Dot-density", "05_dotdensity"],
  ["Clusters LISA", "06_lisa"],
];
for (const [txt, file] of mapas) {
  await clicMapa(page, txt);
  await page.screenshot({ path: `${OUT}/${file}.png` });
  console.log("✓", file);
}

// Zoom a un borde para verificar que NO hay huecos/slivers
await clicMapa(page, "Abstención > ganador");
await irA(page, [-75.3, 5.5], 9);
await page.screenshot({ path: `${OUT}/07_zoom_bordes.png` });
console.log("✓ 07_zoom_bordes");

// Nivel Departamentos
await page.evaluate(() => {
  const b = [...document.querySelectorAll("#niveles button")].find((x) => x.textContent.trim() === "Departamentos");
  if (b) b.click();
});
await clicMapa(page, "Abstención");
await page.evaluate(async () => {
  await document.querySelector("arcgis-map").view.goTo({ center: [-73.5, 4.6], zoom: 5 }, { animate: false });
});
await esperarRender(page);
await page.screenshot({ path: `${OUT}/08_departamentos.png` });
console.log("✓ 08_departamentos");

await browser.close();
console.log("listo →", OUT);
