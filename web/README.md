# Web — Análisis electoral 2026 (ArcGIS Maps SDK 5.0)

SPA en Vanilla TS + Vite + `@arcgis/core` + `@arcgis/map-components` que visualiza la capa
analítica producida por `../analisis/fase0_modelo_analitico.py`.

## Setup

```bash
npm install
npm run setup        # copia assets del SDK (public/assets) + datos (public/data)
npm run dev
```

- `npm run setup:assets` — copia `node_modules/@arcgis/core/assets` → `public/assets` (~43 MB,
  gitignored). Sirve los workers/WASM same-origin (`esriConfig.assetsPath = "/assets"`).
- `npm run setup:data` — copia `../salida/analisis/{mapa_analisis.parquet,.geojson,tidy_largo.parquet}`
  → `public/data`. Re-ejecutar tras regenerar la Fase 0.

## Basemap / API key

Sin `.env`, usa **OpenStreetMap** (keyless). Con una API key gratis de ArcGIS en `.env`
(`VITE_ARCGIS_API_KEY=...`, ver `.env.example`), usa el gris claro de Esri (mejor para coropletas).

## Datos: GeoJSON vs ParquetLayer

La app carga la capa por **GeoJSONLayer** (`config.ts → USAR_PARQUET = false`).

`ParquetLayer` (beta en SDK 5.0) está implementado y cablo­neado (`src/layers/analisis.ts`), pero
HOY su worker WASM aborta el fetch por rangos del `.parquet` (pide `end == filesize`, off-by-one),
aun con assets same-origin + CORS + respuestas 206 correctas (verificado por curl). Cuando el beta
lo arregle, basta poner `USAR_PARQUET = true` para cargar el GeoParquet directo.

## Validación

`node scripts/validar_carga.mjs [url]` — carga headless (Playwright), reporta fuente, conteo de
features, campos y toma `val_scaffold.png`. Requiere `npm i -D playwright && npx playwright install chromium`.

## Estructura

```
src/
  config.ts            # apiKey/basemap/assetsPath + flag USAR_PARQUET + rutas de datos
  data/candidatos.ts   # 13 candidatos (codcan, apellido, color color-blind safe)
  layers/analisis.ts   # ParquetLayer (beta) con fallback GeoJSONLayer
  util/simbologia.ts   # helpers de renderer (ClassBreaks, paletas)
  renderers/           # un módulo por mapa (A: abstencion.ts, …)
  main.ts              # bootstrap del mapa + capa + leyenda
```
