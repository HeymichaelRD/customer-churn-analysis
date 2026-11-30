// =====================================================================
//  Página Por lotes: predice todos los clientes de un CSV.
//  - Se elige o se suelta un archivo (o se usa el dataset completo) y se
//    envía a POST /predict/batch.
//  - Muestra 4 cifras, una barra con los clientes por nivel de riesgo y la
//    tabla ordenada por riesgo, con filtros, buscador y descarga en CSV.
//  - Cada fila abre al cliente en Predecir (predict.html#cliente=...).
// =====================================================================

import { getSegments, predictBatch, predictDataset } from "./api.js";
import { makeMeter, makeSegmented, makeSelect } from "./heroui.js";
import { RISK_LEVELS, formatMoney, formatNumber, formatPercent } from "./labels.js";
import { $, bindTip, h, icon, prefersReducedMotion, saveFile, segmentTag, setBadge, toast, tween } from "./ui.js";

const MAX_BYTES = 5 * 1024 * 1024;
const PAGE_SIZE = 50;
const DATASET_SOURCE = "Dataset completo"; // el "source" que responde la API con ?source=dataset

// Marca UTF-8 al principio del archivo: sin ella, Excel muestra mal las tildes.
const BOM = "\uFEFF";

// Plantilla: los 12 campos del contrato, más customerID (opcional) y un cliente de ejemplo.
const TEMPLATE =
  "customerID,gender,SeniorCitizen,Partner,Dependents,tenure,InternetService,Contract,PaperlessBilling," +
  "PaymentMethod,MonthlyCharges,SecuritySupportCount,StreamingServicesCount\n" +
  "CLIENTE-001,Female,0,Yes,No,12,Fiber optic,Month-to-month,Yes,Electronic check,89.10,2,1\n";

let data = null; // la respuesta de la API
let level = "all"; // filtro por nivel de riesgo
let segment = ""; // filtro por segmento; "" = todos
let query = ""; // texto del buscador
let shown = PAGE_SIZE; // filas visibles

// El color de cada segmento sale de su id, que está en GET /segments.
let segmentIds = new Map();
const segmentsReady = getSegments()
  .then((body) => (segmentIds = new Map(body.segments.map((s) => [s.name, s.id]))))
  .catch(() => {}); // sin los ids, los segmentos salen en gris

// --- Enviar el archivo ---------------------------------------------------

let stopProgress = () => {};

function setBusy(text) {
  const busy = text !== null;
  $("#progress").hidden = !busy;
  for (const id of ["#choose", "#use-dataset"]) $(id).disabled = busy;
  stopProgress();
  if (!busy) return;
  $("#progress-text").textContent = text;
  // No se sabe cuánto falta: la barra avanza hasta 90% y se completa al llegar la respuesta.
  stopProgress = tween(0, 90, 6000, (value) => ($("#progress-bar").style.width = `${value}%`));
}

function showError(message) {
  const box = $("#batch-error");
  box.textContent = message;
  box.hidden = !message;
}

async function run(label, call) {
  showError("");
  setBusy(label);
  try {
    [data] = await Promise.all([call(), segmentsReady]);
  } catch (error) {
    setBusy(null);
    showError(error.message);
    return;
  }
  $("#progress-bar").style.width = "100%";
  setBusy(null);
  level = "all";
  query = "";
  segment = "";
  $("#search").value = "";
  riskFilter.set("all");
  buildSegmentFilter();
  showResults();
  const count = data.summary.predicted;
  toast(count === 1 ? "Listo: 1 cliente analizado." : `Listo: ${formatNumber(count)} clientes analizados.`);
  $("#batch-results").scrollIntoView({ behavior: prefersReducedMotion ? "auto" : "smooth", block: "start" });
}

function sendFile(file) {
  if (!file) return;
  if (!/\.csv$/i.test(file.name)) {
    showError("El archivo debe ser un CSV (.csv).");
    return;
  }
  if (file.size > MAX_BYTES) {
    showError("El archivo pesa más de 5 MB. Divídelo en partes más pequeñas.");
    return;
  }
  run(`Analizando ${file.name}…`, () => predictBatch(file));
}

// --- Resultados -----------------------------------------------------------

function tile(label, value, note) {
  return h(
    "div",
    { class: "card card--default tile-stat" },
    h("span", { class: "tile-label", text: label }),
    h("b", { text: value }),
    h("small", { text: note }),
  );
}

