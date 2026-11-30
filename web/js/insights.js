// =====================================================================
//  Página Hallazgos.
//  - Las cifras clave (GET /insights).
//  - El explorador: una pestaña por criterio, el hallazgo en una frase y un
//    gráfico de barras con la tasa de abandono de cada grupo. También como tabla.
//  - "Arma un grupo": combina 4 criterios y mira cuántos se fueron.
//  - Los segmentos de K-Means (GET /segments).
//  Los gráficos son HTML y CSS, sin librerías.
// =====================================================================

import { getInsights, getSegments } from "./api.js";
import { formatMoney, formatNumber, formatPercent, segmentText } from "./labels.js";
import { $, bindTip, h, prefersReducedMotion, segmentColor, tilt, waffle } from "./ui.js";

let insights = null;

// --- Cifras clave -------------------------------------------------------

function showKpis({ kpis }) {
  const tile = (label, value, note) =>
    h(
      "div",
      { class: "card card--default tile-stat" },
      h("span", { class: "tile-label", text: label }),
      h("b", { text: value }),
      h("small", { text: note }),
    );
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
    const bar = h("span", { class: `bar ${group.churn_rate > average ? "up" : "down"}`, style: "width: 0" });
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
      h("td", { class: "r", text: formatNumber(g.customers) }),
      h("td", { class: "r", text: formatNumber(g.churned) }),
      h("td", { class: "r", text: formatPercent(g.churn_rate, 1) }),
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
            h("th", { scope: "col", class: "r", text: "Clientes" }),
            h("th", { scope: "col", class: "r", text: "Se fueron" }),
            h("th", { scope: "col", class: "r", text: "Tasa" }),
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
    .querySelectorAll(".toggle-button")
    .forEach((tab, i) => {
      tab.setAttribute("aria-selected", String(i === index));
      tab.dataset.selected = i === index;
      tab.tabIndex = i === index ? 0 : -1;
      if (i === index) tab.scrollIntoView({ block: "nearest", inline: "nearest" });
    });
  $("#ex-insight").textContent = dimension.insight;
  drawChart(dimension);
  drawTable(dimension);
}

function buildExplorer() {
  const tabs = insights.dimensions.map((dimension, i) =>
    h("button", {
      class: "toggle-button toggle-button--sm",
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
  $("#ex-legend").hidden = false;
  toggle.addEventListener("click", () => {
    const table = $("#ex-table");
    table.hidden = !table.hidden;
    $("#ex-chart").hidden = !table.hidden;
    $("#ex-legend").hidden = !table.hidden;
    toggle.textContent = table.hidden ? "Ver como tabla" : "Ver como gráfico";
    toggle.setAttribute("aria-expanded", String(!table.hidden));
  });
  selectDimension(0);
}

// --- Arma un grupo -------------------------------------------------------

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
    $("#b-waffle").hidden = true;
  } else {
    const rate = churned / customers;
    $("#b-pct").textContent = formatPercent(rate, 1);
    $("#b-count").textContent = `de ${formatNumber(customers)} clientes se fue (${formatNumber(churned)}).`;
    $("#b-bar").style.width = `${rate * 100}%`;
    $("#b-bar-value").textContent = formatPercent(rate, 0);
    $("#b-bar").className = parts.length === 0 ? "avg" : rate > average ? "up" : "down";
    $("#b-waffle").hidden = false;
    waffle($("#b-waffle"), rate, 100);
  }
  $("#b-avg").style.width = `${average * 100}%`;
  $("#b-avg-value").textContent = formatPercent(average, 0);

  $("#b-groups")
    .querySelectorAll(".toggle-button")
    .forEach((chip) => {
      const value = chip.dataset.value === "" ? undefined : chip.dataset.value;
      const selected = chosen[chip.dataset.dimension] === value;
      chip.setAttribute("aria-pressed", String(selected));
      chip.dataset.selected = selected;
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
            class: "toggle-button toggle-button--sm",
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


/**
 * La descripción que escribe el equipo de Modelos viene en una sola línea, separada por ";".
 * Se muestra como lista, sin el abandono observado, que ya está en la tarjeta.
 */
const traits = (description) =>
  segmentText(description)
    .replace(/\.$/, "")
    .split("; ")
    .filter((text) => !text.startsWith("churn "))
    .map((text) => text.charAt(0).toUpperCase() + text.slice(1));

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
    .map((segment) => {
      // Sin color de riesgo: los niveles bajo, medio y alto son de cada cliente, no del grupo.
      const badge = h("span", { class: "chip", text: `${formatPercent(segment.churn_rate, 1)} se fue` });
      const grid = h("div", { class: "waffle" });
      waffle(grid, segment.churn_rate, 100);
      const fact = (label, value) => h("div", {}, h("dt", { text: label }), h("dd", { text: value }));
      const card = h(
        "article",
        { class: "card card--default segment-card", "data-tilt": true, style: `--c: ${segmentColor(segment.id)}` },
        h("div", { class: "segment-head" }, h("h3", {}, h("i", { class: "dot", "aria-hidden": "true" }), segment.name), badge),
        h(
          "div",
          { class: "segment-body" },
          grid,
          h(
            "div",
            { class: "segment-facts" },
            h("p", { class: "segment-cap", text: `${Math.round(segment.churn_rate * 100)} de cada 100 se fueron` }),
            h(
              "dl",
              {},
              fact("Clientes", formatNumber(segment.customers)),
              fact("Del total", formatPercent(segment.share, 1)),
            ),
          ),
          h("ul", { class: "segment-traits" }, traits(segment.description).map((text) => h("li", { text }))),
        ),
      );
      tilt(card, 3);
      return card;
    });
  $("#segments").replaceChildren(...cards);
  $("#segments-section").hidden = false;
  // Si se llegó con insights.html#segments-section, la sección no existía todavía al abrir la página.
  if (location.hash === "#segments-section") {
    await ready;
    $("#segments-section").scrollIntoView();
  }
}

// --- Al abrir la página ---------------------------------------------------------

async function start() {
  try {
    insights = await getInsights();
  } catch (error) {
    const insight = $("#ex-insight");
    insight.className = "alert alert--danger error-box";
    insight.textContent = error.message;
    return;
  }
  showKpis(insights);
  buildExplorer();
  buildBuilder();
}

const ready = start();
buildSegments();
