#!/usr/bin/env python3
"""
FASE 0 — Capa analítica `mapa_analisis`
=======================================
Deriva, desde el modelo estrella de `salida/modelo/`, una capa ANCHA por territorio
(ganador, segundo, márgenes, %-es sobre el denominador correcto, índices de estructura,
banderas y clase bivariada) lista para que el SDK de ArcGIS la pinte, más una tabla
TIDY larga (territorio × candidato) para charts/estadística.

Entrada (salida/modelo/):
    dim_territorio.parquet  (GeoParquet, EPSG:4326)   geometría maestra
    fact_territorio.parquet                            totales por territorio
    fact_resultado.parquet                             largo: 1 fila por (territorio × candidato)
    dim_candidato.parquet                              identidad de candidatos

Salida (salida/analisis/):
    mapa_analisis.parquet   GeoParquet ANCHO (todos los niveles con geometría)   -> ParquetLayer
    mapa_analisis.geojson   mismo contenido, geometría simplificada, 4326         -> fallback GeoJSONLayer
    tidy_largo.parquet      territorio × candidato con shares                     -> charts / estadística

Convenciones:
    - Todos los `pct_*` y `margen_pct_*` están en PORCENTAJE (0..100), igual que la fuente.
    - `competitividad`, `hhi` están en fracción (0..1). `nec` es un conteo (1..n).
    - p_i = votos_i / Σ votos_candidatos  (share entre votos a candidatos).
"""
from __future__ import annotations
import os, sys
from pathlib import Path

# PROJ: mismo blindaje que el ingest (evita choque con PostGIS) ANTES de geopandas
os.environ.pop("PROJ_LIB", None); os.environ.pop("PROJ_DATA", None)
try:
    import pyproj
    _cands = [
        os.path.join(sys.prefix, "Library", "share", "proj"),
        os.path.join(sys.prefix, "share", "proj"),
        os.path.join(os.path.dirname(pyproj.__file__), "proj_dir", "share", "proj"),
    ]
    _pd = next((c for c in _cands if os.path.isfile(os.path.join(c, "proj.db"))), None) \
          or pyproj.datadir.get_data_dir()
    os.environ["PROJ_DATA"] = _pd; os.environ["PROJ_LIB"] = _pd
    pyproj.datadir.set_data_dir(_pd)
except Exception:
    pass

import numpy as np
import pandas as pd
import geopandas as gpd

MODELO = Path("salida/modelo")
OUT    = Path("salida/analisis")
CRS_AREA = 9377     # CTM12 (Colombia) — para análisis de áreas/distancias (Fase 3)
SIMPLIFY_DEG = 0.003    # tolerancia de simplificación en grados (~300 m) para la geometría web
# Geometría oficial DANE (MGN 2024): mucho más suave/detallada que la de la fuente.
# Se enlaza por código DANE completo y reemplaza SOLO la geometría web (el _full conserva
# la geometría fuente, así la contigüidad de Fase 3/4 — ya validada — no cambia).
MGN_SHP = Path("salida/raw/mgn/MGN_ADM_MPIO_GRAFICO.shp")
SIMPLIFY_MGN = 0.0009   # tolerancia para el MGN (~90 m): suave pero ligero para web

# Nombre de departamento por código DANE (dim_territorio no lo trae para deptos).
DEPTO_DANE = {
    "05": "Antioquia", "08": "Atlántico", "11": "Bogotá D.C.", "13": "Bolívar",
    "15": "Boyacá", "17": "Caldas", "18": "Caquetá", "19": "Cauca", "20": "Cesar",
    "23": "Córdoba", "25": "Cundinamarca", "27": "Chocó", "41": "Huila",
    "44": "La Guajira", "47": "Magdalena", "50": "Meta", "52": "Nariño",
    "54": "Norte de Santander", "63": "Quindío", "66": "Risaralda",
    "68": "Santander", "70": "Sucre", "73": "Tolima", "76": "Valle del Cauca",
    "81": "Arauca", "85": "Casanare", "86": "Putumayo",
    "88": "Archipiélago de San Andrés, Providencia y Santa Catalina",
    "91": "Amazonas", "94": "Guainía", "95": "Guaviare", "97": "Vaupés", "99": "Vichada",
}

