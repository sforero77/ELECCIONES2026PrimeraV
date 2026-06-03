#!/usr/bin/env python3
"""
FASE 5 — Rankings / fichas (storytelling)
=========================================
Genera rankings consumibles desde la capa analítica:
  · mayor abstención (municipios)
  · carreras más reñidas (menor margen)
  · "sorpresas": municipios donde ganó alguien distinto al ganador de su depto
Salida: salida/analisis/rankings.json (+ copia a web/public/data por copy-data).
"""
from __future__ import annotations
import os, sys, json
from pathlib import Path

os.environ.pop("PROJ_LIB", None); os.environ.pop("PROJ_DATA", None)
try:
    import pyproj
    _c = [os.path.join(sys.prefix, "Library", "share", "proj"),
          os.path.join(sys.prefix, "share", "proj"),
          os.path.join(os.path.dirname(pyproj.__file__), "proj_dir", "share", "proj")]
    _pd = next((c for c in _c if os.path.isfile(os.path.join(c, "proj.db"))), None) \
          or pyproj.datadir.get_data_dir()
    os.environ["PROJ_DATA"] = _pd; pyproj.datadir.set_data_dir(_pd)
except Exception:
    pass

import pandas as pd
import geopandas as gpd

A = Path("salida/analisis")
N = 12


def main():
    g = gpd.read_parquet(A / "mapa_analisis_full.parquet")
    mun = g[g["nivel"] == "municipio"].copy()
    dep = g[g["nivel"] == "departamento"].copy()

    # Nombre y ganador del departamento de cada municipio, por su cod_reg_dpto.
    # `nombre` del depto ya viene resuelto desde fase0 (lookup DANE).
    dep_gan = dict(zip(dep["cod_reg"], dep["ganador_codcan"]))
    dep_nom = dict(zip(dep["cod_reg"], dep["nombre"]))
    mun["dpto_nombre"] = mun["cod_reg_dpto"].map(dep_nom).fillna("—")
    mun["dpto_ganador"] = mun["cod_reg_dpto"].map(dep_gan)
    mun["nombre"] = mun["nombre"].fillna("(s/ nombre)")

    def filas(df, cols):
        return df[cols].round(2).to_dict("records")

    mayor_abst = filas(
        mun.sort_values("pct_abstencion", ascending=False).head(N),
        ["nombre", "dpto_nombre", "pct_abstencion", "censo", "ganador_nombre"])

    renidos = filas(
        mun[mun["suma_candidatos"] > 0].sort_values("margen_pct_validos").head(N),
        ["nombre", "dpto_nombre", "margen_pct_validos", "ganador_nombre", "segundo_nombre"])

    sorpresas_df = mun[(mun["ganador_codcan"].notna())
                       & (mun["dpto_ganador"].notna())
                       & (mun["ganador_codcan"] != mun["dpto_ganador"])]
    sorpresas = filas(
        sorpresas_df.sort_values("votos_1", ascending=False).head(N),
        ["nombre", "dpto_nombre", "ganador_nombre", "pct_ganador_validos", "censo"])

    # nuevos: polarización por bloques, dominancia (top-2) y fragmentación (entropía)
    mas_polarizados = filas(
        mun.sort_values("polarizacion", ascending=False).head(N),
        ["nombre", "dpto_nombre", "polarizacion", "share_izq", "share_der", "ganador_nombre"])
    mas_dominados = filas(
        mun.sort_values("top2_share", ascending=False).head(N),
        ["nombre", "dpto_nombre", "top2_share", "ganador_nombre", "segundo_nombre"])
    mas_fragmentados = filas(
        mun.sort_values("entropia", ascending=False).head(N),
        ["nombre", "dpto_nombre", "entropia", "nec", "ganador_nombre"])

    out = {
        "mayor_abstencion": mayor_abst,
        "mas_renidos": renidos,
        "sorpresas": sorpresas,
        "mas_polarizados": mas_polarizados,
        "mas_dominados": mas_dominados,
        "mas_fragmentados": mas_fragmentados,
        "meta": {"municipios": int(len(mun)),
                 "n_sorpresas": int(len(sorpresas_df)),
                 "clasificacion_ideologica": "BLOQUE_V1 — asignación editorial del equipo; "
                 "la fuente no expone partido ni ideología. Auditar con share_izq/der."},
    }
    (A / "rankings.json").write_text(json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"[fase5] rankings.json: {len(mayor_abst)} abstención, {len(renidos)} reñidos, "
          f"{len(sorpresas)}/{len(sorpresas_df)} sorpresas")


if __name__ == "__main__":
    main()
