import { chromium } from "playwright";

const URL = process.argv[2] || "http://localhost:5174/smallmultiples.html";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });

await page.goto(URL, { waitUntil: "load", timeout: 60000 });
await page.waitForSelector(".mini", { timeout: 30000 });
await page.waitForTimeout(15000); // 13 vistas tardan

const info = await page.evaluate(() => {
  const cells = document.querySelectorAll(".cell").length;
  const minis = document.querySelectorAll(".mini").length;
  // ¿cuántos canvas WebGL se montaron?
  const canvas = document.querySelectorAll(".mini canvas").length;
  const caps = [...document.querySelectorAll(".cap")].map((c) => c.textContent);
  return { cells, minis, canvas, caps };
});
await page.screenshot({ path: "val_smallmultiples.png", fullPage: true });
console.log(JSON.stringify(info, null, 2));
console.log("errores:", errors.length ? errors.slice(0, 6) : "ninguno");
await browser.close();
