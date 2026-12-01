# 🔌🌐 API y Web: documentación de todas las fases

Este es el punto de partida para entender lo que construyó el equipo API y Web: qué se hizo en cada fase, dónde está el detalle y cómo probarlo. El plan original (objetivos, reparto y reglas de trabajo) está en [plan-api-web.md](plan-api-web.md).

**Equipo API y Web:** Michael ([HeymichaelRD](https://github.com/HeymichaelRD)), Christopher ([chpujols-DS07](https://github.com/chpujols-DS07)), Joan Acosta ([choanm](https://github.com/choanm)) y Tancredi ([tancredi22](https://github.com/tancredi22)).

---

## 🗺️ Resumen

| Fase | Qué se entregó | Documento | Estado |
|---|---|---|---|
| **0. Preparación** | La base de la API (`/health`), las 5 páginas con su diseño, los archivos compartidos y el contrato v1 | Esta página (abajo) | ✅ |
| **1. Primera versión completa** | `POST /predict` con su validación y sus pruebas; la página Predecir con el formulario en vivo | [api-fase1.md](api-fase1.md) | ✅ |
| **2. Lo que la hace destacar** | Clientes de ejemplo, recomendaciones de retención y hallazgos del dataset; las páginas Inicio y Hallazgos | [api-fase2.md](api-fase2.md) | ✅ |
| **3. Modelos reales, segmentos y lotes** | El modelo de churn y el K-Means del equipo de Modelos, los segmentos, la información del modelo y la predicción por lotes; las páginas Por lotes y Sobre el proyecto | [api-fase3.md](api-fase3.md) | ✅ |
| **4. Pulido y demo** | Revisar celular, accesibilidad y textos; guion de la demo; publicar en internet (opcional) | Esta página (abajo) | ⏳ |

---

## 🧭 Cómo se conecta todo

```mermaid
flowchart LR
    U["👤 Usuario"] --> WEB["🌐 Página web<br/>web/ · puerto 8000"]
    WEB -- "JSON" --> API["🔌 API Flask<br/>src/api/ · puerto 5000"]
    API --> CHURN[("🤖 Modelo de churn<br/>regresión logística")]
    API --> SEG[("🧩 Segmentación<br/>K-Means k=4")]
    API --> DATA[("🗂️ Dataset limpio<br/>data/processed")]
```

- La web **nunca** lee los modelos ni los datos: todo pasa por la API.
- La API carga los modelos **una sola vez**, al arrancar, y revisa que sean compatibles con el contrato. Si algo no cuadra, no arranca y dice por qué.
- Sin el modelo real, la API usa un **modelo de prueba** y la web muestra el aviso "Modo demostración".

---

## 🔌 Todas las rutas de la API

| Ruta | Fase | Para qué |
|---|---|---|
| `GET /health` | 0 | ¿Está encendida la API? ¿Qué modelo usa? |
| `POST /predict` | 1 (y 3: `segment`) | Riesgo de un cliente: `churn`, `probability`, `risk_level`, `segment`, `model_version` |
| `GET /samples` | 2 | Clientes reales de ejemplo: alto riesgo, riesgo medio y leal |
| `GET /samples/random` | 2 | Un cliente real al azar |
| `POST /recommendations` | 2 | Las 3 acciones que más bajan el riesgo de un cliente |
| `GET /insights` | 2 | Cifras clave, abandono por criterio, "Arma un segmento" y los 3 clientes con más riesgo |
| `GET /segments` | 3 | Los 4 segmentos de K-Means, con su tamaño y su abandono |
| `GET /model-info` | 3 | Algoritmo, umbral, métricas y qué pesa más en el riesgo |
| `POST /predict/batch` | 3 | El riesgo de todos los clientes de un CSV, o del dataset completo |

El contrato exacto (campos, valores y errores) está en [Contratos entre equipos](contratos.md). Todos los errores responden JSON con la misma forma: `{"error": "mensaje en español", "field": "campo o null"}`.

---

## 🌐 Todas las páginas

| Página | Fases | Qué ofrece |
|---|---|---|
| **Inicio** (`index.html`) | 0, 2 | El problema en números, cómo funciona en 3 pasos, un cliente real que cambia cada 5 segundos y los 3 clientes con más riesgo |
| **Predecir** (`predict.html`) | 1, 2, 3 | Formulario en vivo y simulador; clientes de ejemplo y si el modelo acertó; recomendaciones que se aplican con un botón; el segmento del cliente |
| **Por lotes** (`batch.html`) | 3 | Subir un CSV o usar el dataset completo; resumen, clientes por nivel de riesgo, tabla ordenada con filtro y buscador, descarga en CSV |
| **Hallazgos** (`insights.html`) | 2, 3 | Cifras clave, explorador por criterio, "Arma un segmento" y los segmentos de K-Means |
| **Sobre el proyecto** (`about.html`) | 0, 3 | Cómo se hizo, las métricas del modelo en palabras y qué pesa más en el riesgo |

---

## 🧱 Fase 0: Preparación

Lo que se hizo antes de la primera ruta de verdad, para que el resto del equipo pudiera trabajar en paralelo:

- **La API base** (`src/api/app.py`): Flask con CORS limitado a la página (`localhost:8000` y `127.0.0.1:8000`), respuestas JSON con tildes y `GET /health`.
- **Las 5 páginas** con el encabezado, el pie, los textos fijos y su hoja de estilos, sacadas del prototipo de Michael (estilo Apple, modo claro y oscuro, barra de íconos en el celular). Lo que faltaba estaba marcado con un recuadro "Fase 2" o "Fase 3".
- **Los archivos compartidos** de la web, para no repetir código:

  | Archivo | Qué hace |
  |---|---|
  | `js/config.js` | La dirección de la API y el tiempo de espera |
  | `js/api.js` | Todas las llamadas a la API, con tiempos de espera y errores en español |
  | `js/labels.js` | Los textos en español de cada campo y valor, y el formato de números y dinero |
  | `js/ui.js` | Los componentes del diseño: anillo de probabilidad, etiqueta de riesgo, control segmentado, mensajes flotantes, globos de ayuda y descarga de archivos |
  | `js/common.js` | El indicador "API conectada", el aviso de modo demostración y el botón de modo claro u oscuro |
  | `js/theme.js` | Aplica el tema guardado antes de dibujar la página, para que no parpadee |
  | `css/base.css` | Colores, letras, sombras y componentes como variables, en modo claro y oscuro |

- **El contrato v1** entre la API y la web (hoy en [contratos.md](contratos.md)).

---

## 📈 Cómo cambió el contrato

| Versión | Cambio | Por qué |
|---|---|---|
| v1 | `POST /predict` recibe los 19 campos del dataset | El primer acuerdo, antes de tener el modelo real |
| v2 | Se agrega `segment` a la respuesta | El profesor pidió segmentar a los clientes con K-Means |
| v3 | `POST /predict` recibe **12 campos**: sin `PhoneService`, `MultipleLines` ni `TotalCharges`, y los seis servicios de internet se envían como dos conteos | El equipo de Modelos redujo las variables y eligió la regresión logística, que predice mejor con menos datos |

La página sigue mostrando los seis servicios uno por uno (es más claro para el usuario) y calcula los dos conteos antes de enviar.

---

## ✅ Calidad

- **132 pruebas automáticas** (`pytest`):

  | Archivo | Qué prueba |
  |---|---|
  | `tests/test_predict.py` | `POST /predict`: respuestas correctas, datos inválidos, coherencia, `NaN`, cuerpos que no son JSON y el método GET |
  | `tests/test_api.py` | `/health`, rutas que no existen (error en JSON) que la API acepte llamadas de la página y de ninguna otra (CORS), y que la API publicada use las mismas versiones |
  | `tests/test_models.py` | La carga de los modelos reales y cada una de sus protecciones; la coincidencia con el equipo de Modelos en los 7,043 clientes |
  | `tests/test_phase2.py` | Las rutas de las fases 2 y 3: `/insights`, `/samples`, `/recommendations`, `/segments`, `/model-info` y `/predict/batch` |
  | `tests/test_rpa.py` | El robot de RPA: la descarga, la validación y que un archivo malo no toque los datos anteriores |

- **En el navegador**, antes de cada Pull Request: la página funciona con la API encendida, avisa claramente si está apagada (y se reconecta sola), se ve bien en el celular y la consola no muestra errores.

---

## ▶️ Cómo ejecutarlo

Desde la raíz del repo, con el `.venv` activo y el `.env` copiado de `.env.example`:

```powershell
pytest
```

```powershell
flask --app src/api/app run
```

En otra terminal:

```powershell
python -m http.server 8000 --directory web
```

Abre `http://localhost:8000`. Arriba a la derecha, el punto verde indica que la página está conectada con la API.

---

## ⏳ Fase 4: lo que falta

- [x] Niveles de riesgo: bajo < 32.5%, medio 32.5–59%, alto ≥ 60%. "Medio" empieza en el umbral de Modelos.
- [ ] Revisar la vista en celular, la accesibilidad y los textos de las 5 páginas.
- [ ] Ensayar el guion de la demo (3 minutos): Inicio → un cliente de alto riesgo, su segmento y su recomendación → el simulador → Hallazgos y los segmentos → Por lotes con el dataset completo → Sobre el proyecto.
- [x] Publicar en internet: la [web](https://heymichaelrd.github.io/customer-churn-analysis/) en GitHub Pages (`pages.yml`) y la [API](https://customer-churn-talendig.onrender.com/health) en Render (`render.yaml`), con `gunicorn`.
