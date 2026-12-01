# API y Web · Fase 2: lo que la hace destacar

Este documento explica la Fase 2: los clientes de ejemplo, las recomendaciones de retención, los hallazgos del dataset y las páginas que los usan. Es para quien revise el código o lo use desde la web. No hace falta leer el código para entenderlo.

**Responsables:** Joan Acosta ([choanm](https://github.com/choanm)), con Michael ([HeymichaelRD](https://github.com/HeymichaelRD)) en la revisión · Equipo API y Web

**Rama:** `fases-2-y-3` · **Índice de todas las fases:** [api-web-fases.md](api-web-fases.md)

---

## 1. Qué agrega esta fase

La Fase 1 respondía una sola pregunta: *¿qué tan probable es que este cliente se vaya?* La Fase 2 convierte esa respuesta en **decisiones**:

| Pregunta del usuario | Ruta de la API | Página |
|---|---|---|
| ¿Cómo se ve un cliente real de alto riesgo, uno medio y uno leal? | `GET /samples` y `GET /samples/random` | Predecir e Inicio |
| ¿El modelo acertó con ese cliente? | `GET /samples` (campo `actual_churn`) | Predecir |
| ¿Qué le ofrezco para que se quede? | `POST /recommendations` | Predecir e Inicio |
| ¿Qué tienen en común los clientes que se van? | `GET /insights` | Hallazgos e Inicio |

```
                 ┌──────────────────── data_service.py ─────────────────────┐
data/processed ──┤ lee el dataset limpio una sola vez y predice a todos      ├── /samples, /insights
                 └───────────────────────────────────────────────────────────┘
                 ┌──────────────────── recommendations.py ──────────────────┐
cliente ─────────┤ prueba cada acción con el modelo y ordena por efecto      ├── /recommendations
                 └───────────────────────────────────────────────────────────┘
```

| Archivo | Qué hace |
|---|---|
| `src/api/data_service.py` | Lee `data/processed/telco_churn_clean.csv` (o `data/raw`, si no existe), le agrega los conteos de servicios y la predicción del modelo a cada cliente, y arma las respuestas de `/insights` y `/samples`. Todo se calcula **una sola vez**, la primera vez que se pide |
| `src/api/recommendations.py` | Las acciones de retención y el cálculo de cuáles bajan más el riesgo |
| `tests/test_phase2.py` | Las pruebas de las rutas de las fases 2 y 3 |

---

## 2. `GET /samples` y `GET /samples/random`: clientes reales de ejemplo

Devuelven clientes **reales** del dataset, con lo que pasó de verdad. Así la demo no usa datos inventados y la página puede mostrar si el modelo acertó.

| Ejemplo | Cómo se elige |
|---|---|
| Alto riesgo (`kind: "high"`) | Siempre el mismo: `9305-CDSKC`, el cliente con el que abre Predecir. Si no estuviera, el del medio entre los de riesgo alto que se fueron |
| Riesgo medio (`"medium"`) | El del medio (por probabilidad) entre los de riesgo medio que se quedaron |
| Cliente leal (`"loyal"`) | El del medio entre los que tienen contrato de dos años, 60 meses o más y se quedaron |
| Al azar (`/samples/random`) | Cualquier cliente del dataset |

Se elige "el del medio" y no el extremo para que el ejemplo sea **típico** de su grupo, no un caso raro.

**Respuesta:**
```json
{ "samples": [
  { "id": "9305-CDSKC", "kind": "high", "label": "Alto riesgo",
    "customer": { "gender": "Female", "InternetService": "Fiber optic", "OnlineSecurity": "No", "...": "..." },
    "actual_churn": true }
] }
```

`customer` trae los **16 campos del formulario** (los seis servicios de internet uno por uno), no los 12 de la API: la página los carga en el formulario y calcula los conteos antes de enviar, igual que con cualquier cliente.

---

## 3. `POST /recommendations`: cómo retener al cliente

Recibe los mismos 12 campos que `/predict` y responde las acciones que **más bajan el riesgo** de ese cliente.

### Cómo funciona

1. Arma la lista de acciones **que tienen sentido para ese cliente** (no se le ofrece un contrato de dos años a quien ya lo tiene):

   | Acción | Cuándo se prueba | Qué cambia |
   |---|---|---|
   | Ofrecer un contrato de un año | Si el contrato es mes a mes | `Contract: "One year"` |
   | Ofrecer un contrato de dos años | Si el contrato no es de dos años | `Contract: "Two year"` |
   | Pasar el pago a automático | Si no paga en automático | `PaymentMethod: "Credit card (automatic)"` |
   | Sumar un servicio de seguridad o soporte | Si tiene internet y menos de 4 | `SecuritySupportCount + 1` |

   No se ofrece un descuento: con este modelo, bajar el cargo mensual no baja el riesgo.

2. Predice al cliente original y a una copia con cada acción aplicada, **en una sola llamada al modelo**.
3. Descarta las acciones que bajan menos de 1 punto y devuelve **las 3 mejores**, de mayor a menor efecto.

**Ejemplo** (el cliente `9305-CDSKC`, 75% de riesgo):

| Acción | Riesgo después | Baja |
|---|---|---|
| Ofrecer un contrato de dos años | 43% | 32 puntos |
| Ofrecer un contrato de un año | 60% | 15 puntos |
| Pasar el pago a automático | 67% | 8 puntos |

**Respuesta:**
```json
{ "probability": 0.75, "risk_level": "high",
  "actions": [
    { "id": "contract_two_year", "name": "Ofrecer un contrato de dos años",
      "description": "Pasar a un contrato de dos años.",
      "changes": { "Contract": "Two year" },
      "probability": 0.43, "risk_level": "medium", "reduction": 0.32 }
  ] }
```

`changes` dice exactamente qué campos cambia la acción, para que la página pueda **aplicarla al formulario** con un botón.

> [!IMPORTANT]
> Son **simulaciones del modelo**: dicen cuánto baja el riesgo que estima el modelo, no garantizan que el cliente se quede. La página lo aclara al mostrarlas.

---

## 4. `GET /insights`: los hallazgos del dataset

Una sola respuesta con todo lo que necesitan Inicio y Hallazgos:

| Campo | Qué trae | Dónde se usa |
|---|---|---|
| `kpis` | Clientes (7,043), cuántos se fueron (1,869, 26.5%), ingreso mensual (US$456,117) y cuánto se perdió (US$139,131, 30.5%) | Inicio y Hallazgos |
| `riskiest_group` | El grupo más riesgoso: mes a mes, fibra óptica y 12 meses o menos (916 clientes, 70.2% se fue) | Inicio |
| `dimensions` | Para 7 criterios (contrato, antigüedad, internet, método de pago, seguridad y soporte, factura y edad): la tasa de abandono de cada grupo y **el hallazgo en una frase** | El explorador de Hallazgos |
| `builder` | Cuántos clientes hay y cuántos se fueron en **cada combinación** de contrato, internet, antigüedad y método de pago | "Arma un segmento" |
| `top_risk` | Los 3 clientes con más riesgo según el modelo | Inicio |

**El hallazgo en una frase** se arma solo, con el grupo que más se va y el que menos. Por ejemplo, para el contrato: *En «Mes a mes» se va el 42.7% de los clientes; en «Dos años», el 2.8%. Es 15.1 veces más.*

**"Arma un segmento"** no le pregunta a la API cada vez que cambia un filtro: `builder.rows` trae los conteos de todas las combinaciones y la página suma las que coinciden. Así responde al instante.

---

## 5. Las páginas de la Fase 2

### Predecir (`predict.html`, `js/predict.js`)

Lo que se agregó al formulario en vivo de la Fase 1:

- **Clientes de ejemplo:** botones *Alto riesgo*, *Riesgo medio*, *Cliente leal* y *Al azar*. Cargan el cliente en el formulario.
- **¿El modelo acertó?** Mientras no se cambie ningún dato del ejemplo, la página compara la predicción con lo que pasó de verdad. Al cambiar algo, el resultado pasa a llamarse "Simulación" y el aviso se oculta, porque ya no es el cliente real.
- **Recomendaciones:** las 3 acciones de `/recommendations`, con una barra "de → a" y un botón que **aplica la acción al formulario**. Un mensaje flotante permite deshacerla.
- **Antes → ahora:** al simular, la página muestra cuánto cambió el riesgo respecto al cliente original.

### Inicio (`index.html`, `js/index.js`)

- **Tarjeta con un cliente real**, que cambia cada 5 segundos: su anillo de probabilidad, el ingreso en riesgo y la mejor acción para retenerlo. Se detiene al pasar el puntero o si la persona pidió menos animaciones.
- **El problema en números** y las barras por tipo de contrato, de `/insights`.
- **Los 3 clientes con más riesgo**, con su segmento y su probabilidad.
- Si la API está apagada, se quedan las cifras escritas en el HTML: la página nunca se ve vacía.

### Hallazgos (`insights.html`, `js/insights.js`)

- **Cifras clave** del dataset.
- **Explorador:** una pestaña por criterio, el hallazgo en una frase y un gráfico de barras con la tasa de abandono de cada grupo, con una línea en el promedio. También se puede ver como tabla. Los gráficos son HTML y CSS, sin librerías.
- **Arma un segmento:** se combinan contrato, internet, antigüedad y método de pago, y se ve cuántos clientes tiene ese grupo y cuántos se fueron, comparado con el promedio.
- **Segmentos de K-Means** (de la Fase 3, ver [api-fase3.md](api-fase3.md)).

---

## 6. Decisiones para revisar

| # | Decisión | Por qué | Si se prefiere lo contrario |
|---|---|---|---|
| 1 | **Los ejemplos son clientes reales** y fijos, no inventados | La demo es creíble y se puede mostrar si el modelo acertó | Cambiar `HIGH_RISK_EXAMPLE` o los filtros en `samples()` |
| 2 | **Solo 5 acciones de retención**, con cambios simples | Son acciones que una empresa de telecomunicaciones puede ofrecer de verdad, y se entienden sin explicación | Agregar acciones en `_actions()` de `recommendations.py` |
| 3 | **Se muestran 3 acciones como máximo**, y solo si bajan 1 punto o más | Más opciones confunden; una acción que no cambia nada no ayuda | `MAX_ACTIONS` y `MIN_REDUCTION` en `recommendations.py` |
| 4 | **Los conteos de "Arma un segmento" se envían todos juntos** | La página responde al instante, sin esperar a la API en cada clic | Una ruta que reciba los filtros y responda el conteo |

---

## 7. Cómo probarlo

```powershell
pytest
```

Deben pasar **132 pruebas** en total. Las de esta fase están en `tests/test_phase2.py`: que las cifras de `/insights` coincidan con el dataset, que los ejemplos sean del nivel que dicen, que las recomendaciones bajen de verdad el riesgo y vengan ordenadas, y que no se ofrezca lo que el cliente ya tiene.

**A mano**, con la API encendida:

```powershell
Invoke-RestMethod http://127.0.0.1:5000/samples
Invoke-RestMethod http://127.0.0.1:5000/insights
Invoke-RestMethod http://127.0.0.1:5000/recommendations -Method Post -ContentType "application/json" -Body '{"gender":"Female","SeniorCitizen":0,"Partner":"No","Dependents":"No","tenure":8,"InternetService":"Fiber optic","Contract":"Month-to-month","PaperlessBilling":"Yes","PaymentMethod":"Electronic check","MonthlyCharges":99.65,"SecuritySupportCount":1,"StreamingServicesCount":2}'
```
