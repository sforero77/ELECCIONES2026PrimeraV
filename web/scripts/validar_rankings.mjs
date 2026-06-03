import { chromium } from "playwright";
const URL = process.argv[2] || "http://localhost:5174/rankings.html";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
await page.goto(URL, { waitUntil: "load", timeout: 60000 });
await page.waitForSelector(".card table", { timeout: 15000 });
const info = await page.evaluate(() => ({
  cards: document.querySelectorAll(".card").length,
  filas: [...document.querySelectorAll(".card")].map((c) => c.querySelectorAll("tbody tr").length),
  titulos: [...document.querySelectorAll(".card h2")].map((h) => h.textContent),
}));
await page.screenshot({ path: process.argv[3] || "val_rankings.png", fullPage: true });
console.log(JSON.stringify(info, null, 2));
console.log("errores:", errors.length ? errors.slice(0, 5) : "ninguno");
await browser.close();
