// Página de rankings/fichas: listas visuales (rank + barra + valor) desde rankings.json.
import { CANDIDATOS } from "./data/candidatos";
interface Fila { [k: string]: string | number; }

const fmt = (v: number, d = 1) =>
  v.toLocaleString("es-CO", { minimumFractionDigits: d, maximumFractionDigits: d });

// Apellido corto del candidato (evita cortar "IVÁN CEPEDA CASTRO" con elipsis).
const apel = (n: any) =>
  CANDIDATOS.find((c) => c.nombre.toUpperCase() === String(n).toUpperCase())?.apellido ?? String(n ?? "");
const grid = document.getElementById("grid")!;

interface Cfg {
  titulo: string;
  sub: string;
  valKey: string;          // campo numérico de la barra/valor
  max: number;             // máximo para normalizar la barra (modo absoluto)
  fmt: (v: number) => string;
  color: string;           // color de la barra
  sec: (f: Fila) => string; // línea secundaria (depto / enfrentamiento / etc.)
  invert?: boolean;        // barra ∝ (valor MÁS chico = barra más llena), normalizada al
                           // rango de la lista. Para "reñidas": el margen es minúsculo
                           // (<1%) y con `max` fijo todas las barras serían invisibles.
}

function el(tag: string, cls?: string, txt?: string): HTMLElement {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (txt != null) e.textContent = txt;
  return e;
}

function ficha(filas: Fila[], cfg: Cfg) {
  const card = el("div", "card");
  card.append(el("h2", undefined, cfg.titulo), el("p", "card-sub", cfg.sub));
  const ol = el("ol", "rk");
  // Modo invertido: normaliza al rango real de la lista para que valores diminutos
  // (margen <1%) se vean. Barra más llena = valor más extremo del ranking (rank 1).
  const vals = filas.map((f) => Number(f[cfg.valKey] ?? 0));
  const lo = Math.min(...vals), hi = Math.max(...vals);
  const ancho = (v: number) => {
    const pct = cfg.invert
      ? (hi > lo ? ((hi - v) / (hi - lo)) * 100 : 100)
      : (v / cfg.max) * 100;
    return Math.max(6, Math.min(100, pct));
  };
  filas.forEach((f, i) => {
    const li = el("li");
    const main = el("div", "rk-main");
    const nombre = String(f.nombre ?? "—");
    const sec = cfg.sec(f);
    const nomEl = el("span", "rk-nom", nombre);
    nomEl.title = nombre;        // tooltip: nombre completo si se trunca con elipsis
    const depEl = el("span", "rk-dep", sec);
    depEl.title = sec;
    main.append(nomEl, depEl);
    const v = Number(f[cfg.valKey] ?? 0);
    const barWrap = el("div", "rk-bar");
    const bar = el("i");
    bar.style.width = `${ancho(v)}%`;
    bar.style.background = cfg.color;
    barWrap.appendChild(bar);
    li.append(el("span", "rk-n", String(i + 1)), main, barWrap, el("span", "rk-val", cfg.fmt(v)));
    ol.appendChild(li);
  });
  card.appendChild(ol);
  grid.appendChild(card);
}

async function init() {
  const d = await (await fetch("/data/rankings.json")).json();
  const dep = (f: Fila) => String(f.dpto_nombre ?? "—");

  ficha(d.mayor_abstencion, {
    titulo: "Mayor abstención", sub: "Municipios donde menos gente fue a votar",
    valKey: "pct_abstencion", max: 90, fmt: (v) => fmt(v, 1) + "%", color: "#b30000",
    sec: (f) => `${dep(f)} · ganó ${apel(f.ganador_nombre)}`,
  });
  ficha(d.mas_renidos, {
    titulo: "Carreras más reñidas", sub: "Menor margen 1º–2º · barra llena = más reñido",
    valKey: "margen_pct_validos", max: 5, fmt: (v) => fmt(v, 2) + "%", color: "#08519c",
    invert: true,
    sec: (f) => `${apel(f.ganador_nombre)} vs ${apel(f.segundo_nombre)}`,
  });
  ficha(d.mas_polarizados, {
    titulo: "Más polarizados", sub: "Electorado más dividido (índice de Rae, universo de votos)",
    valKey: "polarizacion", max: 0.7, fmt: (v) => fmt(v, 2), color: "#756bb1",
    sec: (f) => `Izq ${Math.round(Number(f.share_izq) * 100)}% · Der ${Math.round(Number(f.share_der) * 100)}%`,
  });
  ficha(d.mas_dominados, {
    titulo: "Hegemónicos (un candidato arrasa)", sub: "Donde los dos punteros se llevan casi todo (top-2)",
    valKey: "top2_share", max: 1, fmt: (v) => Math.round(v * 100) + "%", color: "#f5b342",
    sec: (f) => `${apel(f.ganador_nombre)} vs ${apel(f.segundo_nombre)}`,
  });
  ficha(d.mas_fragmentados, {
    titulo: "Más fragmentados", sub: "Voto más repartido entre candidatos (entropía)",
    valKey: "entropia", max: 0.7, fmt: (v) => fmt(v, 2), color: "#31a354",
    sec: (f) => `N.º efectivo ${fmt(Number(f.nec), 1)} · ganó ${f.ganador_nombre}`,
  });
  ficha(d.sorpresas, {
    titulo: `Sorpresas (${d.meta.n_sorpresas})`, sub: "Municipios donde ganó otro candidato que en su departamento",
    valKey: "pct_ganador_validos", max: 80, fmt: (v) => fmt(v, 1) + "%", color: "#828a96",
    sec: (f) => `${dep(f)} · ganó ${apel(f.ganador_nombre)}`,
  });

  const rawNota = String(d.meta?.clasificacion_ideologica
    ?? "Asignación ideológica editorial del equipo; la fuente no expone partido ni ideología.");
  // Quita el identificador interno (BLOQUE_V1 / BLOQUE_VI) y lo enmarca como nota editorial.
  const limpio = rawNota.replace(/^\s*BLOQUE[_ ]?V?[I1]?\s*[—–-]\s*/i, "");
  const nota = el("p", "nota", "⚠ Nota editorial — " + limpio);
  grid.appendChild(nota);
}
void init();
