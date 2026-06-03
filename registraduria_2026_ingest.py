#!/usr/bin/env python3
"""
INGESTA Registraduría 2026 — Presidencia (preconteo, snapshot ACT final)
========================================================================
FASE 1: descargar el insumo y construir el modelo de datos. NO genera mapas.

Camina el árbol sin hardcodear códigos:
    nacional (00)  ->  33 departamentos  ->  ~1.103 municipios
y produce el modelo estrella validado:

    salida/
      raw/json/{amb}.json          # crudo de resultados (cache; permite re-modelar sin re-bajar)
      raw/geo/{amb}.geojson        # crudo de geometría
      modelo/dim_territorio.parquet   # GeoParquet (geometría maestra: deptos + municipios)
      modelo/dim_candidato.parquet
      modelo/dim_partido.parquet
      modelo/fact_territorio.parquet  # totales por territorio (todos los niveles)
      modelo/fact_resultado.parquet   # LARGO: 1 fila por (territorio x candidato)
      logs/fallidos.csv

Uso:
    python registraduria_2026_ingest.py                 # descarga TODO + modelo
    python registraduria_2026_ingest.py --solo-depto 03 # solo Atlántico (humo rápido)
    python registraduria_2026_ingest.py --solo-descarga
    python registraduria_2026_ingest.py --solo-modelo    # re-modela desde cache
    python registraduria_2026_ingest.py --refresh        # ignora cache y re-baja

Requisitos: pip install requests geopandas pyarrow
"""
from __future__ import annotations
import argparse, json, os, sys, time, csv, glob
from datetime import datetime
from pathlib import Path

import pandas as pd
import requests
from requests.adapters import HTTPAdapter
try:
    from urllib3.util.retry import Retry
except Exception:                                  # pragma: no cover
    from requests.packages.urllib3.util.retry import Retry

# --- PROJ: evitar choque con otras instalaciones (p.ej. PostgreSQL/PostGIS) ---
# Si el sistema tiene PROJ_LIB/PROJ_DATA apuntando a otra proj.db (layout viejo),
# pyproj/GDAL fallan al crear EPSG:4326. Apuntamos explícitamente a la proj.db
# del entorno actual (conda) y, si no, a la que trae pyproj.
# IMPORTANTE: esto debe correr ANTES de importar geopandas.
os.environ.pop("PROJ_LIB", None)
os.environ.pop("PROJ_DATA", None)
try:
    import pyproj
    _cands = [
        os.path.join(sys.prefix, "Library", "share", "proj"),  # conda en Windows
        os.path.join(sys.prefix, "share", "proj"),             # conda/unix
        os.path.join(os.path.dirname(pyproj.__file__), "proj_dir", "share", "proj"),  # wheel pip
    ]
    _projdir = next((c for c in _cands if os.path.isfile(os.path.join(c, "proj.db"))), None)
    if _projdir is None:
        _projdir = pyproj.datadir.get_data_dir()
    os.environ["PROJ_DATA"] = _projdir
    os.environ["PROJ_LIB"] = _projdir
    pyproj.datadir.set_data_dir(_projdir)
except Exception:
    pass

# geopandas solo se necesita en la fase de modelo
try:
    import geopandas as gpd
except Exception:
    gpd = None

# ------------------------------------------------------------------ CONFIG
BASE   = "https://resultados.registraduria.gov.co"
SNAP   = "ACT"        # snapshot final (trae el último 'numact' de cada territorio)
CARGO  = "PR"         # Presidencia
YEAR   = 2026

OUT      = Path("salida")
RAW_JSON = OUT / "raw" / "json"
RAW_GEO  = OUT / "raw" / "geo"
MODELO   = OUT / "modelo"
LOGS     = OUT / "logs"

PAUSE   = 0.12        # cortesía entre requests (~1.100 municipios)
TIMEOUT = 30

# Columnas del geojson. Si el reporte impreso en la 1ª corrida muestra otros
# nombres (sobre todo a nivel municipal), ajustá aquí.
GEO_REG_COLS  = ["name", "NAME", "cod_reg"]            # código Registraduría
GEO_DANE_COLS = ["DPTO", "MPIO", "dane", "DANE_COD"]   # código DANE plano
GEO_DANE_OBJ  = "DANE"                                 # objeto anidado {dpto_ccdgo,...}

