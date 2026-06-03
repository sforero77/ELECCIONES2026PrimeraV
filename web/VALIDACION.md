# Guía de validación — Web Elecciones 2026 (1ª vuelta)

Checklist exhaustivo para validar **simbología, leyenda, UX/UI, popup y datos** de cada
mapa, en **nivel municipal y departamental**. Marca cada casilla y anota lo que falle;
con eso me das feedback puntual y lo corregimos fase por fase.

Convención de severidad para tu feedback:
- 🔴 **Bloqueante** (dato incorrecto, mapa en blanco, crash)
- 🟠 **Importante** (engaña al lector, leyenda ilegible, color confuso)
- 🟡 **Pulido** (estética, microcopy, alineación)

---

## 0. Preparación

```powershell
cd web
npm run dev            # http://localhost:5173
```

Ten abierto **DevTools → Console** (F12) en todo momento: la app loguea
`[analisis] cargado vía GeoJSONLayer`, el badge de fuente y cualquier error de carga.

Herramientas de validación mientras navegas:
- **Selector de mapas** (9 botones, panel arriba-izq).
- **Selector de nivel**: `Municipios` / `Departamentos` (debajo de los mapas).
- **Leyenda** auto (abajo-izq) — debe **cambiar sola** al cambiar de mapa.
- **Popup** al hacer clic en cualquier polígono.
- **Zoom** (arriba-izq) y rueda del mouse.

---

## 1. Validaciones TRANSVERSALES (aplican a TODOS los mapas)

### 1.1 Carga y estado
- [ ] El badge `#fuente` dice `capa: geojson · basemap: OSM` (o `Esri gris` si pusiste API key). 🔴
- [ ] **Consola sin errores rojos** al cargar y al cambiar de mapa/nivel. 🔴
- [ ] No hay "destello" de capa sin estilo (FOUC) ni polígonos negros por defecto. 🟡
- [ ] El subtítulo `#subtitulo` cambia y **coincide** con el mapa activo. 🟠

### 1.2 Selector de mapas (UX)
- [ ] Los 9 botones existen en este orden: **Abstención · Abstención > ganador · Competitividad · Calidad del voto · Bivariado · Dot-density · Clusters LISA · Hotspots Gi* · Residuos OLS**. 🟠
- [ ] El botón activo se ve resaltado (fondo oscuro `#1e293b`, texto blanco). 🟡
- [ ] Al cambiar de mapa, el **renderer cambia al instante** sin recargar datos (no debe re-fetchear el GeoJSON). 🟠
- [ ] Hover en los botones da feedback visual. 🟡

### 1.3 Selector de nivel Municipios ↔ Departamentos (CRÍTICO)
> Muni y depto se solapan; se muestra **uno a la vez** vía `definitionExpression = nivel='...'`.
- [ ] Por defecto arranca en **Municipios** (botón activo). 🟠
- [ ] Al pasar a **Departamentos**: se ven **34 polígonos grandes**, no 1155 chiquitos. 🔴
- [ ] Al volver a Municipios: reaparecen los **1121 municipios**. 🔴
- [ ] **El mapa se recolorea correctamente en AMBOS niveles** (que el campo del renderer
      exista y tenga valores también a nivel depto — ver tabla por-mapa). 🔴
- [ ] No quedan municipios "fantasma" debajo de los departamentos ni viceversa. 🟠
- [ ] El cambio de nivel **conserva** el mapa temático activo (no resetea a Abstención). 🟡

### 1.4 Leyenda
- [ ] La leyenda se **actualiza sola** al cambiar de mapa y refleja los cortes/colores correctos. 🔴
- [ ] El **título** de la leyenda es legible (no "mapa_analisis" crudo si se puede evitar). 🟡
- [ ] No tapa contenido importante; se puede leer sobre el basemap. 🟡
- [ ] Orden de clases **de menor a mayor** (o el orden semántico correcto). 🟠
- [ ] ⚠️ Revisar especialmente **Bivariado (39 entradas)** y **Dot-density (13 colores)** —
      ¿la leyenda es manejable o se desborda? (ver notas en cada mapa). 🟠

### 1.5 Popup (común a todos los mapas)
Al hacer clic, el título es **`{nombre} — {nivel}`** y muestra estos campos:
- [ ] **Ganador** (nombre) y **% del ganador (válidos)** con 2 decimales. 🔴
- [ ] **Segundo** y **Margen 1º–2º (válidos)**. 🟠
- [ ] **Abstención (padrón)** %. 🔴
- [ ] **Descontento activo** %. 🟠
- [ ] **N.º efectivo de candidatos** (nec). 🟡
- [ ] **Censo** y **Votantes** (enteros con separador de miles). 🟠
- [ ] Validación de coherencia: `Votantes ≤ Censo`; `Abstención ≈ 100·(1 − Votantes/Censo)`. 🔴
- [ ] `% ganador ≥ margen` siempre (el margen no puede superar al ganador). 🔴
- [ ] A **nivel departamento** el nombre del municipio no aplica — ¿el título muestra el
      nombre del depto o queda raro? (recordatorio: `dim_territorio` no trae nombre de depto). 🟠

