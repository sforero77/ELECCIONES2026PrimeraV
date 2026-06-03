# ELECCIONES 2026 — 1ª vuelta presidencial (Colombia)

Pipeline reproducible de **ingesta → modelo → análisis espacial → web interactiva** sobre el
preconteo de la Registraduría, con visualizaciones en el **ArcGIS Maps SDK for JavaScript 5.0**.

> Marco narrativo: la abstención no es un detalle, es el **“tercer competidor”**. No es 50/50:
> es ~25/25 y un enorme grupo al que no le interesó ninguno.

## Pipeline (Python, env conda `geocopilot`)

Ejecutar con el intérprete del entorno directamente (en Windows, *no* `conda run`):

```powershell
$env:PYTHONIOENCODING='utf-8'
$py = "C:\Users\Sebas\miniconda3\envs\geocopilot\python.exe"
& $py registraduria_2026_ingest.py            # 1. descarga + modelo estrella  -> salida/modelo/
& $py analisis/fase0_modelo_analitico.py       # 2. capa analítica ancha        -> salida/analisis/
& $py analisis/fase3_espacial.py               # 3. Moran/LISA/Gi* (PySAL)       -> enriquece capa web
& $py analisis/fase4_estadistica.py            # 4. EDA + regresión espacial     -> fase4_hallazgos.md
& $py analisis/cartograma.py                   #    cartograma (área ∝ votantes)
& $py analisis/fase5_rankings.py               # 5. rankings/fichas              -> rankings.json
```

Dependencias: `pip install -r analisis/requirements.txt` (requests, geopandas, pyarrow, esda,
libpysal, spreg).

### Productos (`salida/analisis/`)
| Archivo | Qué |
|---|---|
| `mapa_analisis.parquet` | capa ancha WEB (1154 territorios) — **único formato que consume la web**, vía ParquetLayer desde R2. Geometría MGN 2024 + todos los derivados + LISA/Gi*/residuo + concentración/polarización. (Ya NO se genera `.geojson`.) |
| `mapa_analisis_full.parquet` | igual, geometría full-res (para análisis) |
| `cartograma.geojson` | municipios escalados por votantes |
| `tidy_largo.parquet` | 1 fila por territorio×candidato (charts/estadística) |
| `moran_global.csv`, `fase4_correlaciones.csv`, `fase4_hallazgos.md` | resultados estadísticos |
| `rankings.json` | mayor abstención · carreras reñidas · sorpresas · más polarizados · más dominados · más fragmentados |

**Métricas nuevas (en la capa, `fase0`):** `top2_share`, `ventaja_top2`, `entropia` (contienda entre
candidatos); `share_izq/centro/der/blanco/nulo`, `polarizacion` (Rae sobre el **universo completo** de
votos), `lean_lr` (= share_der − share_izq). La polarización usa todo el universo (incluye blanco y nulo
como categorías) para **no inflar** ningún bloque.

## Web (`web/`, Vanilla TS + Vite + ArcGIS SDK 5.0)

```bash
cd web && npm install && npm run setup && npm run dev
```

`npm run setup` copia los assets del SDK (same-origin) y los datos a `public/`. UI oscura tipo
"showcase" (glassmorphism, Bricolage Grotesque + Geist, panel de lectura con insight por mapa,
efecto de profundidad). Basemap **oscuro de Esri keyless** (`dark-gray-vector`, ID legacy que se
sirve sin token; o `arcgis/dark-gray` con `VITE_ARCGIS_API_KEY`). Ver `web/README.md`.

### Mapas (selector agrupado por PREGUNTA, con "cómo se lee" cada uno)
- **¿Quién ganó y por cuánto?** bivariado (ganador×respaldo) · competitividad (margen).
- **¿Dónde no votaron?** abstención · “rojo de Rodolfo” (abstención>ganador) · dot-density.
- **¿Qué tan dividido está el voto?** polarización · izquierda↔derecha (lean) · fragmentación
  (entropía) · calidad del voto.
- **¿Hay patrones regionales?** clusters LISA · hotspots Gi* · residuos OLS (los tres muni-only).
- Selector Municipios/Departamentos (LISA/Gi*/OLS solo a nivel municipal).
- Popups con **Arcade** (lectura interpretativa) + **gráfica top-5** de candidatos coloreada.
- Páginas: `cartograma.html`, `smallmultiples.html` (% por candidato), `rankings.html`.

## Hallazgos clave (validados)
- **Abstención nacional (censal) = 41,5%** (23.383.279 votantes / 39.994.738 censo, sumando los 1.121
  municipios). ⚠️ NO confundir con el 73,5% siguiente: ese es % de municipios, no la tasa de abstención.
