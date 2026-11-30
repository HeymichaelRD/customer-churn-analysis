"""Datos del dataset para la página: Hallazgos, clientes de ejemplo y segmentos.

- GET /insights: cifras clave, tasa de abandono por criterio (explorador),
  conteos por combinación de 4 criterios (Arma un segmento) y los 3 clientes
  con más riesgo.
- GET /samples y GET /samples/random: clientes reales, con lo que pasó de verdad.
- GET /segments: los segmentos de K-Means de models/segments_info.json.

Lee data/processed/telco_churn_clean.csv (el CSV del equipo de Limpieza y EDA).
Si no existe, usa data/raw, con TotalCharges vacío como 0. Todo se calcula una
sola vez, la primera vez que se pide, y se reutiliza.
"""

import random
import threading

import pandas as pd

import model_service

ROOT = model_service.ROOT
CLEAN_DATA = ROOT / "data" / "processed" / "telco_churn_clean.csv"

# Campos del formulario de Predecir: los 12 del contrato, pero con los seis servicios
# de internet uno por uno (la página calcula los conteos antes de enviar).
FORM_FIELDS = [
    "gender",
    "SeniorCitizen",
    "Partner",
    "Dependents",
    "InternetService",
    "OnlineSecurity",
    "OnlineBackup",
    "DeviceProtection",
    "TechSupport",
    "StreamingTV",
    "StreamingMovies",
    "tenure",
    "Contract",
    "PaperlessBilling",
    "PaymentMethod",
    "MonthlyCharges",
]

# Rangos de antigüedad (meses), con su texto
TENURE_BANDS = [(0, 12, "Hasta 12 meses"), (13, 24, "13 a 24 meses"), (25, 48, "25 a 48 meses"), (49, 72, "49 a 72 meses")]

# Sin internet no se pueden contratar los servicios de seguridad y soporte: van en su propio
# grupo, para no mezclarlos con los que tienen internet y no contrataron ninguno.
NO_INTERNET = -1

# Textos en español de los valores del dataset (los mismos de web/js/labels.js)
VALUE_LABELS = {
    "Contract": {"Month-to-month": "Mes a mes", "One year": "Un año", "Two year": "Dos años"},
    "InternetService": {"DSL": "DSL", "Fiber optic": "Fibra óptica", "No": "Sin internet"},
    "PaymentMethod": {
        "Electronic check": "Cheque electrónico",
        "Mailed check": "Cheque por correo",
        "Bank transfer (automatic)": "Transferencia bancaria (automática)",
        "Credit card (automatic)": "Tarjeta de crédito (automática)",
    },
    "PaperlessBilling": {"Yes": "Con factura electrónica", "No": "Con factura en papel"},
    "SeniorCitizen": {1: "Adultos mayores", 0: "Menores de 65 años"},
    "SecurityLevel": {
        0: "Con internet, ninguno",
        1: "1 servicio",
        2: "2 servicios",
        3: "3 servicios",
        4: "4 servicios",
        NO_INTERNET: "Sin internet",
    },
    "TenureBand": {label: label for _, _, label in TENURE_BANDS},
}

# Criterios del explorador de Hallazgos, en el orden de las pestañas
DIMENSIONS = [
    ("Contract", "Contrato"),
    ("TenureBand", "Antigüedad"),
    ("InternetService", "Internet"),
    ("PaymentMethod", "Método de pago"),
    ("SecurityLevel", "Seguridad y soporte"),
    ("PaperlessBilling", "Factura"),
    ("SeniorCitizen", "Edad"),
]

# Criterios de "Arma un segmento"
BUILDER_DIMENSIONS = ["Contract", "InternetService", "TenureBand", "PaymentMethod"]

# Clientes de ejemplo: el de alto riesgo es el mismo con el que abre Predecir.
HIGH_RISK_EXAMPLE = "9305-CDSKC"

_lock = threading.Lock()
_cache = {}


def _tenure_band(tenure):
    for low, high, label in TENURE_BANDS:
        if low <= tenure <= high:
            return label
    return TENURE_BANDS[-1][2]


def _load_dataset():
    """El dataset con los conteos de servicios, el rango de antigüedad y la predicción del modelo."""
    if CLEAN_DATA.exists():
        df = pd.read_csv(CLEAN_DATA)
    else:
        df = pd.read_csv(model_service.RAW_DATA)
        df["TotalCharges"] = pd.to_numeric(df["TotalCharges"], errors="coerce").fillna(0.0)
    df = model_service.add_service_counts(df)
    df["TenureBand"] = df["tenure"].map(_tenure_band)
    df["SecurityLevel"] = df["SecuritySupportCount"].where(df["InternetService"] != "No", NO_INTERNET)
    df["churned"] = df["Churn"] == "Yes"

    results = model_service.predict_many(df[model_service.FIELD_NAMES].to_dict("records"))
    df["probability"] = [r["probability"] for r in results]
    df["risk_level"] = [r["risk_level"] for r in results]
    df["segment_name"] = [r["segment"]["name"] if r["segment"] else None for r in results]
    return df


def dataset():
    """El dataset preparado (se calcula una sola vez)."""
    with _lock:
        if "df" not in _cache:
            _cache["df"] = _load_dataset()
        return _cache["df"]


def reset():
    """Olvida lo calculado (lo usan las pruebas al cambiar de modelo)."""
    with _lock:
        _cache.clear()


def _label(dimension, value):
    return VALUE_LABELS.get(dimension, {}).get(value, str(value))


def _native(value):
    """Convierte números de numpy a números de Python (para el JSON)."""
    return value.item() if hasattr(value, "item") else value


