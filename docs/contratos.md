# 📜 Contratos entre equipos

> [← Volver al README](../README.md)

Lo que cada equipo **entrega** al siguiente. Con esto definido, todos pueden trabajar en paralelo sin esperarse.

| Entrega | De → Para | Archivo / endpoint | Estado |
|---|---|---|---|
| Datos limpios | Limpieza y EDA → Modelos | `data/processed/telco_churn_clean.csv` (lo genera `src/cleaning/clean_data.py`) | Listo |
| Segmentación de clientes | Modelos → API, Power BI | `models/telco_customer_segments.joblib` y `models/segments_info.json` (K-Means, k=4) | Listo; la API ya lo usa |
| Modelo de churn | Modelos → API | `models/telco_churn_logistic.joblib` (regresión logística, 12 campos) y `models/churn_model_info.json` (umbral `0.325`) | Listo; la API ya lo usa |
| Datos para el dashboard | Limpieza y EDA, Modelos → Power BI | `data/output/telco_churn_dashboard.csv` (lo genera `src/cleaning/clean_data.py`) y `data/output/telco_churn_dashboard_with_models.csv` (los mismos datos más `churn_probability`, `predicted_churn`, `segment` y `segment_name`, de Modelos) | Listo |
| Datos actualizados | RPA → Power BI | [`telco_churn_rpa.csv`](https://raw.githubusercontent.com/HeymichaelRD/customer-churn-analysis/rpa-data/telco_churn_rpa.csv), en la rama `rpa-data` (lo genera `src/rpa/rpa_telco_churn.py`): las mismas columnas de `telco_churn_dashboard_with_models.csv` más `FechaActualizacion`. Los clientes sin cambios conservan las predicciones de Modelos; los nuevos o con cambios se predicen con los modelos de `models/` | Listo |
| Predicción | API → Web | `GET /health` y `POST /predict` | v3: 12 campos, con la regresión logística y el segmento (ver [abajo](#-contrato-api--web-v3)) |

---

## 🧩 Segmentación de clientes

El profesor pidió que, **antes** del modelo de churn, el equipo de Modelos segmentara a los clientes con **K-Means**. Los segmentos describen a los clientes y ayudan a decidir qué hacer con cada grupo: se muestran en la página web y van en los datos del dashboard.

| Qué | Detalle |
|---|---|
| **Modelo** | Un `Pipeline` de scikit-learn (escalado + one-hot + `KMeans`, `random_state=42`) en `models/telco_customer_segments.joblib`. Con `predict`, devuelve el número de segmento de cada cliente |
| **Columnas** | `tenure`, `MonthlyCharges`, `Contract` e `InternetService`. **Nunca** `Churn`, porque es aprendizaje no supervisado |
| **Número de segmentos** | `k = 4` (silueta 0.396), por el tamaño de los grupos: ninguno tiene menos del 21% de los clientes |
| **Nombres** | En `models/segments_info.json`, con una descripción, cuántos clientes tiene y su tasa de abandono. Los números (0, 1, 2…) pueden cambiar si se vuelve a entrenar: usen `name` |
| **Para Power BI** | El segmento de cada cliente va en `data/output/telco_churn_dashboard_with_models.csv` |
| **En el modelo de churn** | El segmento **no** entra como columna: sirve para describir a los clientes y actuar |

Un segmento de `models/segments_info.json`:

```json
{
  "algorithm": "KMeans",
  "k": 4,
  "columns": [
    "tenure",
    "MonthlyCharges",
    "Contract",
    "InternetService"
  ],
  "segments": [
    {
      "id": 2,
      "name": "Fibra en riesgo",
      "description": "Antigüedad mediana 13 meses; cargo mensual mediano $85.30; 100.0% fibra óptica; 96.0% contrato de mes a mes; churn observado 56.7%.",
      "customers": 1931,
      "churn_rate": 0.5665
    }
  ]
}
```

---

## 📝 Contrato API → Web (v3)

**Conexión:** la API habla en JSON. En tu computadora corre en `http://localhost:5000`; publicada, en `https://customer-churn-talendig.onrender.com`. Solo acepta llamadas de la página web (`http://localhost:8000`, `http://127.0.0.1:8000` o `https://heymichaelrd.github.io`).

**Modelos:** en el `.env`, `MODEL_PATH=models/telco_churn_logistic.joblib` (ver `.env.example`). El umbral sale de `models/churn_model_info.json` y los nombres de los segmentos, de `models/segments_info.json`. Si `MODEL_PATH` no está definida, la API usa un modelo de prueba y `model_version` es `"demo"`. Con `REQUIRE_MODEL=1`, si falta un modelo la API no arranca.

**Cambios desde v1:** la petición pasa de 19 a 12 campos. Ya no se envían `PhoneService`, `MultipleLines`, `TotalCharges` ni los seis servicios de internet por separado; en su lugar van dos conteos que calcula la página. La respuesta agrega `segment`. El umbral pasa de `0.50` a `0.325`. (La v2, con el segmento y los 19 campos, no llegó a `main`.)

### `GET /health`: ¿está encendida la API?

```json
{ "status": "ok", "model_version": "telco_churn_logistic" }
```

`model_version` es el nombre del archivo del modelo, o `"demo"` si la API usa el modelo de prueba.

### `POST /predict`: riesgo de abandono de un cliente

**Petición:** exactamente los 12 campos de `input_columns` en `models/churn_model_info.json`, con los **mismos nombres y valores** del dataset (en inglés y con las mismas mayúsculas). Si llega un campo que no está en esta tabla (por ejemplo `customerID`, `TotalCharges` u `OnlineBackup`), la API responde `400`.

| Campo | Tipo | Valores permitidos |
|---|---|---|
| `gender` | texto | `"Female"`, `"Male"` |
| `SeniorCitizen` | entero | `0` (no), `1` (sí) |
| `Partner`, `Dependents`, `PaperlessBilling` | texto | `"Yes"`, `"No"` |
| `tenure` | entero | `0` o más (meses como cliente) |
| `InternetService` | texto | `"DSL"`, `"Fiber optic"`, `"No"` |
| `Contract` | texto | `"Month-to-month"`, `"One year"`, `"Two year"` |
| `PaymentMethod` | texto | `"Electronic check"`, `"Mailed check"`, `"Bank transfer (automatic)"`, `"Credit card (automatic)"` |
| `MonthlyCharges` | número | mayor que `0` |
| `SecuritySupportCount` | entero | de `0` a `4`: cuántos de `OnlineSecurity`, `OnlineBackup`, `DeviceProtection` y `TechSupport` son `"Yes"` |
| `StreamingServicesCount` | entero | de `0` a `2`: cuántos de `StreamingTV` y `StreamingMovies` son `"Yes"` |

**Los dos conteos los calcula la página** a partir de los seis servicios del formulario. Solo cuenta `"Yes"`: `"No"` y `"No internet service"` cuentan `0`.

**Regla de coherencia** (si no se cumple, la API responde `400`): si `InternetService` es `"No"`, los dos conteos deben ser `0`.

Ejemplo (el primer cliente del dataset: de sus servicios de internet solo tiene `OnlineBackup`):

```json
{
  "gender": "Female",
  "SeniorCitizen": 0,
  "Partner": "Yes",
  "Dependents": "No",
  "tenure": 1,
  "InternetService": "DSL",
  "Contract": "Month-to-month",
  "PaperlessBilling": "Yes",
  "PaymentMethod": "Electronic check",
  "MonthlyCharges": 29.85,
  "SecuritySupportCount": 1,
  "StreamingServicesCount": 0
}
```

**Respuesta** (`200`; los valores son ilustrativos):

```json
{
  "churn": true,
  "probability": 0.63,
  "risk_level": "high",
  "segment": {
    "id": 2,
    "name": "Fibra en riesgo",
    "description": "Antigüedad mediana 13 meses; cargo mensual mediano $85.30; 100.0% fibra óptica; 96.0% contrato de mes a mes; churn observado 56.7%."
  },
  "model_version": "telco_churn_logistic"
}
```

| Campo | Significado |
|---|---|
| `churn` | `true` si el modelo predice que el cliente **abandona**: `probability` es `0.325` o más (el umbral de `models/churn_model_info.json`; `0.50` con el modelo de prueba) |
| `probability` | Probabilidad de abandono, de `0` a `1`, con 2 decimales |
| `risk_level` | `"low"` (menos de 0.325), `"medium"` (de 0.325 a menos de 0.60) o `"high"` (0.60 o más). `"medium"` empieza en el umbral del modelo: con el modelo real, `churn` es `true` si el riesgo es medio o alto |
| `segment` | Segmento K-Means del cliente: `id` (de `0` a `3`), `name` y `description`, tomados de `models/segments_info.json`. El K-Means usa `tenure`, `MonthlyCharges`, `Contract` e `InternetService` (`"columns"` en ese archivo). Es `null` si la API no tiene el modelo de segmentación. **No usen el `id` para elegir textos o colores:** puede cambiar si se vuelve a entrenar el modelo; usen `name` |
| `model_version` | `"demo"` o el nombre del archivo del modelo real |

### Errores

| Código | Cuándo | Respuesta |
|---|---|---|
| `400` | Falta o sobra un campo, el tipo o el valor no es válido, o se rompe la regla de coherencia | `{"error": "El campo Contract tiene un valor no permitido", "field": "Contract"}` |
| `404` | La ruta no existe | `{"error": "Esa ruta no existe en la API"}` |
| `405` | La ruta existe, pero no con ese método (por ejemplo, `GET /predict`) | `{"error": "Esa ruta no acepta este método (GET/POST)"}` |
| `500` | Falla la API o el modelo | `{"error": "Error interno de la API"}` |

Los mensajes van en español porque la página se los muestra al usuario. `field` sirve para marcar en rojo el campo del formulario. Es `null` cuando el problema no es de un campo, por ejemplo si lo que llega no es un JSON.

El detalle de cómo valida la API (orden de las revisiones y casos especiales) está en [docs/api-fase1.md](api-fase1.md).

**Acordado con otros equipos:**

1. **Modelos:** el modelo recibe 12 campos; la página calcula los dos conteos de servicios antes de enviar (`src/modeling/README_modeling.md`, "Integración con API").
2. **Modelos:** `churn` es `true` desde `0.325` (`models/churn_model_info.json`).
3. **Modelos:** `POST /predict` devuelve el segmento del cliente (`segment`, K-Means con k=4 sobre `tenure`, `MonthlyCharges`, `Contract` e `InternetService`).

**Niveles de riesgo:** `"medium"` empieza en el umbral de Modelos (0.325) y `"high"`, en 0.60. Si Modelos cambia el umbral, hay que cambiar también `MEDIUM_FROM` (`model_service.py`), los textos de la web y la columna `risk_level` de Power BI.

### Las demás rutas (fases 2 y 3)

Todas responden JSON. Los errores tienen la misma forma que en `/predict`.

| Ruta | Para qué | Respuesta |
|---|---|---|
| `POST /recommendations` | Las acciones de retención que más bajan el riesgo. Recibe los mismos 12 campos que `/predict` | `{ probability, risk_level, actions: [{ id, name, description, changes, probability, risk_level, reduction }] }`, con 3 acciones como máximo, de mayor a menor `reduction`. `changes` dice qué campos cambia la acción, por ejemplo `{"Contract": "One year"}` |
| `GET /samples` | Clientes reales de ejemplo: alto riesgo, riesgo medio y leal | `{ samples: [{ id, kind, label, customer, actual_churn }] }`. `customer` trae los campos del **formulario** (con los seis servicios uno por uno); la página calcula los conteos antes de enviar |
| `GET /samples/random` | Un cliente real al azar | Un objeto como los de `samples` |
| `GET /insights` | Cifras de Inicio y Hallazgos | `{ kpis, riskiest_group, dimensions, builder, top_risk }`. `dimensions`: la tasa de abandono por criterio, con su hallazgo en una frase. `builder`: conteos por cada combinación de contrato, internet, antigüedad y método de pago. `top_risk`: los 3 clientes con más riesgo |
| `GET /segments` | Los segmentos de K-Means | `{ algorithm, k, columns, segments: [{ id, name, description, customers, share, churn_rate, avg_probability }] }` |
| `GET /model-info` | El modelo de churn: algoritmo, métricas y qué pesa más (`effects`: cuánto cambia la probabilidad al cambiar un dato, de mayor a menor) | `{ churn: { version, demo, algorithm, threshold, metrics, test_customers, effects, ... }, segmentation, risk_levels }` |
| `POST /predict/batch` | Predice todos los clientes de un CSV (campo `file`, hasta 5 MB). Con `?source=dataset` y sin archivo, predice los 7,043 clientes del dataset | `{ source, summary, results, errors, model_version }`. `results` va ordenado por probabilidad, de mayor a menor. `errors` lista las filas que no pasaron la validación (las primeras 50) |

**El CSV de `POST /predict/batch`** puede traer los 12 campos del contrato, o las columnas originales del dataset: en ese caso, la API calcula los dos conteos con los seis servicios. `customerID` y `Churn` son opcionales. Si viene `Churn` (`Yes`/`No` o `1`/`0`), cada fila dice si el modelo acertó. Acepta CSV en UTF-8 y en latin-1 (como lo guarda Excel en español). Las demás columnas se ignoran. Cada fila se valida con las mismas reglas de `/predict`: las filas con error se informan y no detienen el resto. Si faltan columnas, el archivo no es `.csv` o tiene más de 20,000 filas, la API responde `400`; si pesa más de 5 MB, `413`.