function showSummary() {
  const { summary } = data;
  // Con el dataset, muchos clientes son los mismos con los que se entrenó el modelo.
  const accuracyNote =
    data.source === DATASET_SOURCE ? "incluye clientes con los que se entrenó" : "comparado con lo que pasó de verdad";
  const accuracy =
    summary.accuracy === null
      ? tile("Riesgo promedio", formatPercent(summary.avg_probability ?? 0, 0), "probabilidad media de abandono")
      : tile("Acierto del modelo", formatPercent(summary.accuracy, 1), accuracyNote);
  $("#tiles").replaceChildren(
    tile(
      "Clientes analizados",
      formatNumber(summary.predicted),
      summary.errors === 0
        ? "todas las filas son válidas"
        : summary.errors === 1
          ? "1 fila con error"
          : `${formatNumber(summary.errors)} filas con error`,
    ),
    tile(
      "Se irían, según el modelo",
      formatNumber(summary.churn),
      summary.predicted ? `${formatPercent(summary.churn / summary.predicted, 1)} de los clientes` : "",
    ),
    tile("Ingreso en riesgo", formatMoney(summary.revenue_at_risk, 0), "al mes: cargo mensual × probabilidad"),
    accuracy,
  );

  const total = summary.predicted || 1;
  $("#mix-bar").replaceChildren(
    ...["high", "medium", "low"]
      .filter((risk) => summary.by_risk[risk] > 0)
      .map((risk) => {
        const share = summary.by_risk[risk] / total;
        const span = h("span", {
          "data-risk": risk,
          class: share < 0.08 ? "no-label" : null,
          style: `flex: ${share} 1 0`,
          tabindex: "0",
          text: formatNumber(summary.by_risk[risk]),
          "aria-label": `${RISK_LEVELS[risk]}: ${formatNumber(summary.by_risk[risk])} clientes`,
        });
        bindTip(span, () => [
          h("b", { text: RISK_LEVELS[risk] }),
          h("span", { text: `${formatNumber(summary.by_risk[risk])} clientes (${formatPercent(share, 1)})` }),
        ]);
        return span;
      }),
  );
}

function visibleRows() {
  const text = query.trim().toLowerCase();
  return data.results.filter(
    (r) =>
      (level === "all" || r.risk_level === level) &&
      (!segment || r.segment === segment) &&
      (!text || (r.id ?? `fila ${r.row}`).toLowerCase().includes(text)),
  );
}

/** Enlace a Predecir con los datos del cliente. */
function predictLink(result) {
  const payload = { id: result.id ?? `Fila ${result.row}`, actual: result.actual_churn ?? undefined, customer: result.customer };
  return `predict.html#cliente=${encodeURIComponent(JSON.stringify(payload))}`;
}

function realCell(result) {
  if (result.actual_churn === null) return h("td", { class: "muted", text: "—" });
  const hit = result.churn === result.actual_churn;
  return h(
    "td",
    {},
    h(
      "span",
      { class: `real ${hit ? "ok" : "miss"}`, title: hit ? "El modelo acertó" : "El modelo se equivocó" },
      icon(hit ? "check" : "alert"),
      result.actual_churn ? "Se fue" : "Se quedó",
    ),
  );
}

function drawTable() {
  const rows = visibleRows();
  const page = rows.slice(0, shown);
  $("#rows").replaceChildren(
    ...page.map((result, i) => {
      const link = predictLink(result);
      const badge = h("span", { class: "chip chip--soft" });
      setBadge(badge, result.risk_level);
      const tr = h(
        "tr",
        { onclick: (event) => event.target.closest("a, button") || location.assign(link) },
        h("td", { class: "rank r", text: String(i + 1) }),
        h("td", {}, h("a", { class: "id-btn", href: link, text: result.id ?? `Fila ${result.row}` })),
        h(
          "td",
          { "data-risk": result.risk_level },
          h(
            "span",
            { class: "prob-cell" },
            h("b", { text: formatPercent(result.probability, 0) }),
            makeMeter(result.probability, { risk: result.risk_level }),
            badge,
          ),
        ),
        h("td", {}, result.segment ? segmentTag(result.segment, segmentIds.get(result.segment)) : "—"),
        h("td", { class: "r", text: formatMoney(result.MonthlyCharges) }),
        h("td", { class: "r strong", text: formatMoney(result.revenue_at_risk) }),
        realCell(result),
      );
      return tr;
    }),
  );
  if (rows.length === 0) {
    $("#rows").append(h("tr", { class: "no-rows" }, h("td", { colspan: "7", class: "muted", text: "Ningún cliente coincide con el filtro." })));
  }
  $("#table-count").textContent =
    rows.length === 0
      ? `0 de ${formatNumber(data.results.length)} clientes`
      : `Mostrando ${formatNumber(page.length)} de ${formatNumber(rows.length)} ${rows.length === 1 ? "cliente" : "clientes"}` +
        (rows.length !== data.results.length ? ` (${formatNumber(data.results.length)} en total)` : "");
  const more = $("#more");
  more.hidden = page.length >= rows.length;
  more.textContent = `Ver ${formatNumber(Math.min(PAGE_SIZE, rows.length - page.length))} más`;
}