# --- GET /insights --------------------------------------------------------


def _groups(df, dimension):
    stats = df.groupby(dimension, sort=False)["churned"].agg(customers="size", churned="sum")
    order = list(VALUE_LABELS.get(dimension, {}))
    keys = [k for k in order if k in stats.index] + sorted(k for k in stats.index if k not in order)
    return [
        {
            "value": _native(key),
            "label": _label(dimension, key),
            "customers": int(stats.loc[key, "customers"]),
            "churned": int(stats.loc[key, "churned"]),
            "churn_rate": round(float(stats.loc[key, "churned"] / stats.loc[key, "customers"]), 4),
        }
        for key in keys
    ]


def _insight_sentence(groups):
    """Una frase con el grupo que más se va y el que menos."""
    worst = max(groups, key=lambda g: g["churn_rate"])
    best = min(groups, key=lambda g: g["churn_rate"])
    sentence = (
        f"En «{worst['label']}» se va el {worst['churn_rate'] * 100:.1f}% de los clientes; "
        f"en «{best['label']}», el {best['churn_rate'] * 100:.1f}%."
    )
    if best["churn_rate"] > 0 and worst["churn_rate"] / best["churn_rate"] >= 1.5:
        sentence += f" Es {worst['churn_rate'] / best['churn_rate']:.1f} veces más."
    return sentence


def insights():
    df = dataset()
    total = len(df)
    churned = int(df["churned"].sum())
    revenue = float(df["MonthlyCharges"].sum())
    lost = float(df.loc[df["churned"], "MonthlyCharges"].sum())

    riskiest = df[(df["Contract"] == "Month-to-month") & (df["InternetService"] == "Fiber optic") & (df["tenure"] <= 12)]

    dimensions = []
    for dimension, label in DIMENSIONS:
        groups = _groups(df, dimension)
        dimensions.append({"id": dimension, "label": label, "insight": _insight_sentence(groups), "groups": groups})

    cube = df.groupby(BUILDER_DIMENSIONS)["churned"].agg(customers="size", churned="sum").reset_index()
    builder = {
        "dimensions": [
            {"id": d, "label": dict(DIMENSIONS)[d], "options": [{"value": g["value"], "label": g["label"]} for g in _groups(df, d)]}
            for d in BUILDER_DIMENSIONS
        ],
        "rows": [[*(_native(v) for v in row[:-2]), int(row[-2]), int(row[-1])] for row in cube.itertuples(index=False)],
    }

    top = df.sort_values(["probability", "MonthlyCharges"], ascending=False).head(3)
    return {
        "kpis": {
            "customers": total,
            "churned": churned,
            "churn_rate": round(churned / total, 4),
            "monthly_revenue": round(revenue, 2),
            "monthly_revenue_lost": round(lost, 2),
            "lost_share": round(lost / revenue, 4),
        },
        "riskiest_group": {
            "label": "Mes a mes, fibra óptica y un año o menos como cliente",
            "customers": len(riskiest),
            "churn_rate": round(float(riskiest["churned"].mean()), 4),
        },
        "dimensions": dimensions,
        "builder": builder,
        "top_risk": [
            {
                "id": row.customerID,
                "probability": float(row.probability),
                "risk_level": row.risk_level,
                "MonthlyCharges": float(row.MonthlyCharges),
                "segment": row.segment_name,
            }
            for row in top.itertuples()
        ],
    }


# --- GET /samples ---------------------------------------------------------


def _sample(row, kind, label):
    return {
        "id": row["customerID"],
        "kind": kind,
        "label": label,
        "customer": {field: _native(row[field]) for field in FORM_FIELDS},
        "actual_churn": bool(row["churned"]),
    }


def _median_row(rows):
    """El cliente del medio, por probabilidad (así no es un caso extremo)."""
    rows = rows.sort_values(["probability", "customerID"])
    return rows.iloc[len(rows) // 2]


def samples():
    df = dataset()
    by_id = df.set_index("customerID", drop=False)
    if HIGH_RISK_EXAMPLE in by_id.index:
        high = by_id.loc[HIGH_RISK_EXAMPLE]
    else:
        high = _median_row(df[(df["risk_level"] == "high") & df["churned"]])
    medium = _median_row(df[(df["risk_level"] == "medium") & ~df["churned"]])
    loyal = _median_row(df[(df["Contract"] == "Two year") & (df["tenure"] >= 60) & ~df["churned"]])
    return {
        "samples": [
            _sample(high, "high", "Alto riesgo"),
            _sample(medium, "medium", "Riesgo medio"),
            _sample(loyal, "loyal", "Cliente leal"),
        ]
    }


def random_sample(rng=random):
    df = dataset()
    row = df.iloc[rng.randrange(len(df))]
    return _sample(row, "random", "Cliente al azar")


# --- GET /segments --------------------------------------------------------


def segments():
    info = model_service.segments_info()
    if info is None:
        return {"segments": []}
    df = dataset()
    total = len(df)
    by_name = df.groupby("segment_name")["probability"].mean()
    result = []
    for segment in info.get("segments", []):
        name = segment["name"]
        result.append(
            {
                "id": int(segment["id"]),
                "name": name,
                "description": segment.get("description", ""),
                "customers": int(segment.get("customers", 0)),
                "share": round(segment.get("customers", 0) / total, 4),
                "churn_rate": segment.get("churn_rate"),
                "avg_probability": round(float(by_name[name]), 4) if name in by_name.index else None,
            }
        )
    return {"algorithm": info.get("algorithm"), "k": info.get("k"), "columns": info.get("columns"), "segments": result}
