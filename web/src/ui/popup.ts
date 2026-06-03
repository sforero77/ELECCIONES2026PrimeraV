import PopupTemplate from "@arcgis/core/PopupTemplate.js";
import CustomContent from "@arcgis/core/popup/content/CustomContent.js";
import { CANDIDATOS } from "../data/candidatos";

const num = (places = 0) => ({ digitSeparator: true, places });

// Gráficas del popup (3 secciones, todo con createElement/textContent → sin innerHTML):
//   1) participación vs abstención (sobre el censo)
//   2) bloques izq/centro/der/blanco/nulo (sobre el universo de votos)
//   3) top-5 candidatos (% sobre válidos), coloreados por identidad del candidato.
function el(tag: string, css?: string, text?: string): HTMLElement {
  const e = document.createElement(tag);
  if (css) e.style.cssText = css;
  if (text != null) e.textContent = text;
  return e;
}
function rotulo(txt: string): HTMLElement {
  return el("div", "font-family:var(--font-mono,ui-monospace,monospace);font-size:9.5px;letter-spacing:.08em;text-transform:uppercase;color:#8b94a3;margin:12px 0 6px;", txt);
}
// barra apilada con su leyenda; cada segmento {label, val(0..1), color}
function barraApilada(segs: { label: string; val: number; color: string }[]): HTMLElement {
  const wrap = el("div");
  const bar = el("div", "display:flex;height:14px;border-radius:7px;overflow:hidden;background:rgba(140,140,160,.15);");
  const leg = el("div", "display:flex;flex-wrap:wrap;gap:4px 14px;margin-top:7px;");
  for (const s of segs) {
    if (!(s.val > 0.002)) continue;
    bar.appendChild(el("div", `width:${s.val * 100}%;background:${s.color};`));
    const item = el("div", "display:flex;align-items:center;gap:5px;font-size:11px;color:#aeb6c4;");
    item.append(
      el("span", `width:8px;height:8px;border-radius:2px;flex:0 0 auto;background:${s.color};`),
      el("span", undefined, `${s.label} ${(s.val * 100).toFixed(s.val < 0.1 ? 1 : 0)}%`),
    );
    leg.appendChild(item);
  }
  wrap.append(bar, leg);
  return wrap;
}
function barrasTop5(attrs: Record<string, any>): HTMLElement {
  const cont = el("div");
  const filas = CANDIDATOS
    .map((c) => ({
      apellido: c.apellido, color: c.color,
      votos: Number(attrs[`votos_c${c.codcan}`] ?? 0),
      pct: Number(attrs[`pct_c${c.codcan}_validos`] ?? 0),
    }))
    .filter((f) => f.votos > 0).sort((a, b) => b.votos - a.votos).slice(0, 5);
  if (!filas.length) return el("div", "color:#97a0b0;font-size:12px;", "Sin votos a candidatos.");
  const max = filas[0].pct || 1;
  for (const f of filas) {
    const row = el("div", "display:flex;align-items:center;gap:8px;margin:4px 0;font-size:12px;");
    row.append(
      el("span", "flex:0 0 90px;color:#e6e9ef;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;", f.apellido),
      (() => { const t = el("div", "flex:1;height:10px;background:rgba(140,140,160,.18);border-radius:5px;overflow:hidden;"); t.appendChild(el("div", `height:100%;width:${Math.max(3, (f.pct / max) * 100)}%;background:${f.color};border-radius:5px;`)); return t; })(),
      el("span", "flex:0 0 46px;text-align:right;color:#aeb6c4;font-variant-numeric:tabular-nums;", `${f.pct.toFixed(1)}%`),
    );
    cont.appendChild(row);
  }
  return cont;
}
function graficoPopup(attrs: Record<string, any>): HTMLElement {
  const cont = el("div", "font-family:system-ui,sans-serif;margin:4px 0 8px;");
  const abst = Number(attrs.pct_abstencion ?? 0) / 100;
  cont.append(
    rotulo("Participación vs abstención (sobre censo)"),
    barraApilada([
      { label: "Votó", val: 1 - abst, color: "#2f9e8f" },
      { label: "No votó", val: abst, color: "#b3402f" },
    ]),
    rotulo("Bloques · izq–centro–der (sobre votantes)"),
    barraApilada([
      { label: "Izq", val: Number(attrs.share_izq ?? 0), color: "#d7342a" },
      { label: "Centro", val: Number(attrs.share_centro ?? 0), color: "#9aa0a6" },
      { label: "Der", val: Number(attrs.share_der ?? 0), color: "#2166ac" },
      { label: "Blanco", val: Number(attrs.share_blanco ?? 0), color: "#cfd3da" },
      { label: "Nulo", val: Number(attrs.share_nulo ?? 0), color: "#5b6470" },
    ]),
    rotulo("Top 5 candidatos · % sobre válidos"),
    barrasTop5(attrs),
  );
  return cont;
}

