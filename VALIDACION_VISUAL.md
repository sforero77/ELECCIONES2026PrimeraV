# Guía de validación VISUAL — Web Elecciones 2026

Checklist para validar **forma** (no fondo: los datos ya están validados): simbología,
visualización, mensajes/copys, diseño, interpretación y vista del mapa. Objetivo: verificar
**coherencia** y detectar **oportunidades de mejora** de visualización y de mensajes.

**Cómo usar:** recorre cada bloque en `http://localhost:5174/`, marca lo que esté bien (✓) y anota
lo que falle o se pueda mejorar. Para cada hallazgo, clasifícalo:
- 🔴 **Incoherente / engañoso** (el mapa o el texto dicen algo que no es, o se contradicen)
- 🟠 **Mejorable** (se entiende, pero hay una forma más clara/bonita/diciente)
- 🟡 **Pulido** (microcopy, alineación, color, espaciado)
- 💡 **Idea** (oportunidad de mejora que se te ocurra)

Plantilla de reporte al final.

---

## 0. Principios contra los que validar (la vara)

Antes de mirar, ten presente estos criterios. Cada elemento debería cumplirlos:
1. **Una persona NO técnica entiende el mapa en <10 s** (sin saber qué es "LISA", "Gi*", "Rae").
2. **Color = significado coherente** (mismo color = misma idea en toda la app; nada engaña).
3. **El mensaje lleva a un insight**, no solo describe ("qué muestra" dice algo, no "es un mapa de X").
4. **La forma sirve al fondo** (la simbología resalta el patrón real, no lo aplana ni lo infla).
5. **Consistencia** de tipografía, espaciado, tono y acento en toda la app.
6. **Jerarquía visual**: lo importante pesa más; lo secundario recede.

---

## 1. Transversales (aplican a todo el visor)

### 1.1 Diseño / layout
- [ ] Panel izquierdo, panel de lectura (sup. der.), leyenda (inf. der.), widgets (der.) y escala
      (inf. izq.) **no se solapan** entre sí ni tapan el mapa relevante.
- [ ] La **jerarquía** del panel izquierdo es clara: marca → buscador → preguntas → nivel → stat → vistas.
- [ ] El **acento ámbar** se usa con moderación (activos, números clave, categorías) y no satura.
- [ ] El **glassmorphism** es legible sobre cualquier zona del mapa (texto no se pierde sobre zonas claras).
- [ ] Tipografía coherente: Bricolage (títulos), Geist (cuerpo), Geist Mono (datos/labels).
- [ ] Animación de entrada de paneles fluida; nada "salta".

### 1.2 Vista del mapa / basemap
- [ ] El **basemap oscuro de Esri** no compite con la coropleta (los colores temáticos mandan).
- [ ] Las **etiquetas** del basemap (ciudades, países) ayudan sin estorbar la lectura del dato.
- [ ] El **efecto de profundidad** (sombra) se ve elegante, no exagerado ni sucio en los bordes.
- [ ] Al **pasar el cursor** sobre un municipio, se resalta (hover). ¿Aporta o distrae?
- [ ] Atribución: dice "OpenStreetMap/CARTO… Esri" de forma coherente (usamos basemap Esri).

### 1.3 Selector por preguntas
- [ ] Las 4 preguntas (¿Quién ganó?, ¿Dónde no votaron?, ¿Qué tan dividido?, ¿Patrones regionales?)
      **agrupan bien** los mapas y son las preguntas que de verdad importan.
- [ ] Los nombres de botón son claros para alguien no técnico.
- [ ] El botón activo se distingue; el cambio de mapa es instantáneo.
- [ ] En LISA/Gi*/Residuos, "Departamentos" se deshabilita (gris) — ¿se entiende por qué?

### 1.4 Panel de lectura (sup. der., cambia con la selección)
- [ ] Al cambiar de mapa, **cambian** la pregunta, el título, "Cómo se lee" y "Qué muestra".
- [ ] **"Cómo se lee"**: ¿explica el método sin jerga? ¿alguien lo entendería?
- [ ] **"Qué muestra" (insight)**: ¿dice un hallazgo concreto y memorable, o es genérico?
- [ ] ¿El insight es **coherente** con lo que ves en el mapa en ese momento?

### 1.5 Buscador
- [ ] Buscar "Soacha"/"Medellín" → solo resultados **de Colombia** (no Filipinas/España).
- [ ] Al seleccionar, vuela al municipio y abre su popup.

### 1.6 Popup (clic en municipio)
- [ ] Título "{municipio} — {nivel}" correcto.
- [ ] La **interpretación Arcade** (1ª línea) se lee natural y es cierta para ese municipio.
- [ ] **Gráfica 1 — Participación vs abstención**: la barra cuadra (votó + no votó = 100%).
- [ ] **Gráfica 2 — Bloques izq/centro/der/blanco/nulo**: colores coherentes (izq rojo, der azul) y suman 100%.
- [ ] **Gráfica 3 — Top-5 candidatos**: colores = identidad del candidato; el líder coincide con el ganador.
- [ ] Cifras formateadas (2 decimales, separador de miles, coma decimal).
- [ ] Disclaimer de clasificación ideológica visible.
- [ ] A nivel **departamento**: el popup sigue teniendo sentido (nombre del depto correcto).

### 1.7 Widgets
- [ ] Zoom, home, fullscreen y "capas" funcionan; se ven como iconos pequeños y ordenados.
- [ ] El botón "capas" abre la lista de capas.

---

## 2. Mapa por mapa (simbología + mensaje + interpretación)

Para **cada** mapa valida: (a) la simbología resalta el patrón real, (b) la leyenda es legible y
coherente, (c) "cómo se lee" + "qué muestra" son correctos y dicientes, (d) los colores no engañan.

