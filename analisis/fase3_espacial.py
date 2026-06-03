#!/usr/bin/env python3
"""
FASE 3 — Estadística espacial (PySAL/esda)
==========================================
Sobre municipios reales: pesos de contigüidad Queen (con KNN para islas),
Moran's I global, LISA (Local Moran -> clusters HH/LL/HL/LH) y Getis-Ord Gi*
(hotspots/coldspots) para la abstención y el % de cada candidato. Hornea las
categorías como columnas y enriquece la capa web `mapa_analisis` (mapa E).

Entrada : salida/analisis/mapa_analisis_full.parquet (municipios, geom full-res)
Salida  : reescribe salida/analisis/mapa_analisis.{parquet,geojson} con columnas
          lisa_*/gi_*  (deptos quedan en null) + salida/analisis/moran_global.csv
"""
from __future__ import annotations
import os, sys
from pathlib import Path

os.environ.pop("PROJ_LIB", None); os.environ.pop("PROJ_DATA", None)
try:
    import pyproj
    _c = [os.path.join(sys.prefix, "Library", "share", "proj"),
          os.path.join(sys.prefix, "share", "proj"),
          os.path.join(os.path.dirname(pyproj.__file__), "proj_dir", "share", "proj")]
    _pd = next((c for c in _c if os.path.isfile(os.path.join(c, "proj.db"))), None) \
          or pyproj.datadir.get_data_dir()
    os.environ["PROJ_DATA"] = _pd; os.environ["PROJ_LIB"] = _pd
    pyproj.datadir.set_data_dir(_pd)
except Exception:
    pass

import warnings; warnings.filterwarnings("ignore")
import numpy as np
import pandas as pd
import geopandas as gpd
from libpysal.weights import Queen, KNN
from libpysal.weights.util import attach_islands
from esda.moran import Moran, Moran_Local
from esda.getisord import G_Local

A = Path("salida/analisis")
SIMPLIFY_DEG = 0.003
PERM = 999
SEED = 42                       # reproducibilidad de las permutaciones

# variables a analizar: clave -> campo
VARS = {"abst": "pct_abstencion"}
VARS.update({f"c{c}": f"pct_c{c}_validos" for c in range(1, 14)})

LISA_Q = {1: "HH", 2: "LH", 3: "LL", 4: "HL"}     # cuadrantes esda


def construir_pesos(gdf):
    w = Queen.from_dataframe(gdf, use_index=False)
    if w.islands:
        knn = KNN.from_dataframe(gdf, k=1)
        w = attach_islands(w, knn)
        print(f"[fase3] {len(Queen.from_dataframe(gdf, use_index=False).islands)} islas "
              f"reconectadas vía KNN(1)")
    w.transform = "r"
    return w


def lisa_cluster(y, w):
    lm = Moran_Local(y, w, permutations=PERM)
    sig = lm.p_sim < 0.05
    return np.where(sig, [LISA_Q[q] for q in lm.q], "ns")


def gi_bin(y, w):
    g = G_Local(y, w, star=True, permutations=PERM)
    z, p = g.Zs, g.p_sim
    out = np.full(len(y), "ns", dtype=object)
    out[(z > 0) & (p < 0.05)] = "hot95"
    out[(z > 0) & (p < 0.01)] = "hot99"
    out[(z < 0) & (p < 0.05)] = "cold95"
    out[(z < 0) & (p < 0.01)] = "cold99"
    return out


def main():
    full = gpd.read_parquet(A / "mapa_analisis_full.parquet")
    g = full[full["nivel"] == "municipio"].reset_index(drop=True).copy()
    print(f"[fase3] municipios: {len(g)}")

    w = construir_pesos(g)

    moran_rows = []
    for key, campo in VARS.items():
        np.random.seed(SEED)            # reproducibilidad de las permutaciones
        y = g[campo].astype(float).fillna(0).to_numpy()
        mi = Moran(y, w, permutations=PERM)
        g[f"lisa_{key}"] = lisa_cluster(y, w)
        g[f"gi_{key}"] = gi_bin(y, w)
        moran_rows.append({"variable": key, "campo": campo,
                           "moran_I": round(mi.I, 4), "p_sim": round(mi.p_sim, 4)})

    mdf = pd.DataFrame(moran_rows)
    A.mkdir(parents=True, exist_ok=True)
    mdf.to_csv(A / "moran_global.csv", index=False)
    print("\n[fase3] Moran's I global (autocorrelación; p<0.05 = agrupado):")
    print(mdf.to_string(index=False))

    print("\n[fase3] clusters LISA abstención:",
          pd.Series(g["lisa_abst"]).value_counts().to_dict())
    print("[fase3] hotspots Gi* abstención:",
          pd.Series(g["gi_abst"]).value_counts().to_dict())

    # columnas espaciales a fusionar en la capa web
    spat_cols = ["cod_reg"] + [c for c in g.columns if c.startswith(("lisa_", "gi_"))]
    spat = pd.DataFrame(g[spat_cols])

    for nombre in ["mapa_analisis.parquet"]:   # la web usa solo el GeoParquet
        p = A / nombre
        web = gpd.read_parquet(p) if nombre.endswith(".parquet") else gpd.read_file(p)
        web = web.drop(columns=[c for c in web.columns if c.startswith(("lisa_", "gi_"))],
                       errors="ignore")
        web = web.merge(spat, on="cod_reg", how="left")
        web = gpd.GeoDataFrame(web, geometry="geometry", crs="EPSG:4326")
        if nombre.endswith(".parquet"):
            web.to_parquet(p, index=False)
        else:
            web.to_file(p, driver="GeoJSON")
    print(f"\n[fase3] capa web enriquecida con {len(spat_cols)-1} columnas espaciales")


if __name__ == "__main__":
    main()
