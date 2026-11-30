// =====================================================================
//  Página Predecir: el formulario del cliente y el resultado en vivo.
//  Cada vez que cambia un dato, la página le pregunta a la API
//  (POST /predict) y actualiza el resultado. Así también sirve de
//  simulador: cambia el contrato o la forma de pago y mira qué pasa.
//
//  Sale del prototipo del diseño. La diferencia: en el prototipo el modelo
//  corría en el navegador; aquí la probabilidad siempre la calcula la API.
//
//  El formulario tiene los seis servicios de internet, pero la API recibe
//  cuántos tiene el cliente: antes de cada envío se calculan
//  SecuritySupportCount y StreamingServicesCount (ver toApiPayload).
//
//  También:
//  - clientes reales de ejemplo (GET /samples y GET /samples/random) y,
//    mientras no se cambie nada, si el modelo acertó con ellos;
//  - las 3 acciones que más bajan el riesgo (POST /recommendations), con
//    un botón para aplicarlas al formulario;
//  - abrir un cliente que llega de Por lotes (predict.html#cliente=...).
// =====================================================================

import { getRandomSample, getRecommendations, getSamples, predict } from "./api.js";
import { FIELDS, FIELD_GROUPS, formatMoney, formatPercent, valueLabel } from "./labels.js";
import { $, h, icon, makeSeg, mountRing, prefersReducedMotion, setBadge, toast } from "./ui.js";

// --- Datos fijos -------------------------------------------------------

// Los campos del formulario, en su orden.
const CUSTOMER_FIELDS = FIELD_GROUPS.flatMap((group) => group.fields);

// Servicios que solo existen si el cliente tiene internet.
const INTERNET_ADDONS = [
  "OnlineSecurity",
  "OnlineBackup",
  "DeviceProtection",
  "TechSupport",
  "StreamingTV",
  "StreamingMovies",
];

// Los 12 campos que recibe POST /predict, en el orden de "input_columns"
// (models/churn_model_info.json). Los dos últimos se calculan con SERVICE_COUNTS.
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
  "SecuritySupportCount",
  "StreamingServicesCount",
];

// Cada conteo es cuántos de estos servicios dicen "Yes" ("No" y "No internet service" cuentan 0).
const SERVICE_COUNTS = {
  SecuritySupportCount: ["OnlineSecurity", "OnlineBackup", "DeviceProtection", "TechSupport"],
  StreamingServicesCount: ["StreamingTV", "StreamingMovies"],
};

// Qué control usa cada campo en el formulario.
const CONTROL_TYPES = {
  gender: "segmented",
  SeniorCitizen: "switch",
  Partner: "switch",
  Dependents: "switch",
  InternetService: "segmented",
  OnlineSecurity: "switch",
  OnlineBackup: "switch",
  DeviceProtection: "switch",
  TechSupport: "switch",
  StreamingTV: "switch",
  StreamingMovies: "switch",
  tenure: "slider",
  Contract: "segmented",
  PaperlessBilling: "switch",
  PaymentMethod: "select",
  MonthlyCharges: "slider",
};

// Mínimo, máximo y paso de los deslizadores: los rangos del dataset.
// En el campo de número se puede escribir un valor fuera del rango.
const SLIDERS = {
  tenure: { min: 0, max: 72, step: 1 },
  MonthlyCharges: { min: 18, max: 120, step: 0.05 },
};

// Cliente con el que empieza la página: uno real del dataset, de alto riesgo, que se fue.
// Es el mismo que GET /samples da como "Alto riesgo"; así la página abre sin esperar a la API.
const EXAMPLE = {
  id: "9305-CDSKC",
  label: "Cliente de ejemplo",
  actual: true,
  customer: {
    gender: "Female",
    SeniorCitizen: 0,
    Partner: "No",
    Dependents: "No",
    InternetService: "Fiber optic",
    OnlineSecurity: "No",
    OnlineBackup: "No",
    DeviceProtection: "Yes",
    TechSupport: "No",
    StreamingTV: "Yes",
    StreamingMovies: "Yes",
    tenure: 8,
    Contract: "Month-to-month",
    PaperlessBilling: "Yes",
    PaymentMethod: "Electronic check",
    MonthlyCharges: 99.65,
  },
};