# ------------------------------------------------------------------ HTTP
def make_session() -> requests.Session:
    s = requests.Session()
    retry = Retry(total=5, backoff_factor=0.6,
                  status_forcelist=[429, 500, 502, 503, 504],
                  allowed_methods=["GET"])
    s.mount("https://", HTTPAdapter(max_retries=retry, pool_maxsize=20))
    s.headers.update({"User-Agent": "Mozilla/5.0 (ingesta-educativa elecciones)"})
    return s

SESSION = make_session()
FALLIDOS: list[dict] = []

def _url_result(amb): return f"{BASE}/json/{SNAP}/{CARGO}/{amb}.json"
def _url_geo(amb):    return f"{BASE}/maps/{amb}.geojson"

def _download(url: str, dest: Path, refresh: bool) -> bool:
    if dest.exists() and not refresh:
        return True
    try:
        r = SESSION.get(url, timeout=TIMEOUT)
        r.raise_for_status()
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_bytes(r.content)
        return True
    except Exception as e:
        FALLIDOS.append({"url": url, "dest": str(dest), "error": repr(e)})
        print(f"   ! fallo {url}  ({e})")
        return False

def fetch_result(amb, refresh=False) -> bool:
    return _download(_url_result(amb), RAW_JSON / f"{amb}.json", refresh)

def fetch_geo(amb, refresh=False) -> bool:
    return _download(_url_geo(amb), RAW_GEO / f"{amb}.geojson", refresh)

# ------------------------------------------------------------------ HELPERS DE PARSEO
def to_int(v) -> int:
    if v in (None, "", "-"):
        return 0
    try:
        return int(str(v).strip())
    except ValueError:
        return 0

def to_pct(v):
    """'49,78%' -> 49.78 ; '0%' -> 0.0 ; '' -> None  (decimal con coma, locale CO)."""
    if v in (None, ""):
        return None
    s = str(v).strip().replace("%", "").replace(".", "").replace(",", ".")
    try:
        return float(s)
    except ValueError:
        return None

def to_fecha(mdhm):
    """'05311742' (MMDDHHMM) -> datetime(2026,5,31,17,42)."""
    if not mdhm or len(str(mdhm)) != 8:
        return pd.NaT
    s = str(mdhm)
    try:
        return datetime(YEAR, int(s[0:2]), int(s[2:4]), int(s[4:6]), int(s[6:8]))
    except ValueError:
        return pd.NaT

def nivel_de(cod: str) -> str:
    if cod == "00":      return "nacional"
    if len(cod) == 2:    return "departamento"   # incluye 88 = consulados
    if len(cod) == 5:    return "municipio"
    return "otro"

def dpto_padre(cod: str):
    if cod == "00":      return None
    if len(cod) == 2:    return cod
    if len(cod) == 5:    return cod[:2]
    return None

def load_json(amb) -> dict | None:
    p = RAW_JSON / f"{amb}.json"
    if not p.exists():
        return None
    try:
        return json.loads(p.read_text(encoding="utf-8"))
    except Exception as e:
        FALLIDOS.append({"url": str(p), "dest": "", "error": f"json invalido: {e}"})
        return None

def mapagan_codes(res: dict) -> list[str]:
    out = []
    for cam in res.get("camaras", []):
        for m in cam.get("mapagan", []):
            out.append(str(m["amb"]))
    return out

# ------------------------------------------------------------------ WALK + DESCARGA
def walk_and_download(solo_depto=None, max_municipios=None, refresh=False) -> dict:
    """Descubre y descarga todo el árbol. Devuelve {'nacional','departamentos','municipios'}."""
    codes = {"nacional": [], "departamentos": [], "municipios": []}

    if solo_depto:                                   # modo humo: un solo departamento
        deptos = [solo_depto]
        fetch_geo(solo_depto, refresh)               # municipios de ese depto
    else:
        print("[1/3] nacional…")
        fetch_result("00", refresh)
        fetch_geo("00", refresh)                     # 33 departamentos
        nac = load_json("00")
        if not nac:
            sys.exit("No pude leer 00.json — abortando.")
        codes["nacional"] = ["00"]
        deptos = mapagan_codes(nac)                  # 33 códigos de departamento

    print(f"[2/3] {len(deptos)} departamento(s)…")
    municipios: list[str] = []
    for dd in deptos:
        if fetch_result(dd, refresh):
            fetch_geo(dd, refresh)                   # municipios del depto
            rd = load_json(dd)
            if rd:
                municipios += mapagan_codes(rd)
        codes["departamentos"].append(dd)
        time.sleep(PAUSE)

    if max_municipios:
        municipios = municipios[:max_municipios]
    print(f"[3/3] {len(municipios)} municipio(s)…")
    for i, mm in enumerate(municipios, 1):
        fetch_result(mm, refresh)
        codes["municipios"].append(mm)
        if i % 100 == 0:
            print(f"      {i}/{len(municipios)}")
        time.sleep(PAUSE)

    return codes

