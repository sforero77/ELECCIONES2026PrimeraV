#!/usr/bin/env python3
"""
FASE 4 — Estadística interna + regresión espacial
=================================================
EDA de relaciones DENTRO de los datos (sin covariables externas) y una regresión
espacial de la abstención. Cuantifica: ¿la abstención baja con el tamaño del
municipio? ¿queda patrón espacial que el tamaño/fragmentación no explican?

Predictores internos: log(censo), número efectivo de candidatos (nec).
Modelos: OLS (con diagnósticos espaciales LM) + ML_Lag + ML_Error.

Entrada : salida/analisis/mapa_analisis_full.parquet (municipios)
Salidas : salida/analisis/fase4_correlaciones.csv
          salida/analisis/fase4_hallazgos.md
          + columna residuo_abst en la capa web (para mapa de residuos opcional)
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
from spreg import OLS, ML_Lag, ML_Error

A = Path("salida/analisis")
PERM = 999


def pesos(gdf):
    w = Queen.from_dataframe(gdf, use_index=False)
    if w.islands:
        w = attach_islands(w, KNN.from_dataframe(gdf, k=1))
    w.transform = "r"
    return w


def main():
    g = gpd.read_parquet(A / "mapa_analisis_full.parquet")
    g = g[g["nivel"] == "municipio"].reset_index(drop=True).copy()
    g["log_censo"] = np.log(g["censo"].clip(lower=1))

    # ---- EDA: abstención por tamaño (quintiles de censo) ----
    g["q_censo"] = pd.qcut(g["censo"], 5, labels=["Q1 (menor)", "Q2", "Q3", "Q4", "Q5 (mayor)"])
    por_q = g.groupby("q_censo", observed=True)["pct_abstencion"].agg(["mean", "median", "count"]).round(2)
    print("[fase4] abstención media por quintil de censo:")
    print(por_q.to_string())

    # ---- Correlaciones entre índices ----
    idx_cols = ["pct_abstencion", "log_censo", "nec", "hhi", "competitividad",
                "descontento_activo", "pct_ganador_validos",
                "top2_share", "entropia", "polarizacion"]
    corr = g[idx_cols].corr().round(3)
    corr.to_csv(A / "fase4_correlaciones.csv")
    print("\n[fase4] correlaciones (Pearson):")
    print(corr.to_string())

    # ---- Regresión espacial ----
    w = pesos(g)
    y = g[["pct_abstencion"]].to_numpy()
    X = g[["log_censo", "nec"]].to_numpy()
    names_x = ["log_censo", "nec"]

    ols = OLS(y, X, w=w, spat_diag=True, moran=True,
              name_y="pct_abstencion", name_x=names_x, name_w="Queen")
    lag = ML_Lag(y, X, w=w, name_y="pct_abstencion", name_x=names_x, name_w="Queen")
    err = ML_Error(y, X, w=w, name_y="pct_abstencion", name_x=names_x, name_w="Queen")

    # residuos OLS -> capa web (patrón no explicado por tamaño/fragmentación)
    g["residuo_abst"] = ols.u.flatten().round(3)
    resid = pd.DataFrame(g[["cod_reg", "residuo_abst"]])

    # ---- Hallazgos ----
    b = {n: round(float(c), 3) for n, c in zip(["const"] + names_x, ols.betas.flatten())}
    lm_err = ols.lm_error           # (stat, p)
    lm_lag = ols.lm_lag
    md = f"""# Fase 4 — Hallazgos (estadística interna + regresión espacial)

Municipios analizados: {len(g)}.

## Abstención por tamaño (quintiles de censo)
```
{por_q.to_string()}
```

## Correlaciones clave (con `pct_abstencion`)
- log(censo): **{corr.loc['pct_abstencion','log_censo']}** (negativa ⇒ a mayor tamaño, menor abstención)
- nec (fragmentación): {corr.loc['pct_abstencion','nec']}
- descontento_activo: {corr.loc['pct_abstencion','descontento_activo']}
- competitividad: {corr.loc['pct_abstencion','competitividad']}

## OLS: pct_abstencion ~ log_censo + nec
- R² = **{round(ols.r2,3)}**
- β log_censo = **{b['log_censo']}**, β nec = {b['nec']}, const = {b['const']}
- Moran's I de los residuos OLS = **{round(ols.moran_res[0],3)}** (p={round(ols.moran_res[2],4)})
- LM-error = {round(lm_err[0],2)} (p={round(lm_err[1],4)}) · LM-lag = {round(lm_lag[0],2)} (p={round(lm_lag[1],4)})

## Modelos espaciales
- ML_Lag: ρ = **{round(float(lag.rho),3)}**, R²(pseudo) = {round(lag.pr2,3)}
- ML_Error: λ = **{round(float(err.lam),3)}**, R²(pseudo) = {round(err.pr2,3)}

## Lectura
La abstención **{'cae' if b['log_censo']<0 else 'sube'}** con el tamaño del municipio
(β log_censo = {b['log_censo']}). Aun controlando por tamaño y fragmentación, los
residuos OLS **siguen espacialmente autocorrelacionados** (Moran I = {round(ols.moran_res[0],3)},
p={round(ols.moran_res[2],4)}): hay un patrón geográfico que estas variables internas
NO explican. Los modelos espaciales (ρ={round(float(lag.rho),3)}, λ={round(float(err.lam),3)})
lo confirman. **Límite:** sin covariables externas (ruralidad, NBI, conflicto) esto describe
asociaciones, no causas; incorporarlas sería el siguiente paso.
"""
    (A / "fase4_hallazgos.md").write_text(md, encoding="utf-8")
    print("\n[fase4] OLS R2:", round(ols.r2, 3),
          "| Moran residuos:", round(ols.moran_res[0], 3), f"(p={round(ols.moran_res[2],4)})")
    print("[fase4] ML_Lag rho:", round(float(lag.rho), 3),
          "| ML_Error lambda:", round(float(err.lam), 3))

    # fusionar residuos a la capa web
    for nombre in ["mapa_analisis.parquet"]:   # la web usa solo el GeoParquet
        p = A / nombre
        web = gpd.read_parquet(p) if nombre.endswith(".parquet") else gpd.read_file(p)
        web = web.drop(columns=["residuo_abst"], errors="ignore").merge(resid, on="cod_reg", how="left")
        web = gpd.GeoDataFrame(web, geometry="geometry", crs="EPSG:4326")
        (web.to_parquet(p, index=False) if nombre.endswith(".parquet")
         else web.to_file(p, driver="GeoJSON"))
    print("[fase4] hallazgos -> fase4_hallazgos.md ; residuo_abst añadido a la capa web")


if __name__ == "__main__":
    main()
