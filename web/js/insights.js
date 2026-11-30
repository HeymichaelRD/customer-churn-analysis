// =====================================================================
//  Página Hallazgos.
//  - Las cifras clave (GET /insights).
//  - El explorador: una pestaña por criterio, el hallazgo en una frase y un
//    gráfico de barras con la tasa de abandono de cada grupo. También como tabla.
//  - "Arma un segmento": combina 4 criterios y mira cuántos se fueron.
//  - Los segmentos de K-Means (GET /segments).
//  Los gráficos son HTML y CSS, sin librerías.
// =====================================================================

import { getInsights, getSegments } from "./api.js";
import { formatMoney, formatNumber, formatPercent } from "./labels.js";
import { $, bindTip, h, prefersReducedMotion } from "./ui.js";

let insights = null;

// --- Cifras clave -------------------------------------------------------

function showKpis({ kpis }) {
  const tile = (label, value, note) =>
    h("div", { class: "tile-stat" }, h("span", { text: label }), h("b", { text: value }), h("small", { text: note }));
  $("#kpis").replaceChildren(
    tile("Clientes", formatNumber(kpis.customers), "en el dataset"),
    tile("Tasa de abandono", formatPercent(kpis.churn_rate, 1), `${formatNumber(kpis.churned)} clientes se fueron`),
    tile(
      "Ingreso mensual perdido",
      formatMoney(kpis.monthly_revenue_lost, 0),
      `${formatPercent(kpis.lost_share, 1)} de lo que factura la empresa`,
    ),
  );
}

// --- Explorador -----------------------------------------------------------

/** El máximo del eje: la tasa más alta, redondeada hacia arriba a la decena (mínimo 10%). */
function axisMax(groups, average) {
  const top = Math.max(average, ...groups.map((g) => g.churn_rate));
  return Math.max(0.1, Math.ceil(top * 10) / 10);
}

const pct = (value, max) => `${(value / max) * 100}%`;

function drawChart(dimension) {
  const { groups } = dimension;
  const average = insights.kpis.churn_rate;
  const max = axisMax(groups, average);
  const ticks = Array.from({ length: Math.round(max * 10) + 1 }, (_, i) => i / 10);

  const plot = h(
    "div",
    { class: "plot-layer", style: `grid-row: 1 / ${groups.length + 1}`, "aria-hidden": "true" },
    ticks.map((t) => h("span", { class: `gridline${t === 0 ? " base" : ""}`, style: `left: ${pct(t, max)}` })),
    h("span", { class: "avg-line", style: `left: ${pct(average, max)}` }),
    h("span", { class: "avg-label", style: `left: ${pct(average, max)}`, text: `Promedio ${formatPercent(average, 1)}` }),
  );

  // Cada grupo va en su fila del grid; la capa de líneas ocupa todas las filas de la columna 2.
  const rows = groups.flatMap((group, i) => {
    const row = `grid-row: ${i + 1}`;
    const bar = h("span", { class: "bar", style: "width: 0" });
    const track = h(
      "div",
      {
        class: "bar-track",
        style: row,
        tabindex: "0",
        "aria-label": `${group.label}: ${formatPercent(group.churn_rate, 1)} se fue, de ${formatNumber(group.customers)} clientes`,
      },
      bar,
      h("span", { class: "bar-value", text: formatPercent(group.churn_rate, 1) }),
    );
    bindTip(track, () => [
      h("b", { text: group.label }),
      h("span", { text: `${formatPercent(group.churn_rate, 1)} se fue` }),
      h("span", { text: `${formatNumber(group.churned)} de ${formatNumber(group.customers)} clientes` }),
    ]);
    // La barra crece desde 0 (o aparece ya hecha si se pidieron menos animaciones)
    const width = pct(group.churn_rate, max);
    if (prefersReducedMotion) bar.style.width = width;
    else requestAnimationFrame(() => requestAnimationFrame(() => (bar.style.width = width)));
    return [
      h(
        "div",
        { class: "bar-label", style: row },
        h("span", { text: group.label }),
        h("small", { text: `${formatNumber(group.customers)} clientes` }),
      ),
      track,
    ];
  });

  const axis = h(
    "div",
    { class: "axis", style: `grid-row: ${groups.length + 1}`, "aria-hidden": "true" },
    ticks.map((t) => h("span", { style: `left: ${pct(t, max)}`, text: formatPercent(t, 0) })),
  );

  $("#ex-chart").replaceChildren(plot, ...rows, axis);
}