# ------------------------------------------------------------------ BUILD: hechos
def codes_en_cache() -> list[str]:
    return sorted(p.stem for p in RAW_JSON.glob("*.json"))

def parse_totales_row(res: dict) -> dict:
    t = res["totales"]["act"]
    cod = str(res["amb"])
    return {
        "cod_reg": cod,
        "nivel": nivel_de(cod),
        "cod_reg_dpto": res.get("dept") or dpto_padre(cod),
        "censo": to_int(t.get("centota")),                 # padrón / "votos esperados"
        "votantes": to_int(t.get("votant")),
        "pct_participacion": to_pct(t.get("pvotant")),
        "abstencion": to_int(t.get("absten")),
        "pct_abstencion": to_pct(t.get("pabsten")),
        "validos": to_int(t.get("votval")),
        "validos_candidatos": to_int(t.get("votcan")) or None,
        "blanco": to_int(t.get("votblan")),
        "nulos": to_int(t.get("votnul")),
        "no_marcados": to_int(t.get("votnma")),
        "mesas_total": to_int(t.get("metota")),
        "mesas_escrutadas": to_int(t.get("mesesc")),
        "pct_mesas": to_pct(t.get("pmesesc")),
        "boletin": to_int(res.get("numact")),
        "fecha_corte": to_fecha(res.get("mdhm")),
    }

def parse_resultado_rows(res: dict) -> list[dict]:
    cod = str(res["amb"])
    rows = []
    for cam in res.get("camaras", []):
        for part in cam.get("partotabla", []):
            a = part["act"]
            for c in a.get("cantotabla", []):
                rows.append({
                    "cod_reg": cod,
                    "codcan": str(c["codcan"]),
                    "votos": to_int(c.get("vot")),
                    "pct_sobre_validos": to_pct(c.get("pvot")),  # denom = votval
                })
    return rows

def build_fact_territorio(codes) -> pd.DataFrame:
    rows = [parse_totales_row(r) for amb in codes if (r := load_json(amb))]
    df = pd.DataFrame(rows)
    df["cod_reg"] = df["cod_reg"].astype(str)        # strings con ceros a la izquierda
    return df

def build_fact_resultado(codes) -> pd.DataFrame:
    rows = []
    for amb in codes:
        r = load_json(amb)
        if r:
            rows += parse_resultado_rows(r)
    df = pd.DataFrame(rows)
    df["cod_reg"] = df["cod_reg"].astype(str)
    df["codcan"] = df["codcan"].astype(str)
    return df

def build_dim_candidato(codes) -> pd.DataFrame:
    """Identidad de candidatos (unión de todos los archivos; estable por codcan)."""
    vistos = {}
    for amb in codes:
        r = load_json(amb)
        if not r:
            continue
        for cam in r.get("camaras", []):
            for part in cam.get("partotabla", []):
                a = part["act"]
                for c in a.get("cantotabla", []):
                    cc = str(c["codcan"])
                    if cc not in vistos:
                        vistos[cc] = {
                            "codcan": cc,
                            "codpar": str(a.get("codpar")),
                            "presidente": f'{c.get("nomcan","")} {c.get("apecan","")}'.strip(),
                            "vicepresidente": f'{c.get("nomcan2","")} {c.get("apecan2","")}'.strip(),
                            "cedula": str(c.get("cedula", "")),
                        }
    return pd.DataFrame(sorted(vistos.values(), key=lambda x: int(x["codcan"])))

def build_dim_partido(dim_cand: pd.DataFrame) -> pd.DataFrame:
    """codpar observados. El NOMBRE del partido NO está en estos JSON
    (vive en config.json); se deja nulo como hook de enriquecimiento."""
    pares = dim_cand.groupby("codpar")["presidente"].apply(
        lambda s: " / ".join(sorted(s))).reset_index()
    pares.columns = ["codpar", "candidatos"]
    pares["nombre_partido"] = None                   # TODO: enriquecer desde config.json
    return pares[["codpar", "nombre_partido", "candidatos"]]