// Popup analítico: interpretación (Arcade) + gráfica top-5 + indicadores + disclaimer.
export function popupAnalisis() {
  return new PopupTemplate({
    title: "{nombre} — {nivel}",
    // Sin la acción "Acercar" por defecto de Esri.
    overwriteActions: true,
    actions: [] as any,
    // Valores interpretativos derivados con Arcade (perfil popup; el SDK los compila).
    expressionInfos: [
      {
        name: "interp_competitividad",
        title: "Competitividad",
        expression:
          "When($feature.margen_pct_validos < 5, 'Carrera muy reñida', " +
          "$feature.margen_pct_validos < 15, 'Competida', " +
          "$feature.margen_pct_validos < 30, 'Cómoda', 'Holgada')",
      },
      {
        name: "interp_abstencion",
        title: "Abstención",
        expression:
          "IIf($feature.abstencion_supera_ganador == 1, " +
          "'la abstención superó al ganador', 'el ganador superó a la abstención')",
      },
      {
        name: "interp_polaridad",
        title: "Polaridad",
        expression:
          "var p = $feature.polarizacion; var l = $feature.lean_lr; " +
          "var dir = IIf(l > 0.05, 'inclina a la derecha', IIf(l < -0.05, 'inclina a la izquierda', 'equilibrado')); " +
          "var niv = IIf(p >= 0.5, 'Muy dividido', IIf(p >= 0.35, 'Dividido', 'Concentrado')); " +
          "return niv + ' · ' + dir;",
      },
      {
        name: "bloques",
        title: "Bloques",
        expression:
          "'Izq ' + Round($feature.share_izq * 100, 1) + '% · Centro ' + " +
          "Round($feature.share_centro * 100, 1) + '% · Der ' + Round($feature.share_der * 100, 1) + " +
          "'% · Blanco ' + Round($feature.share_blanco * 100, 1) + '% · Nulo ' + Round($feature.share_nulo * 100, 1) + '%'",
      },
      {
        name: "escrutinio",
        title: "Escrutinio",
        expression: "Round($feature.pct_mesas, 1) + '% de mesas escrutadas'",
      },
    ],
    content: [
      {
        type: "text",
        text:
          "<b>{ganador_nombre}</b> ganó con <b>{pct_ganador_validos}%</b> de los votos válidos; " +
          "{expression/interp_competitividad} y {expression/interp_abstencion}. " +
          "<br><b>Polarización:</b> {expression/interp_polaridad}. " +
          "<br><span style='color:#97a0b0'>{expression/bloques}</span> " +
          "<br><span style='color:#97a0b0'>{expression/escrutinio}</span>",
      },
      new CustomContent({
        outFields: ["*"],
        creator: (e: any) => graficoPopup((e && e.graphic && e.graphic.attributes) || (e && e.attributes) || {}),
      }),
      {
        type: "fields",
        fieldInfos: [
          // formatea el placeholder {pct_ganador_validos} del texto (sin mostrarlo en la tabla)
          { fieldName: "pct_ganador_validos", format: num(2), visible: false },
          { fieldName: "segundo_nombre", label: "2º lugar" },
          { fieldName: "margen_pct_validos", label: "Margen 1º–2º (válidos)", format: num(2) },
          { fieldName: "pct_abstencion", label: "Abstención (padrón)", format: num(2) },
          { fieldName: "descontento_activo", label: "Descontento activo (votantes)", format: num(2) },
          { fieldName: "polarizacion", label: "Polarización (0–1)", format: num(2) },
          { fieldName: "nec", label: "N.º efectivo de candidatos", format: num(2) },
          { fieldName: "blanco", label: "Voto en blanco", format: num(0) },
          { fieldName: "nulos", label: "Votos nulos", format: num(0) },
          { fieldName: "no_marcados", label: "No marcados", format: num(0) },
          { fieldName: "censo", label: "Censo electoral", format: num(0) },
          { fieldName: "votantes", label: "Votantes", format: num(0) },
        ],
      },
      {
        type: "text",
        text:
          "<span style='font-size:10px;color:#6b7280'>Clasificación ideológica de bloques: " +
          "asignación editorial del equipo (la fuente no expone partido ni ideología).</span>",
      },
    ],
  });
}