- **En el 73,5% de los municipios (824/1.121) la abstención superó al ganador** — el “tercer competidor”.
- Nacional (válidos): De la Espriella 43.5%, Cepeda 41.2%. Por **bloques** sobre el universo de
  votos: izquierda 40.9% · centro 5.3% · derecha 50.8% · blanco 1.7% · nulo 1.2%.
- **Polarización ↔ competitividad = 0.89**: los municipios más polarizados son los más reñidos
  (dos bloques codominantes). Entropía ↔ N.º efectivo de candidatos = 0.94.
- **Moran's I abstención = 0.748 (p≈0)** → fuertemente agrupada en el espacio.
- La abstención **no se explica** por tamaño ni fragmentación (OLS R²=0.017); los residuos
  siguen autocorrelacionados (ρ espacial ≈ 0.89) → patrón regional que requiere covariables
  externas (ruralidad, NBI, conflicto). **Límite:** describe asociaciones, no causas.

## Notas de datos
- La fuente no expone `votcan`, nombres de partido ni `config.json`; sí `historico` (serie de
  boletines, no ingerida aún).
- **Voto exterior:** los 63 “municipios” `88xxx` (consulados) **y** el nodo agregado `cod_reg='88'`
  (que la fuente trae como si fuera un 34º departamento) tienen geometría inválida →
  reclasificados a `nivel='consulado'` y excluidos del mapa. Quedan **33 departamentos** y 1121
  municipios reales; el voto del exterior permanece en `tidy_largo`.
- **Totales nacionales:** sumando solo municipios, De la Espriella 43.48 % / Cepeda 41.22 % (válidos).
  El nodo nacional `00` da 43.7 % / 40.9 % porque **incluye el voto exterior** — la diferencia
  (~0.2–0.3 pp) es el electorado de consulados, no un error de agregación.
- `dim_territorio` no trae nombre de departamento → se resuelve por **lookup DANE** (`cod_dane → nombre`)
  en `fase0` (popup y rankings ya muestran el depto).
- **Geometría web:** se usa la **oficial del DANE (MGN 2024, `salida/raw/mgn/`)**, mucho más suave
  que la de la Registraduría (~197 vs 59 vértices/municipio). `fase0` la enlaza por código DANE
  completo (depto 2 díg + municipio 3) y la reemplaza SOLO en el export web; el `_full` conserva la
  geometría fuente para no alterar la contigüidad de Fase 3/4 (ya validada). Simplificada con
  **topojson** (topológica, ~90 m) — sin slivers ni huecos. Deptos = disolución de municipios MGN.
- **Clasificación ideológica (`BLOQUE_V1`):** la polarización y el mapa izquierda↔derecha requieren
  asignar cada candidato a un bloque (izq/centro/der). La fuente **no** expone ideología, así que es
  una **asignación editorial del equipo** (versionada, con disclaimer en popup/rankings y exportando
  los shares crudos para auditar). Izq: Cepeda, Barreras, Caicedo, Murillo · Centro: Fajardo, C. López,
  Lizcano · Der: De la Espriella, M. Uribe, P. Valencia, Botero, Garvin, Matamoros.
- **Basemap keyless:** los IDs *legacy* de Esri (`dark-gray-vector`) se sirven desde los tiles de
  ArcGIS Online **sin API key** (verificado: sin 401/token), a diferencia de los estilos nuevos
  `arcgis/...`. Por eso usamos Esri oscuro sin key; la atribución "Powered by Esri" es veraz.
- **GeoParquet / `ParquetLayer` — ✅ FUNCIONA (servido desde object storage).**
  El visor consume el **GeoParquet directamente** vía `ParquetLayer` (beta) desde **Cloudflare R2**
  (`USAR_PARQUET=true`); fallback a GeoJSON local si el host no responde. Diagnóstico del camino:
  - El lector WASM pide un byte-range con `end == filesize` (off-by-one). El **dev server de Vite**
    clampea la respuesta y el lector la rechaza (`Failed to fetch range`) → por eso no carga desde Vite.
  - **Probado por aislamiento:** el sample hosteado de Esri carga (runtime sano); nuestro parquet con
    **pyarrow y DuckDB** falla idéntico desde Vite (no es el dato/motor). Servido desde **R2** (range
    handling + CORS de object storage), **carga perfecto** (geometryType=polygon, 1121 features).
  - ⇒ El dato es 100% compatible; el único requisito es **servirlo desde object storage / CDN**, no
    desde el dev server. (`mapa_analisis.parquet` snappy/4326/WKB/metadata `geo`, 1.7 MB.)

## Pendiente (polish)
Story map con scrollytelling y charts `arcgis-chart` embebidos en el dashboard (datos y capa ya listos).