# ------------------------------------------------------------------ BUILD: dim_territorio (geometría)
def _first_col(cols, candidates):
    for c in candidates:
        if c in cols:
            return c
    return None

def _parse_dane_obj(v):
    d = {}
    if isinstance(v, dict):
        d = v
    elif isinstance(v, str):
        try: d = json.loads(v)
        except Exception: d = {}
    cod = d.get("mpio_ccdgo") or d.get("dpto_ccdgo")
    nom = d.get("mpio_cnmbr") or d.get("dpto_cnmbr")
    return pd.Series({"_dane": cod, "_nombre": nom})

def _normaliza_geo(gdf, nivel_features, fuente):
    cols = list(gdf.columns)
    reg_c  = _first_col(cols, GEO_REG_COLS)
    dane_c = _first_col(cols, GEO_DANE_COLS)
    nomb_c = _first_col(cols, [c for c in cols if c.upper().startswith("NOMBRE")] or ["NOMBRE"])
    print(f"   · {fuente}: cols={cols}  -> reg={reg_c} dane={dane_c} nombre={nomb_c}")

    g = gdf.copy()
    g["cod_reg"] = g[reg_c].astype(str).str.strip() if reg_c else None
    if dane_c:
        g["cod_dane"] = g[dane_c].astype(str).str.strip()
    elif GEO_DANE_OBJ in cols:
        ext = g[GEO_DANE_OBJ].apply(_parse_dane_obj)
        g["cod_dane"] = ext["_dane"]
        if not nomb_c:
            g["_nombre_obj"] = ext["_nombre"]
    else:
        g["cod_dane"] = None
    g["nombre"] = g[nomb_c] if nomb_c else g.get("_nombre_obj")
    g["nivel"] = nivel_features
    g["cod_reg_dpto"] = g["cod_reg"].apply(lambda c: dpto_padre(str(c)) if c else None)
    keep = ["cod_reg", "cod_dane", "nombre", "nivel", "cod_reg_dpto", "geometry"]
    return g[[c for c in keep if c in g.columns]]

def build_dim_territorio() -> "gpd.GeoDataFrame":
    if gpd is None:
        sys.exit("geopandas no está instalado (necesario para la fase de modelo).")
    partes = []
    p00 = RAW_GEO / "00.geojson"
    if p00.exists():
        partes.append(_normaliza_geo(gpd.read_file(p00), "departamento", "00.geojson"))
    for p in sorted(RAW_GEO.glob("*.geojson")):
        if p.name == "00.geojson":
            continue
        partes.append(_normaliza_geo(gpd.read_file(p), "municipio", p.name))
    if not partes:
        sys.exit("No hay geojson en cache. Corré la descarga primero.")
    gdf = gpd.GeoDataFrame(pd.concat(partes, ignore_index=True), geometry="geometry", crs="EPSG:4326")
    gdf["cod_reg"] = gdf["cod_reg"].astype(str)
    return gdf.drop_duplicates("cod_reg")

# ------------------------------------------------------------------ INTEGRIDAD
def chequeo_integridad(fact_t, fact_r):
    """Verifica el invariante real de la fuente: votos de candidatos + blanco = válidos.

    Ojo: el snapshot ACT NO trae el campo 'votcan' (validos_candidatos queda None),
    así que NO se chequea contra él. La identidad que sí cuadra y publica la
    Registraduría es:  Σ votos_candidato + voto_blanco == votval.
    """
    sums = fact_r.groupby("cod_reg")["votos"].sum().rename("suma_candidatos")
    chk = fact_t.merge(sums, on="cod_reg", how="left")
    chk["suma_candidatos"] = chk["suma_candidatos"].fillna(0).astype(int)
    chk["ok_validos"] = (chk["suma_candidatos"] + chk["blanco"]) == chk["validos"]

    # Chequeo secundario contra 'votcan' SOLO donde la fuente lo trae (puede no existir).
    tiene_votcan = chk["validos_candidatos"].notna()
    chk["ok_candidatos"] = ~tiene_votcan | (chk["suma_candidatos"] == chk["validos_candidatos"])

    mal = chk[~chk["ok_validos"] | ~chk["ok_candidatos"]]
    print(f"\n[integridad] territorios={len(chk)}  "
          f"Σcandidatos+blanco≠válidos: {(~chk['ok_validos']).sum()}  "
          f"(votcan presente en {int(tiene_votcan.sum())}; "
          f"discrepan: {int((~chk['ok_candidatos']).sum())})")
    if len(mal):
        print(mal[["cod_reg", "nivel", "suma_candidatos", "blanco",
                   "validos", "validos_candidatos"]].head(10).to_string(index=False))
    else:
        print("   ✔ todos los territorios cuadran (Σcandidatos + blanco = válidos)")

