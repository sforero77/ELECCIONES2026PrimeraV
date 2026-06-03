import { chromium } from "playwright";
const URL = process.argv[2] || "http://localhost:5174/cartograma.html";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 820 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
await page.goto(URL, { waitUntil: "load", timeout: 60000 });
await page.waitForTimeout(9000);
const info = await page.evaluate(async () => {
  const view = document.querySelector("arcgis-map")?.view;
  if (!view) return { ready: false };
  const layer = view.map.layers.getItemAt(0);
  let count = null, ext = null;
  try { count = await layer.queryFeatureCount(); } catch (e) { count = "err:" + e.message; }
  const fe = layer?.fullExtent;
  if (fe) ext = { xmin: +fe.xmin.toFixed(2), ymin: +fe.ymin.toFixed(2), xmax: +fe.xmax.toFixed(2), ymax: +fe.ymax.toFixed(2) };
  return {
    ready: true, type: layer?.type, count,
    center: view.center ? [ +view.center.longitude.toFixed(2), +view.center.latitude.toFixed(2) ] : null,
    zoom: view.zoom, extent: ext,
  };
});
await page.screenshot({ path: process.argv[3] || "val_cartograma.png" });
console.log(JSON.stringify(info, null, 2));
console.log("errores:", errors.length ? errors.slice(0, 5) : "ninguno");
await browser.close();
