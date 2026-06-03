// Captura las 3 páginas dedicadas (cartograma, smallmultiples, rankings) tras la auditoría.
import puppeteer from "puppeteer-core";
import { mkdirSync } from "node:fs";

const EDGE = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const BASE = process.env.BASE || "http://localhost:5174";
const OUT = "captures/pages";
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: EDGE,
  headless: "new",
  args: ["--enable-unsafe-swiftshader", "--use-gl=angle", "--use-angle=swiftshader",
    "--hide-scrollbars", "--window-size=1440,1100"],
  defaultViewport: { width: 1440, height: 1100 },
});
const page = await browser.newPage();
page.on("console", (m) => { if (m.type() === "error") console.log("  [err]", m.text()); });

// ── Cartograma ──────────────────────────────────────────────────────────────
await page.goto(`${BASE}/cartograma.html`, { waitUntil: "networkidle2", timeout: 90000 });
await page.waitForFunction(() => {
  const l = document.getElementById("loading");
  return l && l.classList.contains("oculto");
}, { timeout: 90000, polling: 400 }).catch(() => console.log("  ⚠ cartograma loading no se ocultó"));
await sleep(2500);
await page.screenshot({ path: `${OUT}/cartograma.png` });
console.log("✓ cartograma");

// Popup en Bogotá para verificar el % formateado
await page.evaluate(async () => {
  const m = document.getElementById("map");
  const v = m.view;
  const lyr = v.map.layers.find((l) => l.title && l.title.includes("Municipios"));
  const q = lyr.createQuery(); q.where = "nombre LIKE 'BOGOTA%'"; q.outFields = ["*"]; q.returnGeometry = true;
  const { features } = await lyr.queryFeatures(q);
  if (features[0]) await v.openPopup({ features: [features[0]], location: features[0].geometry.centroid ?? features[0].geometry });
});
await sleep(1800);
await page.screenshot({ path: `${OUT}/cartograma_popup.png` });
console.log("✓ cartograma_popup");

// ── Small multiples ─────────────────────────────────────────────────────────
await page.goto(`${BASE}/smallmultiples.html`, { waitUntil: "networkidle2", timeout: 90000 });
await sleep(9000);
await page.screenshot({ path: `${OUT}/smallmultiples.png`, fullPage: false });
console.log("✓ smallmultiples");

// ── Rankings ────────────────────────────────────────────────────────────────
await page.goto(`${BASE}/rankings.html`, { waitUntil: "networkidle2", timeout: 90000 });
await sleep(2500);
await page.screenshot({ path: `${OUT}/rankings.png`, fullPage: true });
console.log("✓ rankings");

await browser.close();
console.log("listo →", OUT);