# ------------------------------------------------------------------ ESCRITURA
def build_all():
    MODELO.mkdir(parents=True, exist_ok=True)
    codes = codes_en_cache()
    print(f"\n[MODELO] {len(codes)} territorios en cache")

    # --- Tablas de datos (NO requieren PROJ/geopandas): se escriben primero ---
    fact_t = build_fact_territorio(codes)
    fact_r = build_fact_resultado(codes)
    dim_c  = build_dim_candidato(codes)
    dim_p  = build_dim_partido(dim_c)
    fact_t.to_parquet(MODELO / "fact_territorio.parquet", index=False)
    fact_r.to_parquet(MODELO / "fact_resultado.parquet", index=False)
    dim_c.to_parquet(MODELO / "dim_candidato.parquet", index=False)
    dim_p.to_parquet(MODELO / "dim_partido.parquet", index=False)
    chequeo_integridad(fact_t, fact_r)
    resumen = [("dim_candidato", dim_c), ("dim_partido", dim_p),
               ("fact_territorio", fact_t), ("fact_resultado", fact_r)]

    # --- Geometría (GeoParquet): aislada por si PROJ está roto en el entorno ---
    try:
        dim_t = build_dim_territorio()
        dim_t.to_parquet(MODELO / "dim_territorio.parquet", index=False)   # GeoParquet
        en_geo = set(dim_t["cod_reg"]); en_fact = set(fact_t["cod_reg"])
        print(f"[cobertura] geometría={len(en_geo)}  hechos={len(en_fact)}  "
              f"hechos sin polígono (nacional/consulados/otros): "
              f"{sorted(en_fact - en_geo)[:10]}")
        resumen.insert(0, ("dim_territorio", dim_t))
    except Exception as e:
        print(f"\n⚠ dim_territorio NO se construyó: {e}")
        print("  Las 4 tablas de datos SÍ quedaron escritas. Suele ser choque de PROJ:")
        print("  arreglá PROJ y re-corré:  python registraduria_2026_ingest.py --solo-modelo")

    print("\nResumen filas:")
    for nm, df in resumen:
        print(f"   {nm:18s} {len(df):>7,} filas")

def dump_fallidos():
    if not FALLIDOS:
        return
    LOGS.mkdir(parents=True, exist_ok=True)
    with open(LOGS / "fallidos.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=["url", "dest", "error"])
        w.writeheader(); w.writerows(FALLIDOS)
    print(f"\n⚠ {len(FALLIDOS)} fallidos -> {LOGS/'fallidos.csv'}")

# ------------------------------------------------------------------ MAIN
def main():
    ap = argparse.ArgumentParser(description="Ingesta resultados Registraduría 2026 (Presidencia)")
    ap.add_argument("--solo-descarga", action="store_true")
    ap.add_argument("--solo-modelo", action="store_true")
    ap.add_argument("--solo-depto", metavar="DD", help="código Registraduría de un depto (p.ej. 03)")
    ap.add_argument("--max-municipios", type=int, default=None, help="límite para pruebas")
    ap.add_argument("--refresh", action="store_true", help="ignora cache y re-descarga")
    args = ap.parse_args()

    t0 = time.time()
    if not args.solo_modelo:
        codes = walk_and_download(args.solo_depto, args.max_municipios, args.refresh)
        n = sum(len(v) for v in codes.values())
        print(f"\nDescargados ~{n} territorios en {time.time()-t0:.0f}s")
        dump_fallidos()

    if not args.solo_descarga:
        build_all()

    print(f"\n✔ Listo en {time.time()-t0:.0f}s. Insumo en: {MODELO.resolve()}")


if __name__ == "__main__":
    main()