function drawTable(dimension) {
  const rows = dimension.groups.map((g) =>
    h(
      "tr",
      {},
      h("td", { text: g.label }),
      h("td", { class: "num", text: formatNumber(g.customers) }),
      h("td", { class: "num", text: formatNumber(g.churned) }),
      h("td", { class: "num", text: formatPercent(g.churn_rate, 1) }),
    ),
  );
  $("#ex-table").replaceChildren(
    h(
      "div",
      { class: "table-scroll" },
      h(
        "table",
        {},
        h("caption", { class: "sr-only", text: `Tasa de abandono por ${dimension.label.toLowerCase()}` }),
        h(
          "thead",
          {},
          h(
            "tr",
            {},
            h("th", { scope: "col", text: dimension.label }),
            h("th", { scope: "col", class: "num", text: "Clientes" }),
            h("th", { scope: "col", class: "num", text: "Se fueron" }),
            h("th", { scope: "col", class: "num", text: "Tasa" }),
          ),
        ),
        h("tbody", {}, rows),
      ),
    ),
  );
}

function selectDimension(index) {
  const dimension = insights.dimensions[index];
  $("#ex-tabs")
    .querySelectorAll(".tab")
    .forEach((tab, i) => {
      tab.setAttribute("aria-selected", String(i === index));
      tab.tabIndex = i === index ? 0 : -1;
    });
  $("#ex-insight").textContent = dimension.insight;
  drawChart(dimension);
  drawTable(dimension);
}

function buildExplorer() {
  const tabs = insights.dimensions.map((dimension, i) =>
    h("button", {
      class: "tab",
      type: "button",
      role: "tab",
      "aria-controls": "ex-chart",
      text: dimension.label,
      onclick: () => selectDimension(i),
    }),
  );
  // Flechas del teclado para cambiar de pestaña
  $("#ex-tabs").addEventListener("keydown", (event) => {
    const current = tabs.findIndex((tab) => tab.getAttribute("aria-selected") === "true");
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    const next = (current + step + tabs.length) % tabs.length;
    selectDimension(next);
    tabs[next].focus();
  });
  $("#ex-tabs").replaceChildren(...tabs);
  $("#ex-chart").setAttribute("role", "tabpanel");

  const toggle = $("#ex-toggle");
  toggle.hidden = false;
  toggle.addEventListener("click", () => {
    const table = $("#ex-table");
    table.hidden = !table.hidden;
    $("#ex-chart").hidden = !table.hidden;
    toggle.textContent = table.hidden ? "Ver como tabla" : "Ver como gráfico";
    toggle.setAttribute("aria-expanded", String(!table.hidden));
  });
  $("#ex-foot").textContent = `Tasa de abandono de cada grupo. La línea es el promedio de los ${formatNumber(insights.kpis.customers)} clientes.`;
  selectDimension(0);
}

// --- Arma un segmento -------------------------------------------------------

const chosen = {}; // { Contract: "Month-to-month", ... }; sin la clave = "Todos"

