import os, sys, numpy as np, pandas as pd, geopandas as gpd
os.environ.setdefault("PYTHONIOENCODING","utf-8")
A = "salida/analisis"
g = gpd.read_parquet(f"{A}/mapa_analisis.parquet")
gj = gpd.read_file(f"{A}/mapa_analisis.geojson")
tidy = pd.read_parquet(f"{A}/tidy_largo.parquet")
cands = [str(c) for c in range(1,14)]

def chk(name, cond):
    print(f"  [{'OK ' if cond else 'FALLA'}] {name}")
    return cond

print("=== 1. ESTRUCTURA ===")
print("columnas:", list(g.columns))
print("niveles (ancho/geo):", g['nivel'].value_counts().to_dict())
print("geojson features:", len(gj), "| crs:", gj.crs)
print("tidy filas:", len(tidy), "| territorios:", tidy['cod_reg'].nunique())

print("\n=== 2. INTEGRIDAD VOTOS ===")
vcols = [f"votos_c{c}" for c in cands]
chk("Σ votos_cX == suma_candidatos", bool((g[vcols].sum(axis=1)==g['suma_candidatos']).all()))
chk("suma_candidatos + blanco == validos", bool((g['suma_candidatos']+g['blanco']==g['validos']).all()))
# votantes == validos + nulos + no_marcados
chk("validos + nulos + no_marcados == votantes", bool((g['validos']+g['nulos']+g['no_marcados']==g['votantes']).all()))

print("\n=== 3. GANADOR ===")
arr = g[vcols].to_numpy()
maxv = arr.max(axis=1)
ok_gan = True
for i,row in enumerate(g.itertuples()):
    gc = getattr(row,'ganador_codcan')
    if gc is None or (isinstance(gc,float) and np.isnan(gc)): continue
    if g.iloc[i][f"votos_c{gc}"] != maxv[i]: ok_gan=False; break
chk("ganador_codcan tiene el max de votos", ok_gan)
chk("votos_1 >= votos_2", bool((g['votos_1']>=g['votos_2']).all()))
chk("margen_abs == votos_1 - votos_2", bool((g['margen_abs']==g['votos_1']-g['votos_2']).all()))

print("\n=== 4. PORCENTAJES (sobre válidos deben sumar ~100 con blanco) ===")
pv = g[[f"pct_c{c}_validos" for c in cands]].sum(axis=1) + g['pct_blanco']*g['validos']/g['validos']  # placeholder
# correcto: sum(pct_cX_validos) + (blanco/validos*100) == 100
suma_pct = g[[f"pct_c{c}_validos" for c in cands]].sum(axis=1) + 100*g['blanco']/g['validos'].replace(0,np.nan)
m = g['validos']>0
print("  rango suma(pct_cand_validos)+pct_blanco_validos:", round(suma_pct[m].min(),4), "..", round(suma_pct[m].max(),4))
chk("≈100 (tol 0.01)", bool(np.allclose(suma_pct[m],100,atol=0.01)))

print("\n=== 5. ÍNDICES ===")
m2 = g['suma_candidatos']>0
chk("nec en [1,13]", bool(g.loc[m2,'nec'].between(1,13).all()))
chk("hhi en (0,1]", bool(g.loc[m2,'hhi'].between(0,1.0001).all()))
chk("competitividad en [0,1]", bool(g.loc[g['validos']>0,'competitividad'].between(-0.0001,1.0001).all()))
chk("nec ~ 1/hhi", bool(np.allclose(g.loc[m2,'nec'], 1/g.loc[m2,'hhi'])))

print("\n=== 6. ABSTENCIÓN COMO TERCER COMPETIDOR ===")
n_sup = int(g['abstencion_supera_ganador'].sum())
print(f"  territorios donde abstención > ganador: {n_sup}/{len(g)} ({100*n_sup/len(g):.1f}%)")
mun = g[g['nivel']=='municipio']
print(f"  de ellos municipios: {int(mun['abstencion_supera_ganador'].sum())}/{len(mun)}")

print("\n=== 7. BIVARIADO ===")
print("  biv_bin:", g['biv_bin'].value_counts().to_dict())
print("  biv_class (top 8):", g['biv_class'].value_counts().head(8).to_dict())

print("\n=== 8. NaN inesperados (municipios+deptos con censo>0) ===")
keycols = ['ganador_codcan','margen_pct_padron','pct_abstencion','nec','descontento_activo']
sub = g[(g['censo']>0)]
for c in keycols:
    print(f"  {c}: {int(sub[c].isna().sum())} NaN")

print("\n=== 9. NACIONAL (00) — control manual ===")
nac = g[g['cod_reg']=='00']
if len(nac)==0:
    # nacional no tiene polígono; mirar en ancho via tidy/no-geo
    print("  (00 sin polígono, ok)")
print("  ganador nacional segun tidy:")
nt = tidy[tidy.cod_reg=='00'].sort_values('votos',ascending=False)[['presidente','votos','pct_sobre_validos','pct_padron','es_ganador']].head(3)
print(nt.to_string(index=False))

print("\n=== 10. GEOMETRÍA ===")
chk("geojson en EPSG:4326", str(gj.crs).endswith("4326"))
chk("sin geometrías nulas (parquet)", bool(g.geometry.notna().all()))
chk("geometrías válidas (parquet)", bool(g.geometry.is_valid.all()))
import os as _os
sz = _os.path.getsize(f"{A}/mapa_analisis.geojson")/1e6
print(f"  tamaño geojson: {sz:.2f} MB")