# Clasificación ideológica por bloque (BLOQUE_V1) — ASIGNACIÓN EDITORIAL del equipo,
# NO provista por la fuente (no expone partido ni ideología). Versión 1 (2026-06).
# Auditable con los shares crudos share_izq/share_centro/share_der que también se exportan.
BLOQUE_VERSION = "BLOQUE_V1 (2026-06, asignación editorial; la fuente no trae ideología)"
BLOQUE_V1 = {
    "1": "izq", "8": "izq", "9": "izq", "13": "izq",          # Cepeda, Barreras, Caicedo, Murillo
    "12": "centro", "2": "centro", "5": "centro",             # Fajardo, C. López, Lizcano
    "4": "der", "6": "der", "11": "der",                      # De la Espriella, M. Uribe, P. Valencia
    "3": "der", "7": "der", "10": "der",                      # Botero, Garvin, Matamoros
}

# Columnas que NO van al parquet/geojson WEB (sí quedan en _full y tidy):
# metadatos de mesas/boletín, el campo nulo, y los % por candidato sobre padrón
# (los mapas usan pct_cX_validos para small multiples y pct_ganador_padron para B).
# Se MANTIENEN en el web (para el popup): mesas_total/mesas_escrutadas/pct_mesas
# (indicador de escrutinio) y los conteos blanco/nulos/no_marcados (ya presentes).
WEB_DROP = (
    ["validos_candidatos", "boletin", "fecha_corte", "pct_nulos", "pct_no_marcados"]
    + [f"pct_c{c}_padron" for c in range(1, 14)]
)

# ------------------------------------------------------------------ carga
def cargar():
    dt = gpd.read_parquet(MODELO / "dim_territorio.parquet")
    ft = pd.read_parquet(MODELO / "fact_territorio.parquet")
    fr = pd.read_parquet(MODELO / "fact_resultado.parquet")
    dc = pd.read_parquet(MODELO / "dim_candidato.parquet")
    for df in (ft, fr):
        df["cod_reg"] = df["cod_reg"].astype(str)
    fr["codcan"] = fr["codcan"].astype(str)
    dc["codcan"] = dc["codcan"].astype(str)
    return dt, ft, fr, dc

