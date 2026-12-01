// =====================================================================
//  Página de Inicio.
//  - La portada: una tarjeta con un cliente real del dataset, su probabilidad,
//    el ingreso en riesgo y la mejor acción para retenerlo. Cambia cada 5 segundos.
//    Usa GET /samples, POST /predict y POST /recommendations.
//  - El mosaico: las cifras de GET /insights y los 7,043 clientes como
//    cuadros de color, de POST /predict/batch?source=dataset.
//  - Los tres pasos, con los datos del primer cliente.
//  Si la API está apagada, se queda un cliente guardado y las cifras del HTML.
// =====================================================================

import { getInsights, getRecommendations, getSamples, getSegments, predict, predictDataset } from "./api.js";
import { makeSegmented } from "./heroui.js";
import { FIELDS, RISK_LEVELS, formatMoney, formatNumber, formatPercent, valueLabel } from "./labels.js";
import { $, $$, bindTip, h, mountRing, prefersReducedMotion, segmentTag, setBadge, tilt, waffle } from "./ui.js";

// Lo que se envía a la API: los 12 campos, con los conteos de servicios (igual que en Predecir).
const SERVICE_COUNTS = {
  SecuritySupportCount: ["OnlineSecurity", "OnlineBackup", "DeviceProtection", "TechSupport"],
  StreamingServicesCount: ["StreamingTV", "StreamingMovies"],
};
const API_FIELDS = [
  "gender",
  "SeniorCitizen",
  "Partner",
  "Dependents",
  "tenure",
  "InternetService",
  "Contract",
  "PaperlessBilling",
  "PaymentMethod",
  "MonthlyCharges",
];

function toApiPayload(data) {
  const payload = Object.fromEntries(API_FIELDS.map((field) => [field, data[field]]));
  for (const [name, services] of Object.entries(SERVICE_COUNTS)) {
    payload[name] = services.filter((service) => data[service] === "Yes").length;
  }
  return payload;
}

/** Enlace a Predecir con los datos del cliente. */
function predictLink(id, customer, actual, label) {
  const data = { id, label, actual: actual ?? undefined, customer };
  return `predict.html#cliente=${encodeURIComponent(JSON.stringify(data))}`;
}

// --- Portada y los tres pasos -----------------------------------------------

// Para cuando la API está apagada: un cliente del dataset con la respuesta del modelo.
const SAVED = {
  sample: {
    id: "9305-CDSKC",
    label: "Alto riesgo",
    actual_churn: true,
    customer: {
      Contract: "Month-to-month",
      tenure: 8,
      InternetService: "Fiber optic",
      PaymentMethod: "Electronic check",
      PaperlessBilling: "Yes",
      MonthlyCharges: 99.65,
    },
  },
  payload: {
    gender: "Female",
    SeniorCitizen: 0,
    Partner: "No",
    Dependents: "No",
    tenure: 8,
    InternetService: "Fiber optic",
    Contract: "Month-to-month",
    PaperlessBilling: "Yes",
    PaymentMethod: "Electronic check",
    MonthlyCharges: 99.65,
    SecuritySupportCount: 1,
    StreamingServicesCount: 2,
  },
  result: { probability: 0.75, risk_level: "high", segment: { id: 2, name: "Fibra en riesgo" } },
  actions: [
    { name: "Ofrecer un contrato de dos años", probability: 0.43 },
    { name: "Ofrecer un contrato de un año", probability: 0.6 },
    { name: "Pasar el pago a automático", probability: 0.67 },
  ],
};

const ROTATE_MS = 5000;
const ring = mountRing($("#sc-ring"), "probabilidad de abandono");

/** Pide a la API todo lo que muestra la tarjeta. */
async function loadCard(sample) {
  const payload = toApiPayload(sample.customer);
  const [result, recs] = await Promise.all([predict(payload), getRecommendations(payload)]);
  return { sample, payload, result, actions: recs.actions };
}