/** Redondea a 2 decimales: round2(3.14159) → 3.14 */
const round2 = (value) => Math.round(value * 100) / 100;

/** Lo que se envía a POST /predict: los 12 campos del contrato, con los dos conteos calculados. */
function toApiPayload(data) {
  const counts = Object.fromEntries(
    Object.entries(SERVICE_COUNTS).map(([name, services]) => [
      name,
      services.filter((service) => data[service] === "Yes").length,
    ]),
  );
  const values = { ...data, ...counts };
  return Object.fromEntries(API_FIELDS.map((field) => [field, values[field]]));
}

// Al subir un conteo (por ejemplo, con la recomendación "Sumar un servicio de
// seguridad o soporte"), se activa el primer servicio que falte, en este orden.
const COUNT_ORDER = {
  SecuritySupportCount: ["TechSupport", "OnlineSecurity", "OnlineBackup", "DeviceProtection"],
  StreamingServicesCount: ["StreamingTV", "StreamingMovies"],
};

/**
 * Lo contrario de toApiPayload: de los 12 campos de la API a los del formulario.
 * Los conteos no dicen QUÉ servicios tiene: se activan los primeros de COUNT_ORDER.
 */
function fromApiPayload(payload) {
  const data = { ...payload };
  for (const [name, services] of Object.entries(COUNT_ORDER)) {
    services.forEach((service, i) => {
      if (payload.InternetService === "No") data[service] = "No internet service";
      else data[service] = i < payload[name] ? "Yes" : "No";
    });
    delete data[name];
  }
  return data;
}

// --- Estado de la página -----------------------------------------------

let customer = {}; // los datos del formulario (los seis servicios, uno por uno)
let baseline = null; // el cliente tal como se cargó y su probabilidad, para el "antes → ahora"
let fieldError = null; // { field, message }: el dato que rechazó la API, hasta la próxima respuesta buena
const controls = {}; // el control de cada campo, por ejemplo controls.tenure.set(12)

const form = $("#predict-form");
const result = $("#result");
const ring = mountRing($("#r-ring"), "probabilidad de abandono");

// --- Formulario ----------------------------------------------------------
// Cada campo es una fila con su nombre, una nota debajo (o el error que
// devuelva la API) y su control. controls[campo].set(valor) lo actualiza.

/** Nombre del campo con su nota debajo. */
function rowLabel(tag, attrs, def, note) {
  return h(tag, { class: "row-label", ...attrs }, h("span", { text: def.label }), note);
}

/** Interruptor: Sí o No (o 1 y 0 en SeniorCitizen). */
function buildSwitch(field, def, id, note) {
  const [on, off] = field === "SeniorCitizen" ? [1, 0] : ["Yes", "No"];
  const input = h("input", { type: "checkbox", class: "switch", id, role: "switch" });
  input.addEventListener("change", () => setField(field, input.checked ? on : off));
  const row = h("div", { class: "row", "data-field": field }, rowLabel("label", { for: id }, def, note), input);

  controls[field] = {
    row,
    inputs: [input],
    set(value) {
      // "Sin servicio de internet": apagado y bloqueado.
      const special = value === "No internet service";
      input.checked = value === on;
      input.disabled = special;
      row.classList.toggle("is-off", special);
      note.textContent = special ? valueLabel(field, value) : (def.hint ?? "");
    },
  };
  return row;
}

/** Control segmentado: una opción de varias (género, internet, contrato). */
function buildSegmented(field, def, id, note) {
  const labelId = `${id}-label`;
  const seg = makeSeg({
    name: id,
    options: def.options,
    value: def.options[0].value,
    labelledBy: labelId,
    onChange: (value) => setField(field, value),
  });
  const row = h(
    "div",
    { class: "row row-seg", "data-field": field },
    rowLabel("div", { id: labelId }, def, note),
    seg.el,
  );

  controls[field] = {
    row,
    inputs: [...seg.el.querySelectorAll("input")],
    set(value) {
      seg.set(value);
      note.textContent = def.hint ?? "";
    },
  };
  return row;
}

