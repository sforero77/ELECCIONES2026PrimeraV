import { defineConfig } from "vite";
import { resolve } from "node:path";

// SPA de análisis electoral con ArcGIS Maps SDK 5.0.
// Los datos (mapa_analisis.parquet / .geojson, tidy_largo.parquet) se sirven
// estáticos desde public/data/ (copiados de ../salida/analisis).
export default defineConfig({
  server: {
    port: 5173,
    open: true,
    // ParquetLayer (beta) lee el .parquet por range-requests desde un worker WASM
    // servido en js.arcgis.com (cross-origin). Sin CORS, el fetch del rango se aborta.
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
      "Access-Control-Allow-Headers": "Range, Content-Type",
      "Access-Control-Expose-Headers": "Content-Range, Accept-Ranges, Content-Length",
    },
  },
  preview: { headers: { "Access-Control-Allow-Origin": "*" } },
  build: {
    target: "es2020",
    chunkSizeWarningLimit: 4000,
    rollupOptions: {
      input: {
        main: resolve(__dirname, "index.html"),
        historia: resolve(__dirname, "historia.html"),
        smallmultiples: resolve(__dirname, "smallmultiples.html"),
        cartograma: resolve(__dirname, "cartograma.html"),
        rankings: resolve(__dirname, "rankings.html"),
      },
    },
  },
});