# ------------------------------------------------------------------ derivación ancha
def construir_ancho(ft, fr, dc):
    cands = sorted(dc["codcan"].unique(), key=int)             # ['1',...,'13']
    nombre_cand = dict(zip(dc["codcan"], dc["presidente"]))

    votos = fr.pivot(index="cod_reg", columns="codcan", values="votos").fillna(0).astype("int64")
    votos = votos.reindex(columns=cands, fill_value=0)
    votos.columns = [f"votos_c{c}" for c in cands]

    df = ft.set_index("cod_reg").join(votos, how="left")
    vot_cols = [f"votos_c{c}" for c in cands]
    df[vot_cols] = df[vot_cols].fillna(0).astype("int64")

    # Reclasificar consulados: los códigos 88xxx (voto en el exterior) tienen 5
    # caracteres y nivel_de() los marcó como "municipio", pero NO son municipios
    # (su geometría en la fuente son países mal proyectados). Quedan como
    # nivel='consulado': sus datos de voto siguen en tidy_largo, pero se excluyen
    # del choropleth municipal y del export geográfico.
    # Exterior: el nodo región '88' (len 2, AGREGADO de consulados que la fuente
    # trae como si fuera un departamento) y los consulados '88xxx' (len 5). Ambos
    # → nivel='consulado' para excluirlos del export geográfico (su geometría es
    # basura y el nodo '88' aparecía como un 34º "departamento" fantasma).
    idx = df.index.to_series()
    es_consulado = idx.str.startswith("88")
    df.loc[es_consulado.values, "nivel"] = "consulado"

    sum_cand = df[vot_cols].sum(axis=1)
    df["suma_candidatos"] = sum_cand.astype("int64")

    # ranking ganador/segundo (sobre los votos a candidatos)
    arr = df[vot_cols].to_numpy()
    order = np.argsort(-arr, axis=1)                            # índices ordenados desc
    idx1 = order[:, 0]; idx2 = order[:, 1]
    cods = np.array([c for c in cands])
    v1 = np.take_along_axis(arr, idx1[:, None], axis=1).ravel()
    v2 = np.take_along_axis(arr, idx2[:, None], axis=1).ravel()
    df["ganador_codcan"] = cods[idx1]
    df["segundo_codcan"] = cods[idx2]
    df["votos_1"] = v1.astype("int64")
    df["votos_2"] = v2.astype("int64")
    # si no hay votos a candidatos, ganador no aplica
    sin_cand = sum_cand.to_numpy() == 0
    df.loc[sin_cand, ["ganador_codcan", "segundo_codcan"]] = None
    df["ganador_nombre"] = df["ganador_codcan"].map(nombre_cand)
    df["segundo_nombre"] = df["segundo_codcan"].map(nombre_cand)

    censo = df["censo"].replace(0, np.nan)
    validos = df["validos"].replace(0, np.nan)
    votantes = df["votantes"].replace(0, np.nan)
    sc = sum_cand.replace(0, np.nan)

    # márgenes
    df["margen_abs"] = (df["votos_1"] - df["votos_2"]).astype("int64")
    df["margen_pct_validos"] = 100 * df["margen_abs"] / validos
    df["margen_pct_padron"]  = 100 * df["margen_abs"] / censo
    df["competitividad"] = 1 - (df["margen_abs"] / validos)            # 0..1, alto = reñido

    # % por candidato (sobre válidos y sobre padrón) -> para small multiples (F) y bivariado (B)
    for c in cands:
        df[f"pct_c{c}_validos"] = 100 * df[f"votos_c{c}"] / validos
        df[f"pct_c{c}_padron"]  = 100 * df[f"votos_c{c}"] / censo

    # respaldo del ganador
    df["pct_ganador_validos"] = 100 * df["votos_1"] / validos
    df["pct_ganador_padron"]  = 100 * df["votos_1"] / censo

    # abstención como "tercer competidor"
    # 0/1 (no booleano): GeoJSONLayer no infiere el tipo bool y lo descarta.
    df["abstencion_supera_ganador"] = (df["abstencion"] > df["votos_1"]).astype("int8")

    # calidad del voto / descontento activo (sobre quienes votaron)
    df["pct_blanco"]      = 100 * df["blanco"] / votantes
    df["pct_nulos"]       = 100 * df["nulos"] / votantes
    df["pct_no_marcados"] = 100 * df["no_marcados"] / votantes
    df["descontento_activo"] = 100 * (df["blanco"] + df["nulos"] + df["no_marcados"]) / votantes

    # índices de estructura (sobre share entre candidatos)
    p = df[vot_cols].div(sc, axis=0)                              # p_i por fila
    df["hhi"] = (p ** 2).sum(axis=1)                              # Herfindahl 0..1
    df["nec"] = 1 / df["hhi"]                                     # número efectivo de candidatos

    # ---- estructura de la CONTIENDA entre candidatos (denominador = votos a candidatos) ----
    # dominancia de los dos punteros y ventaja head-to-head del líder
    df["top2_share"] = (df["votos_1"] + df["votos_2"]) / sc                       # 0..1
    df["ventaja_top2"] = df["votos_1"] / (df["votos_1"] + df["votos_2"]).replace(0, np.nan)  # 0.5..1
    # entropía de Shannon normalizada por ln(n_cand): 0 = un candidato, 1 = repartido
    P = p.to_numpy()
    with np.errstate(divide="ignore", invalid="ignore"):
        terms = np.where(P > 0, P * np.log(P), 0.0)              # 0·ln0 := 0; NaN→0 (se enmascara abajo)
    df["entropia"] = (-terms.sum(axis=1)) / np.log(len(cands))

    # ---- POLARIZACIÓN sobre el UNIVERSO COMPLETO de votos (denominador = votantes) ----
    # Para NO inflar ningún bloque, los shares se miden sobre TODOS los que votaron,
    # incluyendo blanco y nulo/no-marcado como categorías propias. Las 5 categorías
    # (izq, centro, der, blanco, nulo) suman 1. `polarizacion` = fraccionalización de
    # Rae sobre esas 5 categorías = qué tan dividido está el electorado que sí votó.
    # (bloques ideológicos = BLOQUE_V1, asignación editorial — ver disclaimer.)
    cols_blq = lambda b: [f"votos_c{c}" for c in cands if BLOQUE_V1.get(c) == b]
    vt = df["votantes"].replace(0, np.nan)
    df["share_izq"]    = df[cols_blq("izq")].sum(axis=1) / vt
    df["share_centro"] = df[cols_blq("centro")].sum(axis=1) / vt
    df["share_der"]    = df[cols_blq("der")].sum(axis=1) / vt
    df["share_blanco"] = df["blanco"] / vt
    df["share_nulo"]   = (df["nulos"] + df["no_marcados"]) / vt
    df["polarizacion"] = 1 - (df["share_izq"]**2 + df["share_centro"]**2 + df["share_der"]**2
                              + df["share_blanco"]**2 + df["share_nulo"]**2)        # Rae 5 categorías
    df["lean_lr"]      = df["share_der"] - df["share_izq"]                          # -1..1 (sobre votantes)

    # NaN donde no aplica: contienda sin votos a candidatos / universo sin votantes
    sin_cand = (sum_cand.to_numpy() == 0)
    sin_vot  = (df["votantes"].to_numpy() == 0)
    for col in ["top2_share", "ventaja_top2", "entropia"]:
        df.loc[sin_cand, col] = np.nan
    for col in ["share_izq", "share_centro", "share_der", "share_blanco", "share_nulo",
                "polarizacion", "lean_lr"]:
        df.loc[sin_vot, col] = np.nan

    # clase bivariada precomputada: ganador × bin(respaldo sobre padrón)
    def bin_respaldo(x):
        if pd.isna(x): return "na"
        if x < 20:  return "bajo"
        if x < 30:  return "medio"
        return "alto"
    df["biv_bin"] = df["pct_ganador_padron"].map(bin_respaldo)
    df["biv_class"] = df["ganador_codcan"].fillna("NA") + "|" + df["biv_bin"]

    return df.reset_index(), cands