/** Lista desplegable (método de pago). */
function buildSelect(field, def, id, note) {
  const select = h(
    "select",
    { id },
    def.options.map((option) => h("option", { value: option.value, text: option.label })),
  );
  select.addEventListener("change", () => setField(field, select.value));
  const row = h(
    "div",
    { class: "row row-select", "data-field": field },
    rowLabel("label", { for: id }, def, note),
    h("span", { class: "select-wrap" }, select, icon("chevdown")),
  );

  controls[field] = {
    row,
    inputs: [select],
    set(value) {
      select.value = value;
      note.textContent = def.hint ?? "";
    },
  };
  return row;
}

/** Deslizador con un campo de número al lado (antigüedad y cargo mensual). */
function buildSlider(field, def, id, note) {
  const range = SLIDERS[field];
  const isInteger = def.type === "integer";
  const toValue = (number) => (isInteger ? Math.round(number) : round2(number));

  const slider = h("input", { type: "range", class: "range", id, min: range.min, max: range.max, step: range.step });
  const number = h("input", {
    type: "number",
    class: "field-num",
    id: `${id}-num`,
    min: def.min,
    step: isInteger ? 1 : 0.01,
    inputmode: isInteger ? "numeric" : "decimal",
    "aria-label": `${def.label} (${def.unit})`,
  });
  slider.addEventListener("input", () => setField(field, toValue(Number(slider.value))));
  number.addEventListener("input", () => {
    const value = Number(number.value);
    if (number.value !== "" && Number.isFinite(value) && value >= def.min) setField(field, toValue(value));
  });
  // Si quedó escrito un número que no vale, vuelve al último válido.
  number.addEventListener("blur", () => controls[field].set(customer[field]));

  const row = h(
    "div",
    { class: "row row-range", "data-field": field },
    rowLabel("label", { for: id }, def, note),
    h("span", { class: "num-wrap" }, isInteger ? null : def.unit, number, isInteger ? def.unit : null),
    slider,
  );

  controls[field] = {
    row,
    inputs: [slider, number],
    set(value) {
      slider.value = value;
      const clamped = Math.min(range.max, Math.max(range.min, value));
      slider.style.setProperty("--pct", `${((clamped - range.min) / (range.max - range.min)) * 100}%`);
      if (document.activeElement !== number) number.value = isInteger ? String(value) : value.toFixed(2);
      note.textContent = def.hint ?? "";
    },
  };
  return row;
}

const BUILDERS = {
  switch: buildSwitch,
  segmented: buildSegmented,
  select: buildSelect,
  slider: buildSlider,
};

function buildRow(field) {
  const note = h("small", { class: "row-note" });
  return BUILDERS[CONTROL_TYPES[field]](field, FIELDS[field], `f-${field}`, note);
}

// Los 3 grupos del formulario: perfil, servicios y cuenta
for (const group of FIELD_GROUPS) {
  const titleId = `g-${group.id}`;
  form.append(
    h(
      "div",
      { class: "group", role: "group", "aria-labelledby": titleId },
      h("p", { class: "group-title", id: titleId, text: group.label }),
      h("div", { class: "group-list" }, group.fields.map(buildRow)),
    ),
  );
}
form.addEventListener("submit", (event) => event.preventDefault());

/** Pone en cada control el valor que tiene el cliente. */
function writeAll() {
  for (const field of CUSTOMER_FIELDS) controls[field].set(customer[field]);
  // El mensaje de error de la API se queda hasta que llegue una respuesta buena.
  if (fieldError) paintFieldError();
}

/** Cambia un dato del cliente, aplica las reglas de coherencia y pide el resultado. */
function setField(field, value) {
  customer[field] = value;

  // Sin internet no hay servicios de internet. Al volver a tenerlo, empiezan en "No".
  if (field === "InternetService") {
    for (const addon of INTERNET_ADDONS) {
      if (value === "No") customer[addon] = "No internet service";
      else if (customer[addon] === "No internet service") customer[addon] = "No";
    }
  }

  writeAll();
  scheduleUpdate();
}