### 1.6 Navegación / basemap / responsive
- [ ] Zoom in/out fluido; sin parpadeos ni capa que desaparezca. 🟠
- [ ] El basemap (OSM) **no compite** con la coropleta (¿se ven los colores temáticos por encima?). 🟠
- [ ] Etiquetas del basemap (ciudades) no estorban la lectura del color. 🟡
- [ ] Panel y leyenda **no se enciman** en pantallas chicas / zoom del navegador. 🟡
- [ ] El centro inicial (`-73.5, 4.6`, zoom 5) encuadra bien Colombia continental. 🟡
- [ ] ⚠️ Los **consulados (88xxx) están excluidos** del mapa — confirmar que NO aparecen
      polígonos raros en el océano/fuera de Colombia. 🟠

---

## 2. Validación MAPA POR MAPA

Para **cada** mapa repite: (a) simbología correcta, (b) leyenda coincide, (c) popup coherente,
(d) **se ve bien en Municipios Y en Departamentos**, (e) el mensaje narrativo se entiende.

### A · Abstención `pct_abstencion` — secuencial naranja-rojo (ORRd)
Cortes: `<30%` · `30–40%` · `40–50%` · `50–60%` · `≥60%` (oscuro = más abstención).
- [ ] Gradiente correcto: más oscuro = más abstención. 🔴
- [ ] ¿Hay municipios `<30%` (color más claro)? Si casi todo el país sale oscuro, el mensaje
      "tercer competidor" funciona, pero confirma que los cortes discriminan bien. 🟠
- [ ] A nivel **departamento**: ¿algún depto promedio cae fuera de 30–60%? coherente con muni. 🟠
- [ ] Popup: `Abstención (padrón)` del clic coincide con el bin de color. 🔴

### B (binario) · Abstención > ganador `abstencion_supera_ganador` — "rojo de Rodolfo"
Rojo `#b30000` = abstención ganó · verde claro `#cfe8cf` = ganador ganó · gris = sin dato.
- [ ] **≈824/1121 municipios en rojo (73.5%)** → mayoría roja. 🔴 (hallazgo estrella)
- [ ] La leyenda dice "Abstención > ganador" / "Ganador > abstención". 🟠
- [ ] No debería haber casi grises (sin dato). Si hay muchos, revisar campo. 🟠
- [ ] A nivel **departamento**: ¿cuántos deptos en rojo? debe ser también mayoría. 🟠

### D · Competitividad `margen_pct_validos` — divergente azul→rojo
Cortes: `<5% empate técnico` (azul fuerte) · `5–15% reñido` · `15–30% cómodo` ·
`30–50% holgado` · `≥50% aplastado` (rojo).
- [ ] ⚠️ Ojo conceptual: la paleta es divergente pero el margen es **siempre ≥0**; el azul
      NO significa "negativo" sino "reñido". ¿Se entiende o confunde? **Dame tu lectura.** 🟠
- [ ] Zonas reñidas (azules) vs aplastadas (rojas) tienen sentido geográfico. 🟡
- [ ] Popup: `Margen 1º–2º (válidos)` coincide con el bin. 🔴
- [ ] A nivel **departamento**: el margen agregado suele ser menor (más reñido) — validar. 🟠

### G · Calidad del voto `descontento_activo` — secuencial morado (Purples)
Cortes: `<3%` · `3–5%` · `5–8%` · `8–12%` · `≥12%` (blanco+nulo+no marcado / votantes).
- [ ] Gradiente morado correcto (oscuro = más voto blanco/nulo). 🟠
- [ ] Valores plausibles (el descontento activo rara vez supera ~15%). 🟠
- [ ] Popup `Descontento activo` coincide. 🟠
- [ ] Municipal vs departamental coherente. 🟡

### B-color · Bivariado `biv_class` = `{codcan}|{bin}` — color=ganador, alpha=respaldo
Por candidato: alpha **alto** (≥30% padrón, 0.92) · **medio** (20–30%, 0.6) · **bajo** (<20%, 0.32).
- [ ] El **color** identifica al ganador (mismos colores que dot-density/small multiples). 🔴
- [ ] La **intensidad** (transparencia) crece con el respaldo sobre padrón. 🟠
- [ ] ⚠️ **Leyenda de 39 entradas** (13 cand × 3 bins) → ¿se vuelve ilegible? Anota si hay que
      colapsarla o reemplazarla por una matriz 3×3. **Punto clave de feedback.** 🟠
- [ ] Zonas claras (alpha bajo) = ganador con poco respaldo real → refuerza el mensaje. 🟡
- [ ] Municipal vs departamental: ¿`biv_class` existe a nivel depto? si sale todo gris
      "otro/sin dato" en deptos, falta precomputarlo. 🔴

### C′ · Dot-density `votos_c1..c13` — 1 punto = 2.000 votos
Color por candidato (paleta de `candidatos.ts`); densidad fija (no escala con zoom).
- [ ] Cada punto = 2.000 votos; zonas pobladas se ven densas, rurales casi vacías. 🟠
- [ ] Colores de candidato **consistentes** con bivariado y small multiples. 🔴
- [ ] ⚠️ A nivel **departamento** los polígonos son enormes → ¿la nube de puntos satura?
      ¿conviene dot-density solo en municipios? Anota tu impresión. 🟠
