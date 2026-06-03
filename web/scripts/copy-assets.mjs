// Copia los assets del SDK (workers + WASM) a public/assets para servirlos
// same-origin (esriConfig.assetsPath = "/assets"). ~43 MB, gitignored.
import { cp } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const src = fileURLToPath(new URL("../node_modules/@arcgis/core/assets", import.meta.url));
const dst = fileURLToPath(new URL("../public/assets", import.meta.url));
await cp(src, dst, { recursive: true });
console.log("✓ assets del SDK copiados a public/assets");