/**
 * Carga un cliente en el formulario. `info` dice de dónde viene: { id, label, actual }.
 * `actual` es lo que pasó de verdad (true: se fue; false: se quedó; undefined: no se sabe).
 */
function loadCustomer(data, info) {
  customer = Object.fromEntries(CUSTOMER_FIELDS.map((field) => [field, data[field]]));
  baseline = { customer: { ...customer }, probability: null, info };
  writeAll();
  updateResult();
}

/** true si los datos son los mismos del cliente que se cargó. */
function isUnchanged(data) {
  return CUSTOMER_FIELDS.every((field) => data[field] === baseline.customer[field]);
}

// --- Resultado en vivo -----------------------------------------------------

let waitTimer = null; // espera corta: así no se pregunta a la API por cada pixel del deslizador
let latest = null; // la petición más reciente; las anteriores se cancelan

function scheduleUpdate() {
  clearTimeout(waitTimer);
  waitTimer = setTimeout(updateResult, 150);
}

async function updateResult() {
  latest?.abort();
  const request = new AbortController();
  latest = request;
  const asked = { ...customer }; // el formulario en este momento
  const sent = toApiPayload(asked); // lo que recibe la API
  // Las recomendaciones se piden a la vez que la predicción; se muestran cuando llegan.
  const recommendations = getRecommendations(sent).catch((error) => error);
  try {
    const answer = await predict(sent, { signal: request.signal });
    if (request !== latest) return;
    showResult(asked, sent, answer);
    const recs = await recommendations;
    if (request === latest) showRecommendations(recs);
  } catch (error) {
    // Si ya hay una petición más nueva, esta respuesta no importa.
    if (request === latest) showError(sent, error);
  }
}

function showResult(asked, sent, answer) {
  const { churn, probability, risk_level: level } = answer;
  const unchanged = isUnchanged(asked);
  if (unchanged && baseline.probability === null) baseline.probability = probability;

  clearErrors();
  ring.set(probability, level);
  const badge = $("#r-badge");
  setBadge(badge, level);
  badge.hidden = false;
  $("#r-verdict").replaceChildren(
    "El modelo predice que el cliente ",
    h("b", { text: churn ? "se va" : "se queda" }),
    ".",
  );

  // "Antes → ahora": cuando se cambió algún dato del cliente que se cargó
  const delta = $("#r-delta");
  delta.hidden = unchanged || baseline.probability === null;
  if (!delta.hidden) {
    delta.replaceChildren(
      `Antes ${formatPercent(baseline.probability, 0)} → ahora `,
      h("b", { text: formatPercent(probability, 0) }),
    );
  }
  $("#r-who").textContent = unchanged ? baseline.info.label : "Simulación";
  $("#r-id").textContent = unchanged ? baseline.info.id : `a partir de ${baseline.info.id}`;

  // Ingreso en riesgo: lo que paga cada mes × la probabilidad de que se vaya
  const monthly = sent.MonthlyCharges * probability;
  $("#r-month").replaceChildren(formatMoney(monthly), " ", h("small", { text: "/mes" }));
  $("#r-year").textContent = formatMoney(monthly * 12, 0);

  showSegment(answer.segment);
  showTruth(unchanged, churn);
  showPayload(sent, `Respuesta 200\n${JSON.stringify(answer, null, 2)}`);

  $("#mini-value").textContent = formatPercent(probability, 0);
  const miniBadge = $("#mini-badge");
  setBadge(miniBadge, level);
  miniBadge.hidden = false;
}

function showError(sent, error) {
  result.classList.add("is-stale");
  const live = $("#r-live");
  live.classList.add("is-off");
  live.textContent = error.status === 0 ? "Sin conexión" : "Con error";
  $("#r-error-text").textContent = error.message;
  // Si la API rechazó un dato, se corrige el dato; intentar de nuevo no sirve.
  $("#r-retry").hidden = error.status === 400;
  $("#r-error").hidden = false;
  $("#r-truth").hidden = true;
  showRecommendations(null);
  clearFieldError();
  if (controls[error.field]) {
    fieldError = { field: error.field, message: error.message };
    paintFieldError();
  }

  const answerText = error.status
    ? `Respuesta ${error.status}\n${JSON.stringify({ error: error.message, field: error.field }, null, 2)}`
    : "Sin respuesta: la API no contestó.";
  showPayload(sent, answerText);
}

