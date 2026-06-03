// Copia los productos de Fase 0 (../../salida/analisis) a public/data
// para servirlos estáticos a la app.
import { cp, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const srcDir = new URL("../../salida/analisis/", import.meta.url);
const dstDir = new URL("../public/data/", import.meta.url);
await mkdir(fileURLToPath(dstDir), { recursive: true });

// La web consume el GeoParquet (servido desde R2); el geojson de mapa_analisis se eliminó.
// El .parquet local se copia como fuente canónica (se sube a R2 desde public/data).
for (const f of ["mapa_analisis.parquet", "tidy_largo.parquet", "cartograma.geojson", "rankings.json"]) {
  await cp(fileURLToPath(new URL(f, srcDir)), fileURLToPath(new URL(f, dstDir)));
  console.log("✓", f);
}
console.log("datos copiados a public/data");
