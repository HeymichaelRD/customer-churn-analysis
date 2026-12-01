# API y Web · Fase 3: modelos reales, segmentos y predicción por lotes

Este documento explica la Fase 3: cómo se conectaron los modelos del equipo de Modelos, los segmentos de K-Means, la información del modelo y la predicción por lotes, con las páginas que los usan. Es para quien revise el código o lo use desde la web.

**Responsables:** Joan Acosta ([choanm](https://github.com/choanm)), con Michael ([HeymichaelRD](https://github.com/HeymichaelRD)) en la revisión · Equipo API y Web

**Rama:** `fases-2-y-3` · **Índice de todas las fases:** [api-web-fases.md](api-web-fases.md)

---

## 1. Qué agrega esta fase

| Qué | Ruta de la API | Página |
|---|---|---|
| El modelo real de churn y el segmento de cada cliente | `POST /predict` (campo `segment`) | Predecir |
| Los 4 segmentos de K-Means con su tamaño y su abandono | `GET /segments` | Hallazgos |
| Qué modelo se usa, qué tan bien predice y qué pesa más | `GET /model-info` | Sobre el proyecto |
| El riesgo de muchos clientes a la vez | `POST /predict/batch` | Por lotes |

| Archivo | Qué hace |
|---|---|
| `src/api/model_service.py` | Carga el modelo de churn y el K-Means, revisa que sean compatibles con el contrato y describe el modelo para `/model-info` |
| `src/api/model_effects.py` | Calcula qué datos pesan más en el riesgo, en puntos de probabilidad |
| `src/api/batch.py` | Lee el CSV, valida cada fila y predice a todos juntos |
| `src/api/data_service.py` | Arma `/segments` con `models/segments_info.json` y las predicciones del dataset |
| `tests/test_models.py` y `tests/test_phase2.py` | Las pruebas de los modelos reales y de las rutas de esta fase |

---

## 2. Los modelos reales

### El modelo de churn

| | |
|---|---|
| **Algoritmo** | Regresión logística, elegida por el equipo de Modelos porque superó al Random Forest en F1 en cinco divisiones distintas de los datos |
| **Archivo** | `models/telco_churn_logistic.joblib`, configurado con `MODEL_PATH` en el `.env` |
| **Entradas** | 12 campos (`input_columns` en `models/churn_model_info.json`). Dos son conteos de servicios que calcula la página antes de enviar |
| **Umbral** | `churn: true` desde **0.325**, leído de `models/churn_model_info.json`. Si Modelos lo cambia en el JSON, la API lo toma sin cambiar código |
| **Métricas** (1,409 clientes que el modelo no vio) | Exactitud 74.7% · Sensibilidad 73.5% · Precisión 51.7% · F1 0.607 |

### La segmentación (K-Means)

| | |
|---|---|
| **Algoritmo** | K-Means con 4 grupos (`random_state` 42) |
| **Archivo** | `models/telco_customer_segments.joblib`, con los nombres en `models/segments_info.json` |
| **Columnas** | Solo 4: `tenure`, `MonthlyCharges`, `Contract` e `InternetService` (`"columns"` en el JSON). La API le pasa solo esas |

| Segmento | Clientes | Se fue |
|---|---|---|
| Conexión consolidada | 1,966 | 11.9% |
| DSL por fidelizar | 1,618 | 26.5% |
| Fibra en riesgo | 1,931 | 56.7% |
| Telefonía estable | 1,528 | 7.4% |

### Protecciones al cargar

Los modelos se cargan **una sola vez, al arrancar la API**. Antes de aceptar peticiones, la API revisa:

| Revisión | Si falla |
|---|---|
| El archivo de `MODEL_PATH` existe | Usa el modelo de prueba y la web muestra "Modo demostración". Con `REQUIRE_MODEL=1`, no arranca |
| El modelo tiene `predict_proba` y espera los 12 campos del contrato, en orden | No arranca y dice qué columnas faltan o sobran |
| El umbral del JSON es un número entre 0 y 1 | No arranca |
| Cada segmento que puede devolver el K-Means (0 a 3) tiene su nombre en `segments_info.json` | No arranca: es mejor que mostrar el nombre de otro segmento |
| Las columnas del K-Means son campos del contrato | No arranca |

Así, si alguien vuelve a entrenar un modelo sin actualizar su JSON, el error aparece al encender la API y no como predicciones equivocadas en la demo.

> [!NOTE]
> Una prueba predice los 7,043 clientes y comprueba que el segmento coincide **al 100%** con el CSV del equipo de Modelos (`data/output/telco_churn_model_output.csv`), y que la probabilidad es la misma que da el modelo con los conteos de Modelos.

---

## 3. `GET /segments`

```json
{ "algorithm": "KMeans", "k": 4, "columns": ["tenure", "MonthlyCharges", "Contract", "InternetService"],
  "segments": [
    { "id": 2, "name": "Fibra en riesgo", "description": "Antigüedad mediana 13 meses; …",
      "customers": 1931, "share": 0.2742, "churn_rate": 0.5665, "avg_probability": 0.5804 }
  ] }
```

- `share` es la parte de los clientes que está en ese segmento.
- `churn_rate` es cuántos se fueron de verdad; `avg_probability`, el riesgo promedio que estima el modelo.
- Sin modelo de segmentación, responde `{"segments": []}` y la página oculta la sección.

> [!IMPORTANT]
> La web usa el **nombre** del segmento, nunca el `id`: si se vuelve a entrenar el K-Means, los números pueden cambiar de grupo.

---

## 4. `GET /model-info`

Todo lo que muestra Sobre el proyecto:

```json
{ "churn": {
    "version": "telco_churn_logistic", "demo": false,
    "algorithm": "Regresión logística", "variant": "…", "selection_reason": "…",
    "threshold": 0.325, "input_columns": ["gender", "…"],
    "metrics": { "precision": 0.517, "recall": 0.735, "f1": 0.607, "accuracy": 0.7473 },
    "test_customers": 1409, "confusion_matrix": [[778, 257], [99, 275]],
    "effects": [ { "field": "InternetService", "label": "Fibra óptica en vez de DSL", "delta": 0.18 } ] },
  "segmentation": { "available": true, "algorithm": "KMeans", "k": 4, "columns": ["…"] },
  "risk_levels": { "medium_from": 0.325, "high_from": 0.6 } }
```

### Qué pesa más en el riesgo (`effects`)

Para cada dato, la API toma a los 7,043 clientes, **cambia solo ese dato** (por ejemplo, el contrato de mes a mes a dos años) y compara la probabilidad promedio antes y después. El resultado se lee en puntos de probabilidad:

| Cambio | Efecto promedio |
|---|---|
| Fibra óptica en vez de DSL | +18.0 pts |
| Contrato de dos años en vez de mes a mes | −17.8 pts |
| Contrato de un año en vez de mes a mes | −10.3 pts |
| Un servicio más de streaming | +6.7 pts |
| Cheque electrónico en vez de tarjeta automática | +5.8 pts |
| Factura electrónica (sin papel) | +4.9 pts |
| 12 meses más como cliente | −4.8 pts |
| Adulto mayor | +3.6 pts |
| Hombre en vez de mujer | −0.3 pts |

**¿Por qué no se muestran los coeficientes de la regresión?** Porque dependen del escalado interno, se repiten para cada valor (*mes a mes +* y *dos años −* son la misma información) y no se pueden leer como un cambio en el riesgo. Este método se entiende sin saber estadística y sirve para cualquier modelo, si el equipo de Modelos cambia de algoritmo.

Los cambios de servicios de internet solo se aplican a clientes con internet, para no crear combinaciones que el contrato no permite. El cálculo tarda menos de un segundo y se hace una sola vez por modelo.

---

## 5. `POST /predict/batch`

Predice todos los clientes de un CSV (campo `file`), o los 7,043 del dataset con `?source=dataset`.

### Qué acepta

| | |
|---|---|
| **Columnas** | Las del dataset original (con los seis servicios: la API calcula los conteos) **o** los 12 campos del contrato. `customerID` y `Churn` son opcionales. Las demás columnas se ignoran |
| **Codificación** | UTF-8 (con o sin la marca que agrega Excel) y latin-1, como guarda Excel en español |
| **Separador** | Coma, o punto y coma con decimales con coma (`89,10`), como guarda Excel en algunos equipos |
| **Servicios** | Solo `Yes`, `No` o `No internet service`. Con otro valor, la fila sale con error |
| **`Churn`** | `Yes`/`No` o `1`/`0`, sin importar mayúsculas. Si viene, cada fila dice si el modelo acertó |
| **Límites** | 5 MB por archivo (si no, `413`) y 20,000 filas (si no, `400`). El archivo debe ser `.csv` |

### Cómo funciona

1. Lee el CSV como texto y revisa las columnas. Si falta alguna, responde `400` diciendo cuáles.
2. Convierte cada celda al tipo del contrato (`"12"` → `12`). Si no se puede, deja el texto: la validación lo rechaza con un mensaje claro.
3. **Valida cada fila con las mismas reglas de `/predict`.** Una fila con error se guarda con su número de línea y su mensaje, pero no detiene a las demás.
4. Predice todas las filas válidas **en una sola llamada al modelo**: los 7,043 clientes tardan alrededor de un segundo.
5. Ordena de mayor a menor riesgo y arma el resumen.

### Respuesta

```json
{ "source": "clientes.csv", "model_version": "telco_churn_logistic",
  "summary": { "rows": 7043, "predicted": 7043, "errors": 0, "churn": 2481,
               "by_risk": { "high": 1047, "medium": 1618, "low": 4378 },
               "revenue_at_risk": 139161.93, "avg_probability": 0.2654, "accuracy": 0.7725 },
  "results": [ { "row": 3382, "id": "5178-LMXOP", "probability": 0.86, "risk_level": "high", "churn": true,
                 "segment": "Fibra en riesgo", "MonthlyCharges": 95.1, "revenue_at_risk": 81.79,
                 "actual_churn": true, "customer": { "...": "los 12 campos" } } ],
  "errors": [ { "row": 15, "field": "tenure", "error": "El campo tenure debe ser un número entero" } ] }
```

- `revenue_at_risk` es el **cargo mensual × la probabilidad**: el ingreso que se espera perder.
- `accuracy` solo aparece si el CSV trae `Churn`. Con el dataset completo es 77.3%, pero **no es una medida justa del modelo**, porque incluye clientes con los que se entrenó. La medida justa es la de `/model-info` (74.7%).
- `errors` lista las primeras 50 filas con error; `summary.errors` dice el total.

---

## 6. Las páginas de la Fase 3

### Por lotes (`batch.html`, `js/batch.js`)

- **Zona para soltar el archivo**, con los botones *Elegir archivo*, *Usar el dataset completo* y *Plantilla* (un CSV de ejemplo con el formato correcto).
- **Resumen** en cuatro cifras: clientes analizados, cuántos se irían según el modelo, ingreso en riesgo y acierto del modelo (si el CSV trae `Churn`).
- **Barra de clientes por nivel de riesgo** (alto, medio y bajo).
- **Tabla ordenada por riesgo**, con filtro por nivel, buscador por ID, cargo mensual, ingreso en riesgo, segmento y, si se sabe, qué pasó de verdad.
- **Cada fila abre al cliente en Predecir** (`predict.html#cliente=…`), para simular qué lo retendría. Los datos viajan en la dirección de la página; no se guardan en ningún lado.
- **Descargar CSV** con los resultados, listo para abrir en Excel.
- Las filas con error se listan aparte, con su número de línea.

### Sobre el proyecto (`about.html`, `js/about.js`)

- **Qué tan bien predice:** el algoritmo, por qué se eligió y las métricas **explicadas en palabras** (por ejemplo, *detecta 74 de cada 100 clientes que se van*).
- **Qué pesa más en el riesgo:** un gráfico de barras hacia la izquierda (baja el riesgo) y hacia la derecha (lo sube), en puntos de probabilidad.
- Con el modelo de prueba, la página lo dice y no muestra métricas que no existen.

### Predecir y Hallazgos

- **Predecir** muestra el segmento del cliente, con su nombre y su descripción. Se oculta si la API no tiene segmentación.
- **Hallazgos** muestra los 4 segmentos con su tamaño, su tasa de abandono real y el riesgo promedio que estima el modelo.

---

## 7. Decisiones para revisar

| # | Decisión | Por qué | Si se prefiere lo contrario |
|---|---|---|---|
| 1 | **La API no arranca si un modelo no coincide con su JSON** | Un error al encender se ve y se corrige; una predicción equivocada en la demo, no | Quitar las revisiones en `_load_churn_model` y `_load_segments` |
| 2 | **Qué pesa más se mide en puntos de probabilidad**, no con los coeficientes | Se entiende sin saber estadística y sirve para cualquier modelo | Volver a los coeficientes en `/model-info` |
| 3 | **El CSV acepta dos formatos** (dataset original o contrato) | Se puede subir el dataset tal cual, sin prepararlo | Aceptar solo los 12 campos |
| 4 | **Una fila con error no detiene el lote** | Con miles de clientes, un dato mal escrito no debe impedir ver los demás | Rechazar el archivo entero si hay un error |
| 5 | **Límites de 5 MB y 20,000 filas** | El dataset completo pesa menos de 1 MB; los límites evitan que un archivo enorme cuelgue la API | `MAX_CONTENT_LENGTH` en `app.py` y `MAX_ROWS` en `batch.py` |

---

## 8. Cómo probarlo

```powershell
pytest
```

Deben pasar **132 pruebas**. Las de esta fase cubren la carga de los modelos reales y cada una de sus protecciones, la coincidencia con el equipo de Modelos en los 7,043 clientes, `/segments`, `/model-info` (con el modelo real y con el de prueba, y que los efectos tengan sentido) y los lotes: los dos formatos, filas con error, archivos vacíos, sin columnas, que no son CSV, de más de 5 MB o guardados por Excel en latin-1.

**A mano**, con la API encendida:

```powershell
Invoke-RestMethod http://127.0.0.1:5000/segments
Invoke-RestMethod http://127.0.0.1:5000/model-info
Invoke-RestMethod "http://127.0.0.1:5000/predict/batch?source=dataset" -Method Post
```

En la web, abre **Por lotes** y pulsa *Usar el dataset completo*.