function showCard({ sample, payload, result, actions }) {
  const { customer } = sample;
  const facts = [
    ["Contrato", valueLabel("Contract", customer.Contract)],
    ["Antigüedad", customer.tenure === 1 ? "1 mes" : `${customer.tenure} meses`],
    ["Internet", valueLabel("InternetService", customer.InternetService)],
    ["Pago", valueLabel("PaymentMethod", customer.PaymentMethod)],
    ["Cargo mensual", formatMoney(customer.MonthlyCharges)],
  ];
  $("#sc-id").textContent = sample.id;
  $("#sc-facts").replaceChildren(...facts.map(([label, value]) => h("li", {}, label, h("b", { text: value }))));
  ring.set(result.probability, result.risk_level);
  setBadge($("#sc-badge"), result.risk_level);
  $("#sc-seg").replaceChildren(...(result.segment ? [segmentTag(result.segment.name, result.segment.id)] : []));
  $("#sc-money").replaceChildren(
    formatMoney(customer.MonthlyCharges * result.probability),
    " ",
    h("small", { text: "al mes" }),
  );
  const best = actions[0];
  $("#sc-rec-name").textContent = best ? best.name : "Ninguna";
  $("#sc-rec-effect").textContent = best
    ? `Baja el riesgo de ${formatPercent(result.probability, 0)} a ${formatPercent(best.probability, 0)}.`
    : "Ningún cambio baja más su riesgo.";
  $("#sc-open").href = predictLink(sample.id, payload, sample.actual_churn, sample.label);
}

/** Los dibujos de "Cómo funciona", con los datos del cliente. */
function showSteps({ sample, result, actions }) {
  const { customer } = sample;
  const row = (label, content) => h("div", { class: "mini-row" }, h("span", { text: label }), content);
  const choice = (field) =>
    h(
      "span",
      { class: "mini-seg" },
      FIELDS[field].options.map((o) => h(String(o.value) === String(customer[field]) ? "b" : "i", { text: o.label })),
    );
  $("#mini-1").replaceChildren(
    row("Contrato", choice("Contract")),
    row(
      "Antigüedad",
      h(
        "span",
        { class: "mini-slider" },
        h("span", {}, h("i", { style: `--w: ${(Math.min(customer.tenure, 72) / 72) * 100}%` })),
        `${customer.tenure} meses`,
      ),
    ),
    row("Internet", choice("InternetService")),
    row("Pago", h("span", { class: "mini-select", text: valueLabel("PaymentMethod", customer.PaymentMethod) })),
    row("Factura", h("span", { class: "mini-select", text: customer.PaperlessBilling === "Yes" ? "Electrónica" : "En papel" })),
  );

  const ringBox = h("div", { class: "ring-box" });
  const badge = h("span", { class: "chip chip--soft" });
  setBadge(badge, result.risk_level);
  $("#mini-2").replaceChildren(
    h(
      "div",
      { class: "mini-res" },
      ringBox,
      h(
        "div",
        { class: "mini-facts" },
        badge,
        h("span", { class: "mini-money", text: `${formatMoney(customer.MonthlyCharges * result.probability)} al mes` }),
        result.segment ? segmentTag(result.segment.name, result.segment.id) : null,
      ),
    ),
  );
  mountRing(ringBox).set(result.probability, result.risk_level);

  $("#mini-3").replaceChildren(
    ...actions.slice(0, 3).map((action) =>
      h(
        "div",
        { class: "mini-rec" },
        h(
          "div",
          {},
          h("b", { text: action.name }),
          h("span", { text: `de ${formatPercent(result.probability, 0)} a ${formatPercent(action.probability, 0)}` }),
        ),
        h("span", { class: "mini-pill", text: "Probar" }),
      ),
    ),
  );
}

