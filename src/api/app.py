"""API de predicción de churn (Flask).

Cómo ejecutarla (desde la raíz del repo, con el .venv activo):
    flask --app src/api/app run

El contrato con la página web (rutas, JSON de entrada y de salida) está en el
README, sección "Contratos entre equipos".
"""

import logging

from flask import Flask, jsonify, request
from flask_cors import CORS
from werkzeug.exceptions import HTTPException

import batch
import data_service
import model_effects
import model_service
import recommendations
from schema import ValidationError, validate_customer

# Direcciones desde donde la página web puede llamar a la API.
# Van las dos locales porque el navegador las trata como sitios distintos:
# si falta una, bloquea las llamadas con un error de CORS.
WEB_ORIGINS = [
    "http://localhost:8000",
    "http://127.0.0.1:8000",
    "https://heymichaelrd.github.io",  # la web publicada en GitHub Pages
]

# Mensajes en español para los errores HTTP más comunes.
HTTP_ERROR_MESSAGES = {
    400: "La petición no es válida",
    404: "Esa ruta no existe en la API",
    405: "Esa ruta no acepta este método (GET/POST)",
    413: "El archivo es demasiado grande (máximo 5 MB)",
    500: "Error interno de la API",
}

app = Flask(__name__)
# Respuestas JSON legibles: con tildes y con los campos en el orden en que se escriben.
app.json.ensure_ascii = False
app.json.sort_keys = False
# POST /predict/batch acepta archivos de hasta 5 MB; si es más grande, responde 413.
app.config["MAX_CONTENT_LENGTH"] = 5 * 1024 * 1024
CORS(app, origins=WEB_ORIGINS)

# Muestra en la terminal qué modelos se cargaron (o si se usa el de prueba).
logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")

# Los modelos se cargan al arrancar y no en la primera petición: así la primera predicción
# no tarda, y si falta un archivo o no coincide con el contrato, la API no arranca y lo dice.
model_service.load_models()


@app.get("/health")
def health():
    """Indica si la API está encendida y qué modelo está usando."""
    # Con el modelo de prueba (sin MODEL_PATH), la versión es "demo".
    return jsonify(status="ok", model_version=model_service.model_version())


@app.post("/predict")
def predict():
    """Riesgo de abandono de un cliente. El contrato está en el README."""
    # silent=True: si el cuerpo no es JSON válido, devuelve None en vez de lanzar un error genérico.
    payload = request.get_json(silent=True)
    customer = validate_customer(payload)
    return jsonify(model_service.predict_customer(customer))


@app.post("/recommendations")
def recommend():
    """Las 3 acciones que más bajan el riesgo de un cliente. Recibe lo mismo que /predict."""
    customer = validate_customer(request.get_json(silent=True))
    return jsonify(recommendations.recommend(customer))


@app.get("/samples")
def samples():
    """Clientes reales de ejemplo (alto riesgo, riesgo medio y leal), con lo que pasó de verdad."""
    return jsonify(data_service.samples())


@app.get("/samples/random")
def random_sample():
    """Un cliente real al azar."""
    return jsonify(data_service.random_sample())


@app.get("/insights")
def insights():
    """Cifras y grupos para Inicio y Hallazgos."""
    return jsonify(data_service.insights())


@app.get("/segments")
def segments():
    """Los segmentos de K-Means, con cuántos clientes tiene cada uno y su tasa de abandono."""
    return jsonify(data_service.segments())


@app.get("/model-info")
def model_info():
    """Algoritmo, métricas y qué pesa más en el riesgo."""
    info = model_service.describe_models()
    info["churn"]["effects"] = model_effects.effects()
    return jsonify(info)


@app.post("/predict/batch")
def predict_batch():
    """Predice todos los clientes de un CSV (campo "file"), o del dataset con ?source=dataset."""
    if request.args.get("source") == "dataset":
        data, source = data_service.CLEAN_DATA.read_bytes(), "Dataset completo"
    else:
        upload = request.files.get("file")
        if upload is None:
            return jsonify(error="Falta el archivo CSV (campo file)", field=None), 400
        if upload.filename and not upload.filename.lower().endswith(".csv"):
            return jsonify(error="El archivo debe ser un CSV (.csv)", field="file"), 400
        data, source = upload.read(), upload.filename or "archivo.csv"
    return jsonify(batch.predict_csv(data, source))


@app.errorhandler(batch.BatchError)
def handle_batch_error(error):
    """El CSV no se puede procesar: 400 con el motivo."""
    return jsonify(error=str(error), field=None), 400


@app.errorhandler(ValidationError)
def handle_validation_error(error):
    """Datos del cliente que no cumplen el contrato: 400 con el mensaje y el campo."""
    return jsonify(error=error.message, field=error.field), 400


@app.errorhandler(HTTPException)
def handle_http_error(error):
    """Devuelve los errores HTTP (404, 405, 500...) como JSON, como pide el contrato."""
    message = HTTP_ERROR_MESSAGES.get(error.code, "Error en la petición")
    return jsonify(error=message), error.code
