#!/usr/bin/env python3
"""
BURBUJAS proporcionales (antes "cartograma")
============================================
Un punto por municipio en su centroide, con los atributos para pintar burbujas
proporcionales: tamaño ∝ votantes, color = ganador (incluida la abstención como un
competidor más). Reemplaza al cartograma de área (no-contiguo), confuso de leer.
El "mar de color" se desarma porque el tamaño visual pasa a ser la cantidad de gente.

Entrada : salida/analisis/mapa_analisis_full.parquet  (municipios)
Salida  : salida/analisis/cartograma.geojson  (PUNTOS, EPSG:4326)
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

import geopandas as gpd

A = Path("salida/analisis")

def main():
    g = gpd.read_parquet(A / "mapa_analisis_full.parquet")
    g = g[g["nivel"] == "municipio"].copy()
    try:
        g["geometry"] = g.geometry.make_valid()
    except AttributeError:
        g["geometry"] = g.geometry.buffer(0)
    g = g[g.geometry.notna() & ~g.geometry.is_empty].copy()
    # descartar geometrías fuera de Colombia (vértices basura de la fuente)
    b = g.geometry.bounds
    g = g[(b.minx >= -82) & (b.maxx <= -66) & (b.miny >= -5) & (b.maxy <= 14)].copy()

    # centroide robusto (siempre dentro del polígono)
    pts = g.copy()
    pts["geometry"] = g.geometry.representative_point()
    keep = ["cod_reg", "nombre", "ganador_codcan", "ganador_nombre", "segundo_nombre",
            "votantes", "censo", "pct_abstencion", "pct_ganador_validos",
            "margen_pct_validos", "abstencion_supera_ganador", "geometry"]
    pts = gpd.GeoDataFrame(pts[[c for c in keep if c in pts.columns]], geometry="geometry", crs=4326)
    pts.insert(0, "oid", range(1, len(pts) + 1))
    # GeoParquet (puntos) — la web consume parquet vía ParquetLayer desde R2.
    pts.to_parquet(A / "cartograma.parquet", compression="snappy", index=False)
    print(f"[burbujas] {len(pts)} municipios → puntos GeoParquet (tamaño=votantes, color=ganador)")
    print(f"[burbujas] escrito en {A.resolve()}")

if __name__ == "__main__":
    main()