/** Marca en rojo el campo que rechazó la API y muestra el mensaje debajo. */
function paintFieldError() {
  const control = controls[fieldError.field];
  control.row.classList.add("has-error");
  control.inputs.forEach((input) => input.setAttribute("aria-invalid", "true"));
  control.row.querySelector(".row-note").textContent = fieldError.message;
}

/** Quita la marca del campo con error y le devuelve su nota normal. */
function clearFieldError() {
  if (!fieldError) return;
  const { field } = fieldError;
  fieldError = null;
  controls[field].row.classList.remove("has-error");
  controls[field].inputs.forEach((input) => input.removeAttribute("aria-invalid"));
  controls[field].set(customer[field]);
}

function clearErrors() {
  result.classList.remove("is-stale");
  const live = $("#r-live");
  live.classList.remove("is-off");
  live.textContent = "En vivo";
  $("#r-error").hidden = true;
  clearFieldError();
}

/**
 * Segmento K-Means del cliente. Se muestran el nombre y la descripción que manda la API:
 * el id no se usa porque puede cambiar si el equipo de Modelos vuelve a entrenar.
 * Si la API no tiene el modelo de segmentación, segment es null y la sección se oculta.
 */
function showSegment(segment) {
  const box = $("#r-segment");
  box.hidden = !segment;
  if (!segment) return;
  $("#r-segment-name").textContent = segment.name;
  $("#r-segment-desc").textContent = segment.description;
}

/**
 * ¿Acertó el modelo? Solo para clientes reales (con `actual`) y mientras no se cambie
 * ningún dato: en una simulación no hay un resultado real con qué comparar.
 */
function showTruth(unchanged, churn) {
  const box = $("#r-truth");
  const actual = baseline.info.actual;
  box.hidden = typeof actual !== "boolean";
  if (box.hidden) return;

  if (!unchanged) {
    box.className = "truth na";
    box.replaceChildren(icon("info"), h("span", { text: "Simulación: no hay un resultado real con qué comparar." }));
    return;
  }
  const hit = churn === actual;
  box.className = `truth ${hit ? "ok" : "miss"}`;
  box.replaceChildren(
    icon(hit ? "check" : "alert"),
    h(
      "span",
      {},
      "En la realidad, este cliente ",
      h("b", { text: actual ? "se fue" : "se quedó" }),
      ". El modelo ",
      h("b", { text: hit ? "acertó" : "se equivocó" }),
      ".",
    ),
  );
}

// --- Recomendaciones -------------------------------------------------------

/** Muestra las acciones de POST /recommendations. `recs` puede ser un error, o null para vaciar. */
function showRecommendations(recs) {
  const list = $("#r-recs");
  const empty = $("#r-recs-empty");
  list.replaceChildren();
  empty.hidden = true;
  if (recs === null) return;

  if (recs instanceof Error) {
    empty.textContent = `No se pudieron calcular las recomendaciones: ${recs.message}`;
    empty.hidden = false;
    return;
  }
  if (recs.actions.length === 0) {
    empty.textContent = "Ninguna de las acciones probadas baja el riesgo de este cliente.";
    empty.hidden = false;
    return;
  }

  for (const action of recs.actions) {
    const apply = h("button", { class: "btn btn-sm btn-tinted", type: "button", text: "Probar" });
    apply.addEventListener("click", () => applyAction(action, recs.probability));
    list.append(
      h(
        "li",
        { class: "rec", title: action.description },
        h("span", { class: "rec-name", text: action.name }),
        h(
          "span",
          { class: "rec-meta" },
          `De ${formatPercent(recs.probability, 0)} a `,
          h("b", { text: formatPercent(action.probability, 0) }),
        ),
        apply,
        h(
          "span",
          { class: "rec-bar", "aria-hidden": "true" },
          h("i", { class: "from", style: `width: ${recs.probability * 100}%` }),
          h("i", { class: "to", style: `width: ${action.probability * 100}%` }),
        ),
      ),
    );
  }
}