async function buildShowcase() {
  showCard(SAVED);
  showSteps(SAVED);
  let cards;
  try {
    const { samples } = await getSamples();
    cards = await Promise.all(samples.map(loadCard));
  } catch {
    $("#sc-note").textContent = "Ejemplo guardado. Enciende la API para ver más clientes.";
    $("#sc-dots").hidden = true;
    return;
  }
  showSteps(cards[0]);

  let current = 0;
  const dots = cards.map((card, i) =>
    h("button", {
      type: "button",
      "aria-label": `${card.sample.label} (${card.sample.id})`,
      onclick: () => {
        clearInterval(timer); // quien elige un cliente se queda con él
        show(i);
        const { sample, result } = card;
        $("#sc-note").textContent = "Queda fijo. Elige otro punto para cambiarlo.";
        // Para el lector de pantalla, que no ve cambiar el anillo
        $("#sc-status").textContent =
          `Cliente ${sample.id}: ${formatPercent(result.probability, 0)}, ${RISK_LEVELS[result.risk_level]}.`;
      },
    }),
  );
  const show = (index) => {
    current = index;
    showCard(cards[index]);
    dots.forEach((dot, i) => dot.setAttribute("aria-pressed", String(i === index)));
  };
  $("#sc-dots").replaceChildren(...dots);
  show(0);

  // Cambia sola, menos mientras la persona la mira con el puntero, el teclado o no está a la vista
  const stage = $("#hero-stage");
  let visible = true;
  new IntersectionObserver(([entry]) => (visible = entry.isIntersecting), { threshold: 0.3 }).observe($("#showcase"));
  const timer = prefersReducedMotion
    ? null
    : setInterval(() => {
        if (visible && !document.hidden && !stage.matches(":hover, :focus-within")) show((current + 1) % cards.length);
      }, ROTATE_MS);
}

// --- Cifras de GET /insights ------------------------------------------------

async function buildNumbers() {
  waffle($("#rate-waffle"), 0.265, 200);
  let insights;
  try {
    insights = await getInsights();
  } catch {
    return; // se quedan las cifras escritas en el HTML
  }
  const { kpis, riskiest_group: riskiest, dimensions } = insights;
  const put = (name, text) => $$(`[data-count="${name}"]`).forEach((el) => (el.textContent = text));
  put("rate", formatPercent(kpis.churn_rate, 1));
  put("churned", `${formatNumber(kpis.churned)} de ${formatNumber(kpis.customers)} clientes`);
  put("lost", formatMoney(kpis.monthly_revenue_lost, 0));
  put(
    "lost-share",
    `al mes: el ${formatPercent(kpis.lost_share, 1)} de los ${formatMoney(kpis.monthly_revenue, 0)} que factura la empresa`,
  );
  put("hot", formatPercent(riskiest.churn_rate, 1));
  put("hot-size", `se va entre los ${formatNumber(riskiest.customers)} clientes que cumplen las tres:`);
  waffle($("#rate-waffle"), kpis.churn_rate, 200);
  const [lost, kept] = $("#lost-split").children;
  lost.style.flex = kpis.lost_share;
  kept.style.flex = 1 - kpis.lost_share;

  const contract = dimensions.find((d) => d.id === "Contract");
  if (!contract) return;
  const max = Math.max(...contract.groups.map((group) => group.churn_rate));
  $("#contract-bars").replaceChildren(
    ...contract.groups.map((group) =>
      h(
        "div",
        { class: "minibar" },
        h("span", { text: group.label }),
        h(
          "span",
          { class: "t" },
          h("i", {
            class: group.churn_rate > kpis.churn_rate ? "up" : null,
            style: `width: ${(group.churn_rate / max) * 100}%`,
          }),
        ),
        h("b", { text: formatPercent(group.churn_rate, 1) }),
      ),
    ),
  );
}

// --- Los 7,043 clientes ---------------------------------------------------------

// Lado de cada cuadro, en píxeles, con 1 de separación: más pequeño en el celular
const cellSize = (width) => (width < 390 ? 4 : 6);
const MATRIX_MODES = {
  risk: {
    color: (c) => `--risk-${c.risk_level}`,
    legend: [
      ["--risk-high", "Alto ≥ 60%"],
      ["--risk-medium", "Medio 32.5–59%"],
      ["--risk-low", "Bajo < 32.5%"],
    ],
  },
  real: {
    color: (c) => (c.actual_churn ? "--viz-up" : "--viz-mid"),
    legend: [
      ["--viz-up", "Se fue"],
      ["--viz-mid", "Se quedó"],
    ],
  },
};
let clients = []; // de mayor a menor riesgo
let matrixMode = "risk";
let columns = 1;
let cell = 6;

