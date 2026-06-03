import esriConfig from "@arcgis/core/config.js";

// Servir los assets del SDK (workers + WASM) SAME-ORIGIN desde /assets.
// Necesario para ParquetLayer (beta): su worker WASM, si se carga cross-origin
// desde js.arcgis.com, aborta el fetch por rangos del .parquet local.
// (copiar con: robocopy node_modules/@arcgis/core/assets public/assets /E)
esriConfig.assetsPath = "/assets";

// API key OPCIONAL. El basemap oscuro de Esri se sirve KEYLESS usando el ID legacy
// "dark-gray-vector" (tiles de ArcGIS Online, sin token — verificado, sin 401). Con
// API key se usa el estilo nuevo "arcgis/dark-gray" (etiquetas algo más finas).
const KEY = import.meta.env.VITE_ARCGIS_API_KEY as string | undefined;
export const HAS_KEY = !!KEY && KEY.trim().length > 0;
if (HAS_KEY) esriConfig.apiKey = KEY!.trim();

export const BASEMAP: any = HAS_KEY ? "arcgis/dark-gray" : "dark-gray-vector";

// ✅ ParquetLayer (beta) FUNCIONA — con el .parquet servido desde OBJECT STORAGE.
// Diagnóstico (2026-06, 5.0.19): el lector WASM pide un byte-range con `end == filesize`
// (off-by-one). El dev server de Vite clampea la respuesta y el lector la rechaza
// ("Failed to fetch range"). Servido desde Cloudflare R2 (igual que el sample de Esri),
// el host lo tolera y ParquetLayer carga nuestro GeoParquet sin tocar el dato (probado:
// CARGÓ, geometryType=polygon). Por eso el `.parquet` se sirve desde R2 (no desde Vite),
// con fallback a GeoJSON local si el host no responde. Nuestro dato es 100% compatible.
export const USAR_PARQUET = true;

// Rutas de datos (servidos estáticos desde public/data/)
export const DATA = {
  // GeoParquet servido desde object storage (Cloudflare R2) — ParquetLayer necesita un
  // host con range handling robusto; el dev server de Vite no sirve (ver USAR_PARQUET).
  parquet: "https://pub-8ae944c7d4b944a0a5c3e5ef2ecae877.r2.dev/mapa_analisis.parquet",
  tidy: "/data/tidy_largo.parquet",
  cartograma: "/data/cartograma.geojson",   // burbujas (puntos): dataset propio, pequeño
} as const;

// Centro aproximado de Colombia y zoom inicial
export const HOME = { center: [-73.5, 4.6] as [number, number], zoom: 5 };