/** Aplica una recomendación al formulario, con "Deshacer" en el mensaje flotante. */
function applyAction(action, from) {
  const before = { ...customer };
  for (const [field, value] of Object.entries(action.changes)) {
    if (field in COUNT_ORDER) {
      // Se activan servicios hasta llegar al conteo nuevo
      const payload = toApiPayload(customer);
      for (const service of COUNT_ORDER[field]) {
        if (payload[field] >= value) break;
        if (customer[service] === "No") {
          customer[service] = "Yes";
          payload[field] += 1;
        }
      }
    } else {
      customer[field] = value;
    }
  }
  writeAll();
  scheduleUpdate();
  toast(`${action.name}: de ${formatPercent(from, 0)} a ${formatPercent(action.probability, 0)}.`, {
    label: "Deshacer",
    fn: () => {
      customer = before;
      writeAll();
      scheduleUpdate();
    },
  });
}

/** "Ver la petición a la API": lo que se envió y lo que respondió. */
function showPayload(sent, answerText) {
  $("#r-payload").textContent = `POST /predict\n${JSON.stringify(sent, null, 2)}\n\n${answerText}`;
}

$("#r-retry").addEventListener("click", updateResult);

// --- Clientes de ejemplo -----------------------------------------------------

const SAMPLE_ICONS = { high: "warn", medium: "alert", loyal: "check", random: "shuffle" };
const sampleButtons = [];

/** Marca el botón del cliente cargado (o ninguno, si se abrió otro). */
function pressSample(button) {
  for (const other of sampleButtons) other.setAttribute("aria-pressed", String(other === button));
}

function sampleButton(label, kind, load) {
  const button = h("button", { class: "chip", type: "button", "aria-pressed": "false" }, icon(SAMPLE_ICONS[kind]), label);
  button.addEventListener("click", async () => {
    try {
      await load();
      pressSample(button);
    } catch (error) {
      toast(error.message);
    }
  });
  sampleButtons.push(button);
  return button;
}

function loadSample(sample) {
  loadCustomer(sample.customer, { id: sample.id, label: sample.label, actual: sample.actual_churn });
}

async function buildSamples() {
  const bar = $("#samples");
  try {
    const { samples } = await getSamples();
    for (const sample of samples) {
      const button = sampleButton(sample.label, sample.kind, async () => loadSample(sample));
      bar.append(button);
      if (sample.id === baseline.info.id) button.setAttribute("aria-pressed", "true");
    }
    bar.append(sampleButton("Al azar", "random", async () => loadSample(await getRandomSample())));
  } catch {
    bar.append(h("span", { class: "caption", text: "Se cargarán cuando la API esté encendida." }));
  }
}

// --- Barra flotante en el celular, cuando el resultado no se ve -------------

const mini = $("#mini-result");
mini.classList.add("on");
new IntersectionObserver(([entry]) => mini.classList.toggle("is-away", entry.isIntersecting), {
  threshold: 0.15,
}).observe(result);
$("#mini-go").addEventListener("click", () => {
  result.scrollIntoView({ behavior: prefersReducedMotion ? "auto" : "smooth", block: "start" });
});

// --- Al abrir la página ---------------------------------------------------------

/**
 * Cliente que llega de Por lotes: predict.html#cliente=<JSON con los 12 campos de la API>.
 * Devuelve null si no hay uno o no se puede leer.
 */
function customerFromLink() {
  const params = new URLSearchParams(location.hash.slice(1));
  if (!params.has("cliente")) return null;
  try {
    const { id, actual, customer: payload } = JSON.parse(params.get("cliente"));
    if (!API_FIELDS.every((field) => field in payload)) return null;
    return { data: fromApiPayload(payload), info: { id: id ?? "sin ID", label: "Cliente del lote", actual } };
  } catch {
    return null;
  }
}

const linked = customerFromLink();
if (linked) loadCustomer(linked.data, linked.info);
else loadCustomer(EXAMPLE.customer, { id: EXAMPLE.id, label: EXAMPLE.label, actual: EXAMPLE.actual });
buildSamples();
