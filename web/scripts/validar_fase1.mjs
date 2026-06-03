import { chromium } from "playwright";

const URL = process.argv[2] || "http://localhost:5174/";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 820 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });

await page.goto(URL, { waitUntil: "load", timeout: 60000 });
await page.waitForSelector("#mapas .mapa-btn", { timeout: 30000 });
await page.waitForTimeout(6000); // capa lista

const botones = await page.$$("#mapas .mapa-btn");
console.log("botones:", botones.length);

for (let i = 0; i < botones.length; i++) {
  await botones[i].click();
  await page.waitForTimeout(2500);
  const info = await page.evaluate(() => {
    const view = document.querySelector("arcgis-map").view;
    const layer = view.map.layers.getItemAt(0);
    const r = layer.renderer;
    return {
      sub: document.getElementById("subtitulo").textContent,
      rendererType: r?.type,
      field: r?.field,
      nClases: r?.classBreakInfos?.length ?? r?.uniqueValueInfos?.length ?? null,
    };
  });
  await page.screenshot({ path: `val_mapa_${i}.png` });
  console.log(`#${i}`, JSON.stringify(info));
}

console.log("errores:", errors.length ? errors.slice(0, 5) : "ninguno");
await browser.close();