function showErrors() {
  const box = $("#errors");
  box.hidden = data.errors.length === 0;
  if (box.hidden) return;
  const total = data.summary.errors;
  $("#errors-title").textContent =
    total === 1 ? "1 fila no se pudo analizar" : `${formatNumber(total)} filas no se pudieron analizar`;
  $("#errors-list").replaceChildren(
    ...data.errors.map((e) => h("li", { text: `Fila ${e.row}: ${e.error}` })),
    ...(total > data.errors.length ? [h("li", { text: `…y ${formatNumber(total - data.errors.length)} más.` })] : []),
  );
}

function showResults() {
  $("#source").textContent = data.source;
  showSummary();
  shown = PAGE_SIZE;
  drawTable();
  showErrors();
  $("#batch-results").hidden = false;
}

// --- Descargar ----------------------------------------------------------------

const csvCell = (value) => {
  const text = value === null || value === undefined ? "" : String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

function download() {
  const header = ["customerID", "probability", "risk_level", "churn", "segment", "MonthlyCharges", "revenue_at_risk", "actual_churn"];
  const lines = visibleRows().map((r) =>
    [
      r.id ?? `fila ${r.row}`,
      r.probability,
      r.risk_level,
      r.churn ? "Yes" : "No",
      r.segment,
      r.MonthlyCharges,
      r.revenue_at_risk,
      r.actual_churn === null ? "" : r.actual_churn ? "Yes" : "No",
    ]
      .map(csvCell)
      .join(","),
  );
  saveFile("resultados_churn.csv", BOM + [header.join(","), ...lines].join("\n") + "\n");
}

// --- Controles --------------------------------------------------------------

const fileInput = $("#file");
$("#choose").addEventListener("click", () => fileInput.click());
fileInput.addEventListener("change", () => {
  sendFile(fileInput.files[0]);
  fileInput.value = ""; // así se puede volver a elegir el mismo archivo
});
$("#use-dataset").addEventListener("click", () => run("Analizando los 7,043 clientes del dataset…", predictDataset));
$("#template").addEventListener("click", () => saveFile("plantilla_clientes.csv", BOM + TEMPLATE));
$("#download").addEventListener("click", download);
$("#more").addEventListener("click", () => {
  shown += PAGE_SIZE;
  drawTable();
});

const drop = $("#drop");
drop.addEventListener("dragover", (event) => {
  event.preventDefault();
  drop.classList.add("is-over");
});
drop.addEventListener("dragleave", () => drop.classList.remove("is-over"));
drop.addEventListener("drop", (event) => {
  event.preventDefault();
  drop.classList.remove("is-over");
  sendFile(event.dataTransfer.files[0]);
});

const riskFilter = makeSegmented({
  name: "risk-filter",
  label: "Filtrar por nivel de riesgo",
  options: [
    { value: "all", label: "Todos" },
    { value: "high", label: "Alto" },
    { value: "medium", label: "Medio" },
    { value: "low", label: "Bajo" },
  ],
  onChange: (value) => {
    level = value;
    shown = PAGE_SIZE;
    drawTable();
  },
});
riskFilter.set("all");
$("#filter-slot").append(riskFilter.el);

/** Lista con los segmentos que trae el resultado. */
function buildSegmentFilter() {
  const names = [...new Set(data.results.map((r) => r.segment).filter(Boolean))].sort();
  const select = makeSelect({
    id: "segment-filter",
    label: "Filtrar por segmento",
    options: [{ value: "", label: "Todos los segmentos" }, ...names.map((name) => ({ value: name, label: name }))],
    onChange: (value) => {
      segment = value;
      shown = PAGE_SIZE;
      drawTable();
    },
  });
  $("#segment-slot").replaceChildren(select.el);
  $("#segment-slot").hidden = names.length < 2;
}

let searchTimer;
$("#search").addEventListener("input", (event) => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    query = event.target.value;
    shown = PAGE_SIZE;
    drawTable();
  }, 150);
});