function drawMatrix() {
  if (!clients.length) return;
  const canvas = $("#matrix");
  const width = canvas.parentElement.clientWidth;
  cell = cellSize(width);
  columns = Math.max(1, Math.floor((width + 1) / cell));
  const height = Math.ceil(clients.length / columns) * cell;
  const scale = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  canvas.style.height = `${height}px`;
  const ctx = canvas.getContext("2d");
  ctx.scale(scale, scale);
  const css = getComputedStyle(document.documentElement);
  const colors = new Map();
  clients.forEach((client, i) => {
    const name = MATRIX_MODES[matrixMode].color(client);
    if (!colors.has(name)) colors.set(name, css.getPropertyValue(name));
    ctx.fillStyle = colors.get(name);
    ctx.fillRect((i % columns) * cell, Math.floor(i / columns) * cell, cell - 1, cell - 1);
  });
  $("#matrix-legend").replaceChildren(
    ...MATRIX_MODES[matrixMode].legend.map(([name, text]) =>
      h("span", {}, h("i", { style: `background: var(${name})` }), text),
    ),
  );
}

async function loadMatrix() {
  const note = $("#matrix-note");
  try {
    const [batch, segments] = await Promise.all([predictDataset(), getSegments().catch(() => null)]);
    clients = batch.results; // ya vienen de mayor a menor riesgo
    const ids = new Map(segments?.segments.map((s) => [s.name, s.id]));
    for (const client of clients) client.segmentId = ids.get(client.segment);
  } catch {
    note.textContent = "Enciende la API para ver a los 7,043 clientes.";
    return;
  }
  note.remove();

  const mode = makeSegmented({
    name: "matrix-mode",
    label: "Colorear los cuadros por",
    options: [
      { value: "risk", label: "Riesgo estimado" },
      { value: "real", label: "Lo que pasó" },
    ],
    onChange: (value) => {
      matrixMode = value;
      drawMatrix();
    },
  });
  mode.set(matrixMode);
  $("#matrix-mode").append(mode.el);

  const canvas = $("#matrix");
  let hit = null; // el cliente bajo el puntero
  canvas.addEventListener("pointermove", (event) => {
    const box = canvas.getBoundingClientRect();
    const column = Math.min(columns - 1, Math.floor((event.clientX - box.left) / cell));
    hit = clients[Math.floor((event.clientY - box.top) / cell) * columns + column] ?? null;
  });
  bindTip(canvas, () => hit && [
    h("b", { text: formatPercent(hit.probability, 0) }),
    h("span", { text: `${hit.id} · ${RISK_LEVELS[hit.risk_level]}` }),
    hit.segment ? segmentTag(hit.segment, hit.segmentId) : h("span"),
    h("span", { text: hit.actual_churn ? "Se fue de verdad" : "Se quedó" }),
  ]);
  // Con el mouse, un clic abre al cliente en Predecir. Con el dedo los cuadros son muy pequeños para elegir.
  canvas.addEventListener("click", (event) => {
    if (event.pointerType === "mouse" && hit) location.assign(predictLink(hit.id, hit.customer, hit.actual_churn, "Cliente del dataset"));
  });

  new ResizeObserver(drawMatrix).observe(canvas.parentElement);
  // Los colores del dibujo no cambian solos con el tema: se vuelve a dibujar
  new MutationObserver(drawMatrix).observe(document.documentElement, { attributeFilter: ["data-theme"] });
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", drawMatrix);
  drawMatrix();
}

/** La respuesta pesa varios MB: se pide cuando el mosaico está por verse. */
function watchMatrix() {
  const observer = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      loadMatrix();
    },
    { rootMargin: "300px" },
  );
  observer.observe($("#matrix-note"));
}

/** Con el teclado, la tarjeta que recibe el foco sale de debajo de las que tiene apiladas encima. */
function showFocusedStep() {
  for (const card of $$(".step-card")) {
    card.addEventListener("focusin", (event) => {
      if (!event.target.matches(":focus-visible")) return;
      card.style.position = "relative"; // su lugar real, sin apilarse
      const top = card.getBoundingClientRect().top + scrollY;
      card.style.position = "";
      scrollTo({ top: top - 120 });
    });
  }
}

buildShowcase();
showFocusedStep();
buildNumbers();
watchMatrix();
$$("[data-tilt]").forEach((card) => tilt(card));