function updateBuilder() {
  const { dimensions, rows } = insights.builder;
  let customers = 0;
  let churned = 0;
  for (const row of rows) {
    const matches = dimensions.every((d, i) => !(d.id in chosen) || row[i] === chosen[d.id]);
    if (matches) {
      customers += row[dimensions.length];
      churned += row[dimensions.length + 1];
    }
  }

  const average = insights.kpis.churn_rate;
  const parts = dimensions
    .filter((d) => d.id in chosen)
    .map((d) => d.options.find((o) => o.value === chosen[d.id]).label);
  $("#b-desc").textContent = parts.length ? parts.join(" · ") : "Todos los clientes";

  if (customers === 0) {
    $("#b-pct").textContent = "—";
    $("#b-count").textContent = "No hay clientes con esa combinación.";
    $("#b-bar").style.width = "0";
    $("#b-bar-value").textContent = "—";
  } else {
    const rate = churned / customers;
    $("#b-pct").textContent = formatPercent(rate, 1);
    $("#b-count").textContent = `de ${formatNumber(customers)} clientes se fue (${formatNumber(churned)}).`;
    $("#b-bar").style.width = `${rate * 100}%`;
    $("#b-bar-value").textContent = formatPercent(rate, 0);
  }
  $("#b-avg").style.width = `${average * 100}%`;
  $("#b-avg-value").textContent = formatPercent(average, 0);

  $("#b-groups")
    .querySelectorAll(".chip")
    .forEach((chip) => {
      const value = chip.dataset.value === "" ? undefined : chip.dataset.value;
      chip.setAttribute("aria-pressed", String(chosen[chip.dataset.dimension] === value));
    });
}

function buildBuilder() {
  const groups = insights.builder.dimensions.map((dimension) => {
    const options = [{ value: "", label: "Todos" }, ...dimension.options];
    return h(
      "div",
      { class: "chip-group", role: "group", "aria-label": dimension.label },
      h("span", { text: dimension.label }),
      h(
        "div",
        { class: "chip-row" },
        options.map((option) =>
          h("button", {
            class: "chip",
            type: "button",
            "data-dimension": dimension.id,
            "data-value": option.value,
            text: option.label,
            onclick: () => {
              if (option.value === "") delete chosen[dimension.id];
              else chosen[dimension.id] = option.value;
              updateBuilder();
            },
          }),
        ),
      ),
    );
  });
  $("#b-groups").replaceChildren(...groups);
  $("#b-reset").addEventListener("click", () => {
    for (const key of Object.keys(chosen)) delete chosen[key];
    updateBuilder();
  });
  $("#builder").hidden = false;
  updateBuilder();
}

// --- Segmentos de K-Means --------------------------------------------------

const riskOf = (rate) => (rate >= 0.4 ? "high" : rate >= 0.2 ? "medium" : "low");

async function buildSegments() {
  let body;
  try {
    body = await getSegments();
  } catch {
    return;
  }
  if (!body.segments.length) return;

  $("#segments-title").textContent = `${body.segments.length} grupos de clientes, según K-Means.`;
  $("#segments-note").textContent =
    "Grupos de clientes parecidos en antigüedad, cargo mensual, tipo de contrato y tipo de internet. " +
    "El abandono no se usó para formarlos: se compara después.";
  const cards = [...body.segments]
    .sort((a, b) => b.churn_rate - a.churn_rate)
    .map((segment) =>
      h(
        "article",
        { class: "segment-card" },
        h("h3", { text: segment.name }),
        h("p", { text: segment.description }),
        h(
          "dl",
          {},
          h("div", {}, h("dt", { text: "Clientes" }), h("dd", { text: formatNumber(segment.customers) })),
          h("div", {}, h("dt", { text: "Se fue" }), h("dd", { text: formatPercent(segment.churn_rate, 1) })),
        ),
        h(
          "span",
          { class: "seg-bar", "data-risk": riskOf(segment.churn_rate), "aria-hidden": "true" },
          h("i", { style: `width: ${segment.churn_rate * 100}%` }),
        ),
        h("small", { class: "caption", text: `${formatPercent(segment.share, 1)} de los clientes` }),
      ),
    );
  $("#segments").replaceChildren(...cards);
  $("#segments-section").hidden = false;
}

// --- Al abrir la página ---------------------------------------------------------

async function start() {
  try {
    insights = await getInsights();
  } catch (error) {
    $("#ex-insight").textContent = error.message;
    return;
  }
  showKpis(insights);
  buildExplorer();
  buildBuilder();
}

start();
buildSegments();
