// =====================================================================
//  Página de Inicio.
//  - La tarjeta con un cliente real del dataset: su probabilidad, el ingreso
//    en riesgo y la mejor acción para retenerlo. Cambia cada 5 segundos.
//    Usa GET /samples, POST /predict y POST /recommendations.
//  - Las cifras del problema, las barras por contrato y los 3 clientes con
//    más riesgo, de GET /insights.
//  Si la API está apagada, se quedan las cifras escritas en el HTML.
// =====================================================================

import { getInsights, getRecommendations, getSamples, predict } from "./api.js";
import { formatMoney, formatPercent, valueLabel } from "./labels.js";
import { $, h, mountRing, prefersReducedMotion, setBadge } from "./ui.js";

const ROTATE_MS = 5000;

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

// --- Tarjeta con clientes de ejemplo ---------------------------------------

const showcaseRing = mountRing($("#sc-ring"), "probabilidad de abandono");
const tileRing = mountRing($("#tile-ring"), "riesgo");
let cards = []; // [{ sample, result, recommendation }]
let current = 0;
let timer = null;

function facts(customer) {
  return [
    ["Contrato", valueLabel("Contract", customer.Contract)],
    ["Antigüedad", `${customer.tenure} meses`],
    ["Internet", valueLabel("InternetService", customer.InternetService)],
    ["Pago", valueLabel("PaymentMethod", customer.PaymentMethod)],
    ["Cargo mensual", formatMoney(customer.MonthlyCharges)],
  ];
}

function showCard(index) {
  current = index;
  const { sample, result, recommendation } = cards[index];
  $("#sc-id").textContent = sample.id;
  $("#sc-name").textContent = sample.label;
  $("#sc-facts").replaceChildren(
    ...facts(sample.customer).map(([label, value]) => h("li", {}, label, h("b", { text: value }))),
  );
  showcaseRing.set(result.probability, result.risk_level);
  const badge = $("#sc-badge");
  setBadge(badge, result.risk_level);
  badge.hidden = false;

  const monthly = sample.customer.MonthlyCharges * result.probability;
  $("#sc-money").replaceChildren(formatMoney(monthly), " ", h("small", { text: "/mes" }));

  const rec = $("#sc-rec");
  rec.hidden = !recommendation;
  if (recommendation) {
    $("#sc-rec-name").textContent = recommendation.name;
    $("#sc-rec-effect").textContent =
      `Baja el riesgo de ${formatPercent(result.probability, 0)} a ${formatPercent(recommendation.probability, 0)}.`;
  }
  $("#sc-dots")
    .querySelectorAll("button")
    .forEach((dot, i) => dot.setAttribute("aria-pressed", String(i === index)));
}

function startRotation() {
  stopRotation();
  if (prefersReducedMotion || cards.length < 2) return;
  timer = setInterval(() => showCard((current + 1) % cards.length), ROTATE_MS);
}

function stopRotation() {
  clearInterval(timer);
  timer = null;
}

async function buildShowcase() {
  try {
    const { samples } = await getSamples();
    cards = await Promise.all(
      samples.map(async (sample) => {
        const payload = toApiPayload(sample.customer);
        const [result, recs] = await Promise.all([predict(payload), getRecommendations(payload)]);
        return { sample, result, recommendation: recs.actions[0] ?? null };
      }),
    );
  } catch {
    $("#sc-name").textContent = "Enciende la API para ver un cliente real.";
    $("#sc-note").textContent = "flask --app src/api/app run";
    return;
  }

  $("#sc-dots").replaceChildren(
    ...cards.map((card, i) =>
      h("button", {
        type: "button",
        "aria-label": `${card.sample.label} (${card.sample.id})`,
        onclick: () => {
          showCard(i);
          startRotation();
        },
      }),
    ),
  );
  showCard(0);
  tileRing.set(cards[0].result.probability, cards[0].result.risk_level);
  if (prefersReducedMotion) $("#sc-note").textContent = "Clientes reales del dataset. Usa los puntos para cambiar.";

  // Se detiene mientras la persona la mira con el puntero o el teclado
  const showcase = $("#showcase");
  showcase.addEventListener("pointerenter", stopRotation);
  showcase.addEventListener("pointerleave", startRotation);
  showcase.addEventListener("focusin", stopRotation);
  showcase.addEventListener("focusout", startRotation);
  startRotation();
}

// --- Cifras de GET /insights ------------------------------------------------

async function buildNumbers() {
  let insights;
  try {
    insights = await getInsights();
  } catch {
    $("#top-risk").replaceChildren(
      h("div", { class: "art-row" }, h("code", { text: "—" }), h("span", { text: "Enciende la API" }), h("b")),
    );
    return; // se quedan las cifras escritas en el HTML
  }
  const { kpis, riskiest_group: riskiest, dimensions, top_risk: top } = insights;

  $('[data-count="rate"]').textContent = formatPercent(kpis.churn_rate, 1);
  $('[data-count="lost"]').textContent = formatMoney(kpis.monthly_revenue_lost, 0);
  $("#lost-share").textContent = `el ${formatPercent(kpis.lost_share, 1)} de los ingresos`;
  $('[data-count="segment"]').textContent = formatPercent(riskiest.churn_rate, 1);

  const contract = dimensions.find((d) => d.id === "Contract");
  if (contract) {
    $("#contract-bars").replaceChildren(
      ...contract.groups.map((group) =>
        h(
          "div",
          { class: "art-bar" },
          h("span", { text: group.label }),
          h("span", {}, h("i", { style: `width: ${Math.min(100, (group.churn_rate / 0.5) * 100)}%` })),
          h("b", { class: "num", text: formatPercent(group.churn_rate, 1) }),
        ),
      ),
    );
  }

  $("#top-risk").replaceChildren(
    ...top.map((customer) =>
      h(
        "div",
        { class: "art-row" },
        h("code", { text: customer.id }),
        h("span", { text: customer.segment ?? formatMoney(customer.MonthlyCharges) }),
        h("b", { class: "num", text: formatPercent(customer.probability, 0) }),
      ),
    ),
  );
}

buildShowcase();
buildNumbers();