# ------------------------------------------------------------------ tidy largo
def construir_tidy(df_ancho, fr, dc, cands):
    nombre_cand = dict(zip(dc["codcan"], dc["presidente"]))
    base = df_ancho[["cod_reg", "nivel", "censo", "validos", "votantes", "ganador_codcan"]].copy()
    t = fr.merge(base, on="cod_reg", how="left")
    t["presidente"] = t["codcan"].map(nombre_cand)
    t["pct_padron"] = 100 * t["votos"] / t["censo"].replace(0, np.nan)
    # pct_sobre_validos ya viene de la fuente; recomputamos pct_share entre candidatos
    sum_cand = fr.groupby("cod_reg")["votos"].transform("sum")
    t["pct_share_candidatos"] = 100 * t["votos"] / sum_cand.replace(0, np.nan)
    t["es_ganador"] = (t["codcan"] == t["ganador_codcan"])
    return t

# ------------------------------------------------------------------ geometría MGN
def geometria_mgn(web):
    """Reemplaza la geometría web por la del MGN 2024 (DANE), enlazada por código DANE
    completo (depto 2 díg + municipio 3 díg). Deptos = disolución de municipios MGN. Lo
    no emparejado conserva su geometría. Mucho más suave que la geometría de la fuente."""
    if not MGN_SHP.exists():
        print(f"[fase0] MGN no encontrado en {MGN_SHP} → geometría de la fuente")
        return web
    mgn = gpd.read_file(MGN_SHP)
    if mgn.crs is None or mgn.crs.to_epsg() != 4326:
        mgn = mgn.to_crs(4326)
    mun_geom = dict(zip(mgn["mpio_cdpmp"].astype(str), mgn.geometry.values))
    dep_geom = mgn.dissolve(by="dpto_ccdgo")["geometry"].to_dict()   # clave = depto 2 díg
    dep = web[web["nivel"] == "departamento"]
    dep_dane = dict(zip(dep["cod_reg"].astype(str), dep["cod_dane"].astype(str)))
    nuevas, rep = [], 0
    for _, r in web.iterrows():
        if r["nivel"] == "municipio":
            dd = dep_dane.get(str(r["cod_reg_dpto"]))
            full = (str(dd).zfill(2) + str(r["cod_dane"]).zfill(3)) if dd else None
            gm = mun_geom.get(full)
        else:
            gm = dep_geom.get(str(r["cod_dane"]).zfill(2))
        if gm is not None and not gm.is_empty:
            nuevas.append(gm); rep += 1
        else:
            nuevas.append(r["geometry"])
    web = web.copy()
    web["geometry"] = gpd.GeoSeries(nuevas, crs=4326, index=web.index)
    print(f"[fase0] geometría MGN 2024 aplicada a {rep}/{len(web)} territorios")
    return web

