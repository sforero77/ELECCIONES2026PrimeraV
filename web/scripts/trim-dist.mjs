// Post-build: quita de dist/ los archivos que NO se usan en producción, para no
// desplegar peso muerto. La app en producción los obtiene de otra parte o no los usa:
//  - data/mapa_analisis.parquet → la capa de análisis se lee desde Cloudflare R2
//    (DATA.parquet); esta copia local es solo la FUENTE canónica que se sube a R2.
//  - data/tidy_largo.parquet    → definido en config (DATA.tidy) pero sin consumidores.
// Lo que SÍ se sirve same-origin y se conserva: data/cartograma.geojson y data/rankings.json.
import { rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const sobrantes = ["mapa_analisis.parquet", "tidy_largo.parquet"];
for (const f of sobrantes) {
  const p = fileURLToPath(new URL(`../dist/data/${f}`, import.meta.url));
  await rm(p, { force: true });
  console.log("✓ excluido del deploy:", `data/${f}`);
}
