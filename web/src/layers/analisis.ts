import ParquetLayer from "@arcgis/core/layers/ParquetLayer.js";
import FeatureLayer from "@arcgis/core/layers/FeatureLayer.js";
import SpatialReference from "@arcgis/core/geometry/SpatialReference.js";
import { DATA } from "../config";

// Capa analítica 100% GeoParquet vía `ParquetLayer` (SDK 5.0), servida desde object
// storage (Cloudflare R2). SIN fallback a GeoJSON: el visor consume solo el GeoParquet.
// (ParquetLayer es beta; necesita un host con range handling robusto — no el dev server.)
export interface CapaAnalisis {
  layer: any;
  fuente: "parquet";
}

// Fábrica reutilizable (visor principal y small multiples).
export async function nuevaParquetLayer(opts: {
  renderer?: any;
  popupTemplate?: any;
  definitionExpression?: string;
  title?: string;
}): Promise<any> {
  const layer = new ParquetLayer({
    urls: [DATA.parquet],
    // OJO: `objectIdField` es read-only en ParquetLayer (lo auto-genera); no lo seteamos.
    geometryType: "polygon",
    spatialReference: new SpatialReference({ wkid: 4326 }),
    renderer: opts.renderer,
    popupTemplate: opts.popupTemplate,
    definitionExpression: opts.definitionExpression,
    title: opts.title ?? "Análisis electoral 2026",
  } as any);
  await layer.load();
  return layer;
}

// El GeoParquet se LEE con ParquetLayer (demuestra compatibilidad), pero se RENDERIZA
// con un FeatureLayer cliente: ParquetLayer (beta) no rinde bien todos los renderers
// (DotDensityRenderer no dibuja en polígonos grandes). FeatureLayer soporta todo.
export async function crearCapaAnalisis(renderer: any, popupTemplate?: any): Promise<CapaAnalisis> {
  const pq = await nuevaParquetLayer({});
  const q = pq.createQuery();
  q.where = "1=1";
  q.outFields = ["*"];
  q.returnGeometry = true;
  const { features } = await pq.queryFeatures(q);
  const layer = new FeatureLayer({
    source: features,
    fields: pq.fields,
    objectIdField: pq.objectIdField,
    geometryType: "polygon",
    spatialReference: new SpatialReference({ wkid: 4326 }),
    renderer,
    popupTemplate,
    title: "Análisis electoral 2026",
  } as any);
  await layer.load();
  console.info("[analisis] GeoParquet leído con ParquetLayer · render con FeatureLayer cliente");
  return { layer, fuente: "parquet" };
}