# ------------------------------------------------------------------ export geo
def exportar(df_ancho, dt, tidy):
    OUT.mkdir(parents=True, exist_ok=True)
    # unir geometría (solo territorios CON polígono: deptos + municipios)
    geo = dt[["cod_reg", "cod_dane", "nombre", "geometry"]].copy()
    geo["cod_reg"] = geo["cod_reg"].astype(str)
    g = geo.merge(df_ancho, on="cod_reg", how="inner")
    g = gpd.GeoDataFrame(g, geometry="geometry", crs="EPSG:4326")
    # Excluir consulados del export geográfico: su geometría (países mal proyectados)
    # es basura para el mapa; sus datos de voto permanecen en tidy_largo.
    g = g[g["nivel"] != "consulado"].copy()
    # OID entero estable para usar como objectIdField en ParquetLayer/GeoJSONLayer
    g.insert(0, "oid", range(1, len(g) + 1))

    # Reparar geometrías inválidas de la fuente (auto-intersecciones) para que
    # rendericen limpio en el SDK y los pesos espaciales (Fase 3) no fallen.
    invalidas = int((~g.geometry.is_valid).sum())
    if invalidas:
        try:
            g["geometry"] = g.geometry.make_valid()
        except AttributeError:                      # geopandas viejo
            g["geometry"] = g.geometry.buffer(0)
        print(f"[fase0] geometrías reparadas: {invalidas}")

    # Nombre de departamento por código DANE (la fuente no lo trae para deptos).
    es_dpto = g["nivel"] == "departamento"
    g.loc[es_dpto, "nombre"] = (
        g.loc[es_dpto, "cod_dane"].map(DEPTO_DANE).fillna(g.loc[es_dpto, "nombre"])
    )
    faltan = int(g.loc[es_dpto, "nombre"].isna().sum())
    print(f"[fase0] deptos: {int(es_dpto.sum())}  | sin nombre tras lookup DANE: {faltan}")

    # (1) FULL — geometría original + todas las columnas, para análisis (Fase 3/4):
    # la contigüidad espacial necesita geometría sin simplificar (sin gaps falsos).
    g.to_parquet(OUT / "mapa_analisis_full.parquet", index=False)

    # (2) WEB — subset de columnas + geometría simplificada. Objetivos:
    #  · geometría simplificada (~300 m): ligera para el navegador y evita que
    #    consulados fuera de CTM12 generen bounds no-finitos.
    #  · dejar el parquet < 1.5 MiB → ParquetLayer (beta) lo lee en UN solo chunk
    #    de range-request y no aborta el 2º chunk del worker WASM.
    web = g.drop(columns=[c for c in WEB_DROP if c in g.columns]).copy()
    # Reemplazar la geometría web por la del MGN 2024 (oficial DANE, mucho más suave).
    web = geometria_mgn(web)
    # Simplificación TOPOLÓGICA por nivel. shapely.simplify() trabaja polígono a
    # polígono y rompe los bordes compartidos entre municipios vecinos → slivers y
    # huecos. topojson construye la topología (arcos compartidos) y simplifica cada
    # arco UNA sola vez, de modo que los límites coincidentes se mueven juntos.
    # Municipios y departamentos se simplifican aparte: se solapan en el espacio y
    # no comparten vértices, así que mezclarlos confundiría los arcos.
    import topojson as tp
    partes = []
    for niv, sub in web.groupby("nivel"):
        sub = gpd.GeoDataFrame(sub, geometry="geometry", crs=web.crs)
        topo = tp.Topology(sub, prequantize=True, shared_coords=True)
        partes.append(topo.toposimplify(SIMPLIFY_MGN).to_gdf())
    web = gpd.GeoDataFrame(pd.concat(partes, ignore_index=True),
                           geometry="geometry", crs="EPSG:4326")
    # toposimplify puede dejar restos no-poligonales en intersecciones; saneamos.
    web = web[web.geometry.notna() & ~web.geometry.is_empty].copy()
    try:
        web["geometry"] = web.geometry.make_valid()
    except AttributeError:
        web["geometry"] = web.geometry.buffer(0)
    # Normalizar a polígonos: make_valid puede devolver GeometryCollection (con restos
    # de líneas/puntos en intersecciones) que el SDK de ArcGIS NO dibuja → huecos en el
    # mapa. Nos quedamos solo con las partes poligonales.
    from shapely.ops import unary_union
    def _solo_poligonos(gm):
        if gm is None or gm.is_empty or gm.geom_type in ("Polygon", "MultiPolygon"):
            return gm
        ps = [p for p in getattr(gm, "geoms", []) if p.geom_type in ("Polygon", "MultiPolygon")]
        return unary_union(ps) if ps else gm
    web["geometry"] = web.geometry.apply(_solo_poligonos)
    nc = int((web.geometry.geom_type == "GeometryCollection").sum())
    print(f"[fase0] geometrías normalizadas a polígono · GeometryCollection restantes: {nc}")
    # La web consume SOLO el GeoParquet (servido desde R2). No se genera mapa_analisis.geojson.
    web.to_parquet(OUT / "mapa_analisis.parquet", index=False)

    # tidy largo (sin geometría)
    tidy.to_parquet(OUT / "tidy_largo.parquet", index=False)
    return g, web

def main():
    dt, ft, fr, dc = cargar()
    df_ancho, cands = construir_ancho(ft, fr, dc)
    tidy = construir_tidy(df_ancho, fr, dc, cands)
    g, gj = exportar(df_ancho, dt, tidy)
    print(f"[fase0] ancho: {len(df_ancho)} territorios, {df_ancho.shape[1]} columnas")
    print(f"[fase0] geo (con polígono): {len(g)}  | tidy: {len(tidy)} filas")
    print(f"[fase0] escrito en {OUT.resolve()}")

if __name__ == "__main__":
    main()
