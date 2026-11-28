// =====================================================================
//  Página Sobre el proyecto: el modelo que usa la API (GET /model-info).
//  - Panel 1: el algoritmo y sus métricas, explicadas en palabras.
//  - Panel 2: qué datos del cliente pesan más en el riesgo.
// =====================================================================

import { getModelInfo } from "./api.js";
import { formatNumber, formatPercent } from "./labels.js";
import { $, h } from "./ui.js";

/** "75 de cada 100" a partir de 0.7473 */
const outOf100 = (value) => `${Math.round(value * 100)} de cada 100`;

function metric(label, value, explanation) {
  return h("div", {}, h("dt", { text: label }), h("dd", {}, formatPercent(value, 0), h("small", { text: explanation })));
}

function showModel(churn) {
  const badge = $("#m-badge");
  badge.textContent = churn.demo ? "Modelo de prueba" : churn.version;
  $("#m-name").textContent = churn.algorithm;
  $("#m-desc").textContent = [churn.variant, churn.selection_reason].filter(Boolean).join(". ") ||
    "Entrenado aquí mismo con el dataset, mientras llega el modelo del equipo de Modelos.";

  const m = churn.metrics;
  const items = [];
  if (m.accuracy !== undefined) items.push(metric("Exactitud", m.accuracy, `Acierta ${outOf100(m.accuracy)} clientes.`));
  if (m.recall !== undefined)
    items.push(metric("Sensibilidad", m.recall, `Detecta ${outOf100(m.recall)} clientes que se van.`));
  if (m.precision !== undefined)
    items.push(metric("Precisión", m.precision, `De cada 100 que marca, ${Math.round(m.precision * 100)} se van de verdad.`));
  if (m.f1 !== undefined) items.push(metric("F1", m.f1, "Equilibrio entre sensibilidad y precisión."));
  $("#m-metrics").replaceChildren(...items);

  const parts = [];
  if (churn.test_customers) parts.push(`Medido con ${formatNumber(churn.test_customers)} clientes que el modelo no vio al entrenar.`);
  parts.push(`Marca que el cliente se va desde ${formatPercent(churn.threshold, 1)} de probabilidad.`);
  if (!items.length) parts.unshift("El modelo de prueba no trae métricas.");
  $("#m-foot").textContent = parts.join(" ");

  if (!churn.demo) {
    $("#limit-model-title").textContent = "Un umbral elegido para no dejar ir clientes";
    $("#limit-model-text").textContent =
      `El modelo marca "se va" desde ${formatPercent(churn.threshold, 1)}: prefiere avisar de más a dejar ir a un cliente.`;
  }
}

function showWeights(weights) {
  const chart = $("#m-weights");
  if (!weights.length) {
    chart.replaceChildren(h("p", { class: "muted small", text: "Este modelo no permite ver el peso de cada dato." }));
    return;
  }
  const max = Math.max(...weights.map((w) => Math.abs(w.weight)));
  const width = (w) => `${(Math.abs(w.weight) / max) * 100}%`;
  const value = (w) => (w.weight > 0 ? "+" : "−") + Math.abs(w.weight).toFixed(2);
  chart.replaceChildren(
    ...weights.flatMap((w) => {
      const up = w.weight > 0;
      return [
        h("span", { class: "lbl", text: w.label }),
        h("span", { class: "neg" }, up ? null : [h("em", { text: value(w) }), h("i", { style: `width: ${width(w)}` })]),
        h("span", { class: "pos" }, up ? [h("i", { style: `width: ${width(w)}` }), h("em", { text: value(w) })] : null),
      ];
    }),
  );
}

async function start() {
  let info;
  try {
    info = await getModelInfo();
  } catch (error) {
    $("#m-badge").textContent = "Sin conexión";
    $("#m-desc").textContent = error.message;
    return;
  }
  showModel(info.churn);
  showWeights(info.churn.weights);
}

start();