- [ ] La densidad NO cambia al hacer zoom (referenceScale fijo) — confirmar. 🟡
- [ ] Leyenda de 13 colores legible. 🟡

### E (LISA) · Clusters `lisa_abst` — Local Moran (convención GeoDa)
HH rojo `#d7191c` · LL azul `#2c7bb6` · HL naranja · LH azul claro · ns gris.
- [ ] HH (rojo) = clústeres de **alta** abstención agrupada; LL (azul) = baja agrupada. 🔴
- [ ] La mayoría del territorio "no significativo" (gris) es **normal**; solo resaltan clusters. 🟠
- [ ] Coherencia con Moran's I = 0.748: deben verse **clusters claros**, no ruido aleatorio. 🔴
- [ ] HL/LH (atípicos) son pocos y aislados. 🟡
- [ ] ⚠️ A nivel **departamento**: LISA se calculó con vecindad municipal. ¿Tiene sentido
      mostrarlo en deptos o debería deshabilitarse? **Decisión de diseño — opina.** 🟠

### E (Gi*) · Hotspots `gi_abst` — Getis-Ord Gi*
hot99 rojo fuerte · hot95 naranja · cold95 azul claro · cold99 azul fuerte · ns gris.
- [ ] Hotspots (rojos) = focos de alta abstención; coldspots (azules) = baja. 🔴
- [ ] Los hotspots deben **coincidir aproximadamente** con los clusters HH de LISA. 🟠
- [ ] Gradiente de confianza 95%/99% visible. 🟡
- [ ] Misma duda muni vs depto que LISA. 🟠

### E′ · Residuos OLS `residuo_abst` — divergente azul–gris–rojo, centrado en 0
Cortes: `≪ predicho (−)` · `−10 a −3` · `≈ predicho` (gris) · `+3 a +10` · `≫ predicho (+)`.
- [ ] Centro gris = abstención bien explicada por tamaño+fragmentación. 🟠
- [ ] Rojo = **más** abstención de la esperada; azul = **menos**. 🔴
- [ ] Como R²=0.017 (modelo casi no explica), deben verse **muchos residuos grandes**
      (mucho azul/rojo, poco gris) → refuerza "falta covariables". 🟠
- [ ] El patrón de residuos sigue **agrupado** (ρ≈0.89) → no es ruido blanco. 🟠
- [ ] Municipal vs departamental coherente. 🟡

---

## 3. Páginas dedicadas (links en el panel)

### `cartograma.html` (C) — área ∝ votantes
- [ ] Carga sin error de consola. 🔴
- [ ] Los municipios/deptos grandes en votantes se **agrandan**; los despoblados se encogen. 🟠
- [ ] Se entiende el contraste contra el "mar de color" del mapa normal. 🟠
- [ ] Leyenda/título explican la deformación. 🟡

### `smallmultiples.html` (F) — % por candidato
- [ ] Una mini-matriz de mapas, **uno por candidato**, con su color. 🟠
- [ ] Escala/cortes **comparables** entre paneles (mismo dominio) para poder comparar. 🔴
- [ ] Colores consistentes con bivariado/dot-density. 🟠
- [ ] Etiqueta de cada panel = apellido del candidato. 🟡

### `rankings.html` — fichas/tops
- [ ] Carga `rankings.json` y muestra: **mayor abstención**, **carreras reñidas**, **sorpresas**. 🟠
- [ ] Los nombres y % coinciden con lo que ves en el mapa al clicar esos municipios. 🔴
- [ ] `dpto_nombre` aparece como `—` (sin nombre de depto) — confirmar que es esperado. 🟡
- [ ] Top de abstención empieza por municipios chicos (CACAHUAL 84.5%, etc.). 🟡

---

## 4. Validaciones cruzadas dato↔mapa (anti-error)
- [ ] Clic en un municipio **rojo** del mapa "Abstención > ganador" → en el popup
      `Abstención > % ganador`. (consistencia binario ↔ popup) 🔴
- [ ] Clic en un municipio **azul fuerte** de Competitividad → popup `Margen < 5%`. 🔴
- [ ] Suma de mensajes: el nacional debe rondar **De la Espriella 43.7% / Cepeda 40.9%**
      (válidos) — clic en municipios grandes para sentir el patrón. 🟠
- [ ] Cambiar muni↔depto **no cambia** los nombres de candidatos ni sus colores. 🟠

---

## 5. Plantilla de feedback (cópiame esto rellenado)

```
MAPA: <A/B/D/.../página>
NIVEL: municipio | departamento
SEVERIDAD: 🔴/🟠/🟡
QUÉ VEO:
QUÉ ESPERABA:
CAPTURA/municipio de ejemplo:
```

> Sugerencia: valida **en este orden** — primero las transversales (sección 1), luego
> mapa A→E′, luego las 3 páginas. Repórtame por bloque y vamos corrigiendo antes de
> pasar al story map.
