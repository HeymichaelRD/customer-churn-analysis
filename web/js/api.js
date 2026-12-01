// =====================================================================
//  Todas las llamadas a la API pasan por este archivo.
//  Así, si cambia una ruta o el formato de los errores, se corrige en un
//  solo lugar. El contrato está en el README ("Contratos entre equipos").
//
//  Uso en tu página:
//    import { predict, ApiError } from "./api.js";
//    try {
//      const result = await predict(customer);
//    } catch (error) {
//      // error.message ya viene en español, listo para mostrarlo.
//      // error.field indica el campo con problema (si la API lo dice).
//    }
// =====================================================================

import { API_BASE_URL, IS_PUBLISHED, REQUEST_TIMEOUT_MS, WAKE_RETRY_MS, WAKE_TIMEOUT_MS } from "./config.js";

/** Error de la API, con un mensaje en español listo para mostrar al usuario. */
export class ApiError extends Error {
  constructor(message, { status = 0, field = null } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status; // 0 = no se pudo conectar con la API
    this.field = field; // campo del formulario con el problema, o null
  }
}

const OFFLINE_MESSAGE = IS_PUBLISHED
  ? "No se pudo conectar con la API. Espera un minuto e inténtalo de nuevo."
  : "No se pudo conectar con la API. ¿Está encendida? (flask --app src/api/app run)";

// Lo que responde Render mientras la API despierta.
const WAKING_STATUSES = [502, 503, 504];

/**
 * fetch, pero en la web publicada insiste mientras la API despierta (ver
 * config.js). Se detiene cuando se acaba el tiempo o se cancela la petición.
 */
async function fetchAwake(url, options) {
  for (;;) {
    try {
      const response = await fetch(url, options);
      if (!IS_PUBLISHED || !WAKING_STATUSES.includes(response.status)) return response;
    } catch (error) {
      if (!IS_PUBLISHED || options.signal.aborted) throw error;
    }
    await new Promise((resolve) => setTimeout(resolve, WAKE_RETRY_MS));
    options.signal.throwIfAborted();
  }
}

/**
 * Hace la petición, espera la respuesta y la convierte de JSON a objeto.
 * `signal` (opcional) permite cancelarla, por ejemplo cuando el formulario
 * cambió y ya hay una petición más nueva: ver predict() más abajo.
 */
async function request(path, { method = "GET", body, timeoutMs = REQUEST_TIMEOUT_MS, signal } = {}) {
  const timeout = AbortSignal.timeout(IS_PUBLISHED ? Math.max(timeoutMs, WAKE_TIMEOUT_MS) : timeoutMs);
  const options = { method, signal: signal ? AbortSignal.any([signal, timeout]) : timeout };

  if (body instanceof FormData) {
    options.body = body; // archivos: el navegador pone el Content-Type solo
  } else if (body !== undefined) {
    options.headers = { "Content-Type": "application/json" };
    options.body = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetchAwake(`${API_BASE_URL}${path}`, options);
  } catch (error) {
    // Si la canceló la página, no es un problema de la API: el error se pasa tal cual.
    if (signal?.aborted) throw error;
    const message =
      error.name === "TimeoutError"
        ? "La API tardó demasiado en responder. Inténtalo de nuevo."
        : OFFLINE_MESSAGE;
    throw new ApiError(message);
  }

  const data = await response.json().catch(() => null);
  if (signal?.aborted) throw signal.reason; // se canceló mientras llegaba la respuesta
  if (!response.ok) {
    throw new ApiError(data?.error ?? `La API respondió con un error (${response.status}).`, {
      status: response.status,
      field: data?.field ?? null,
    });
  }
  return data;
}

// --- Fase 1 ------------------------------------------------------------

/** GET /health → { status, model_version } */
export const getHealth = () => request("/health", { timeoutMs: 5000 });

/**
 * POST /predict → { churn, probability, risk_level, model_version }
 * Para poder cancelarla: predict(customer, { signal: controller.signal }),
 * donde controller es un new AbortController(); controller.abort() la cancela.
 */
export const predict = (customer, { signal } = {}) => request("/predict", { method: "POST", body: customer, signal });

// --- Fase 2 ------------------------------------------------------------

/** POST /recommendations → { probability, risk_level, actions: [...] } (recibe lo mismo que /predict) */
export const getRecommendations = (customer) =>
  request("/recommendations", { method: "POST", body: customer });

/** GET /samples → { samples: [{ id, kind, label, customer, actual_churn }] } */
export const getSamples = () => request("/samples");

/** GET /samples/random → un cliente real al azar */
export const getRandomSample = () => request("/samples/random");

/** GET /insights → { kpis, riskiest_group, dimensions, builder, top_risk } */
export const getInsights = () => request("/insights");

// --- Fase 3 ------------------------------------------------------------

/** GET /segments → { algorithm, k, columns, segments: [...] } */
export const getSegments = () => request("/segments");

/** GET /model-info → { churn, segmentation, risk_levels } */
export const getModelInfo = () => request("/model-info");

/** POST /predict/batch → el archivo CSV va en el campo "file" */
export function predictBatch(file) {
  const formData = new FormData();
  formData.append("file", file);
  return request("/predict/batch", { method: "POST", body: formData, timeoutMs: 120000 });
}

/** POST /predict/batch?source=dataset → predice los 7,043 clientes del dataset */
export const predictDataset = () =>
  request("/predict/batch?source=dataset", { method: "POST", timeoutMs: 120000 });