### ¿Quién ganó y por cuánto?
- [ ] **Ganador × respaldo (bivariado)** — color = candidato, intensidad = respaldo. ¿Se entiende que
      pálido = ganó con poco apoyo? ¿La leyenda (6 entradas) es clara?
- [ ] **Competitividad** — divergente azul→rojo. ¿Confunde que el azul no sea "negativo" sino "reñido"?

### ¿Dónde no votaron?
- [ ] **Abstención** — secuencial; oscuro = más abstención. ¿Discrimina bien (no todo oscuro)?
- [ ] **Abstención > ganador** — binario rojo/verde. ¿El mensaje del "tercer competidor" es claro?
- [ ] **Ganador (con abstención)** — rojo (abst gana) + azul/naranja (candidato). ¿Es contundente?
- [ ] **Dot-density** — 1 punto = 2.000 votos. ¿Se ve "dónde está la gente"? ¿La leyenda (4 candidatos) basta?

### ¿Qué tan dividido está el voto?
- [ ] **Polarización** — morado, Rae sobre el universo. ¿"Más oscuro = más dividido" se entiende?
- [ ] **Izquierda ↔ Derecha** — divergente, izq=ROJO, der=AZUL. ¿Coincide con el mapa de ganador?
- [ ] **Fragmentación** — entropía. ¿Se distingue de polarización en el mensaje?
- [ ] **Calidad del voto** — descontento activo. ¿Se entiende que es voto blanco/nulo, no abstención?

### ¿Hay patrones regionales?
- [ ] **Clusters LISA** — HH rojo / LL azul / "ns" recede. ¿Los clusters resaltan sobre el "ns" oscuro?
- [ ] **Hotspots Gi*** — focos calientes/fríos. ¿Coinciden con los clusters HH/LL de LISA?
- [ ] **Residuos OLS** — extremos vívidos, "≈ predicho" recede. ¿Se entiende "lo que el modelo no explica"?
- [ ] ¿Las leyendas de estos 3 usan palabras humanas (no solo "HH", "hot99")?

### Transversal de simbología
- [ ] ¿Algún color se **repite con significados distintos** y podría confundir? (ej. rojo = abstención
      en unos mapas y = derecha/alta-abstención en otros). ¿Es un problema o se entiende por contexto?
- [ ] ¿Todas las coropletas **resaltan** sobre el basemap oscuro (ninguna se ve apagada)?
- [ ] ¿El nivel **Departamentos** se ve bien en los mapas que lo soportan?

---

## 3. Modos de visualización (páginas dedicadas)

### Burbujas (`/cartograma.html`) — "¿dónde está el voto?"
- [ ] Las burbujas (tamaño = votantes) hacen evidente dónde se concentra el voto (Bogotá/Medellín/Cali).
- [ ] El color (ganador incl. abstención) cuenta la historia: mucho rojo = abstención gana.
- [ ] La leyenda explica tamaño (votantes) y color (bloque más grande).
- [ ] El popup de cada burbuja es claro.
- [ ] ¿Se entiende mejor que el cartograma de área anterior?

### Apoyo por candidato (`/smallmultiples.html`)
- [ ] El encabezado explica **cómo leer** (mismo rango, más intenso = más apoyo, % nacional).
- [ ] El **% nacional** junto a cada nombre hace que cada panel diga algo de primerazo.
- [ ] Orden por votación nacional (los que pesan, primero).
- [ ] Cada mini-mapa en el color del candidato; la geografía de su apoyo es legible.
- [ ] La escala compartida arriba ayuda a comparar.

### Rankings (`/rankings.html`)
- [ ] Las **fichas con barra** se leen fácil (ranking + nombre + depto + barra + valor).
- [ ] Cada ranking tiene título + subtítulo que explican qué es.
- [ ] Los 6 rankings (abstención, reñidas, polarizados, bipartidistas, fragmentados, sorpresas) aportan.
- [ ] Disclaimer ideológico visible.

### Navegación entre modos
- [ ] Las 3 tarjetas "Otros modos de ver" son **visibles** y se entiende a dónde llevan.
- [ ] Desde cada página dedicada hay forma clara de **volver** al visor.

---

## 4. Mensajes e interpretación (el relato)

- [ ] **Balance del relato**: ¿todo apunta solo a la abstención, o cada mapa aporta su propio insight?
- [ ] **Tono**: consistente (ni demasiado técnico ni demasiado coloquial) en títulos, insights y popups.
- [ ] **Honestidad**: los disclaimers (clasificación ideológica editorial) están donde deben.
- [ ] **El stat "hero"** (73,5% abstención > ganador) — ¿sigue siendo el mensaje central correcto?
- [ ] ¿Hay alguna afirmación que **prometa más de lo que el dato dice** (causalidad, etc.)?
- [ ] ¿Falta algún mensaje/insight que los datos permiten y sería potente?

---

## 5. Oportunidades de mejora (anota libremente 💡)

- [ ] ¿Qué mapa es el **más confuso** y por qué?
- [ ] ¿Qué mapa es el **más potente** y deberíamos destacar más?
- [ ] ¿Hay un **orden** mejor de las preguntas/mapas para contar la historia?
- [ ] ¿Algún color/paleta que cambiarías?
- [ ] ¿Algún texto que reescribirías?
- [ ] ¿Qué feature del SDK (charts, swipe/comparar, bookmarks de regiones, animación) sumaría?

---

## Plantilla de reporte (cópiame esto rellenado)

```
ELEMENTO: <mapa / panel / popup / página / copy>
SEVERIDAD: 🔴 / 🟠 / 🟡 / 💡
QUÉ VEO:
QUÉ ESPERABA / CÓMO MEJORARLO:
EJEMPLO (municipio / mapa concreto):
```
