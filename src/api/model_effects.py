"""Qué pesa más en el riesgo (GET /model-info, gráfico de "Sobre el proyecto").

Se mide con el propio modelo sobre los 7,043 clientes del dataset: a todos se les cambia
un solo dato (por ejemplo, el contrato de mes a mes a dos años) y se compara la
probabilidad promedio antes y después. Así:
- el resultado se lee en puntos de probabilidad ("−17.8 pts"), no en coeficientes
  internos que dependen del escalado y del one-hot;
- cada dato sale una vez, comparado con un caso de referencia claro;
- sirve para cualquier modelo, no solo para la regresión logística.
"""

import threading

import pandas as pd

import model_service
from schema import FIELD_NAMES

# Cada cambio recibe la tabla de clientes y devuelve (antes, después): las dos versiones
# de los clientes a los que aplica. Los servicios de internet solo se cambian en clientes
# con internet, porque sin internet el contrato exige que los conteos sean 0.


def _set(field, before, after, only=None):
    def change(df):
        rows = df if only is None else df[only(df)]
        return rows.assign(**{field: before}), rows.assign(**{field: after})

    return change


def _add(field, amount, only=None):
    def change(df):
        rows = df if only is None else df[only(df)]
        return rows, rows.assign(**{field: rows[field] + amount})

    return change


def _has_internet(df):
    return df["InternetService"] != "No"


EFFECTS = [
    ("Contract", "Contrato de dos años en vez de mes a mes", _set("Contract", "Month-to-month", "Two year")),
    ("Contract", "Contrato de un año en vez de mes a mes", _set("Contract", "Month-to-month", "One year")),
    (
        "InternetService",
        "Fibra óptica en vez de DSL",
        _set("InternetService", "DSL", "Fiber optic", only=_has_internet),
    ),
    (
        "PaymentMethod",
        "Cheque electrónico en vez de tarjeta automática",
        _set("PaymentMethod", "Credit card (automatic)", "Electronic check"),
    ),
    ("tenure", "12 meses más como cliente", _add("tenure", 12)),
    ("MonthlyCharges", "US$20 más de cargo mensual", _add("MonthlyCharges", 20)),
    (
        "SecuritySupportCount",
        "Un servicio más de seguridad o soporte",
        _add("SecuritySupportCount", 1, only=lambda df: _has_internet(df) & (df["SecuritySupportCount"] < 4)),
    ),
    (
        "StreamingServicesCount",
        "Un servicio más de streaming",
        _add("StreamingServicesCount", 1, only=lambda df: _has_internet(df) & (df["StreamingServicesCount"] < 2)),
    ),
    ("PaperlessBilling", "Factura electrónica (sin papel)", _set("PaperlessBilling", "No", "Yes")),
    ("SeniorCitizen", "Adulto mayor", _set("SeniorCitizen", 0, 1)),
    ("Partner", "Tiene pareja", _set("Partner", "No", "Yes")),
    ("Dependents", "Tiene dependientes", _set("Dependents", "No", "Yes")),
    ("gender", "Hombre en vez de mujer", _set("gender", "Female", "Male")),
]

# Se calcula una sola vez por modelo (tarda menos de un segundo) y se guarda.
_lock = threading.Lock()
_effects_cache = {}


def _dataset():
    df = pd.read_csv(model_service.RAW_DATA)
    return model_service.add_service_counts(df)[FIELD_NAMES]


def effects():
    """Cambio promedio en la probabilidad de abandono al cambiar cada dato. De mayor a menor efecto."""
    state = model_service.load_models()
    version = state["version"]
    with _lock:
        if version not in _effects_cache:
            df = _dataset()
            model = state["model"]
            rows = []
            for field, label, change in EFFECTS:
                before, after = change(df)
                delta = model.predict_proba(after)[:, 1].mean() - model.predict_proba(before)[:, 1].mean()
                rows.append({"field": field, "label": label, "delta": round(float(delta), 3)})
            rows.sort(key=lambda row: abs(row["delta"]), reverse=True)
            _effects_cache[version] = rows
    return _effects_cache[version]
