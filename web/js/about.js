// =====================================================================
//  Página Sobre el proyecto: el modelo que usa la API (GET /model-info).
//  - Panel 1: el algoritmo y sus métricas, explicadas en palabras.
//  - Panel 2: qué datos del cliente pesan más en el riesgo, en puntos de probabilidad.
//  - Panel 3: los segmentos de K-Means y cuántos clientes tiene cada uno (GET /segments).
// =====================================================================

import { getModelInfo, getSegments } from "./api.js";
import { formatNumber, formatPercent } from "./labels.js";
import { $, h, segmentColor, segmentTag } from "./ui.js";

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

  if (churn.demo) {
    $("#limit-model-title").textContent = "Modelo provisional";
    $("#limit-model-text").textContent = "La API usa un modelo de prueba en lugar del modelo del equipo de Modelos.";
  } else {
    $("#limit-model-title").textContent = "Un umbral elegido con los datos";
    $("#limit-model-text").textContent =
      `El modelo marca "se va" desde ${formatPercent(churn.threshold, 1)}, el punto con mejor F1: el equilibrio entre ` +
      "detectar a los que se van y no avisar de más. No mide cuánto cuesta cada error.";
  }
}

// Cuántos datos se muestran en el gráfico (los de mayor efecto).
const TOP_EFFECTS = 8;

/** 0.178 → "+17.8 pts"   -0.05 → "−5 pts" */
const points = (delta) => `${delta < 0 ? "−" : "+"}${(Math.abs(delta) * 100).toFixed(1)} pts`;

/** Qué pesa más: cuánto sube o baja la probabilidad al cambiar un solo dato (lo calcula la API). */
function showEffects(effects) {
  const chart = $("#m-weights");
  const top = (effects ?? []).slice(0, TOP_EFFECTS);
  if (!top.length) {
    chart.replaceChildren(h("p", { class: "muted small", text: "La API no envió el peso de cada dato." }));
    return;
  }
  const max = Math.max(...top.map((e) => Math.abs(e.delta)), 0.001);
  const bar = (e) => h("i", { style: `--w: ${Math.abs(e.delta) / max}` });
  chart.replaceChildren(
    ...top.flatMap((e) => {
      const up = e.delta > 0;
      return [
        h("span", { class: "lbl", text: e.label }),
        h("span", { class: "neg" }, up ? null : [h("em", { text: points(e.delta) }), bar(e)]),
        h("span", { class: "pos" }, up ? [bar(e), h("em", { text: points(e.delta) })] : null),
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
  showEffects(info.churn.effects);
}

/** El modelo de segmentación: cuántos clientes hay en cada segmento. */
async function showSegments() {
  let body;
  try {
    body = await getSegments();
  } catch {
    return; // sin la API, la tarjeta no se muestra
  }
  if (!body.segments.length) return;
  $("#kmeans-list").replaceChildren(
    ...[...body.segments]
      .sort((a, b) => b.share - a.share)
      .map((segment) =>
        h(
          "li",
          { style: `--c: ${segmentColor(segment.id)}` },
          segmentTag(segment.name, segment.id),
          h("b", { text: `${formatNumber(segment.customers)} clientes` }),
          h("span", { class: "bar", "aria-hidden": "true" }, h("i", { style: `width: ${segment.share * 100}%` })),
        ),
      ),
  );
  $("#kmeans").hidden = false;
}

start();
showSegments();
