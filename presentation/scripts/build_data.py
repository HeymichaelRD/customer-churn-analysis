"""Genera data/project.json: las cifras que muestran las diapositivas.

Todo sale de los archivos oficiales del repo (data/ y models/), así la presentación
nunca dice un número distinto al del proyecto. Si cambian los datos o los modelos:

    python presentation/scripts/build_data.py      (desde la raíz, con el .venv activo)
"""

import json
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
OUTPUT = ROOT / "data" / "output"

df = pd.read_csv(OUTPUT / "telco_churn_dashboard_with_models.csv")
df["y"] = df["Churn"] == "Yes"


def rate(mask):
    group = df[mask]
    return {"customers": len(group), "churned": int(group["y"].sum()), "rate": round(group["y"].mean() * 100, 1)}


everyone = df["y"] | ~df["y"]
monthly = df["Contract"] == "Month-to-month"
fiber = df["InternetService"] == "Fiber optic"
internet = df["InternetService"] != "No"
first_year = df["tenure"] <= 12

# --- El problema -------------------------------------------------------------------
kpis = {
    **rate(everyone),
    "revenue": round(df["MonthlyCharges"].sum()),
    "revenue_lost": round(df.loc[df["y"], "MonthlyCharges"].sum()),
}
kpis["revenue_lost_pct"] = round(kpis["revenue_lost"] / kpis["revenue"] * 100, 1)

# --- EDA: la tasa de abandono de cada grupo, por criterio ----------------------------
security = ["OnlineSecurity", "OnlineBackup", "DeviceProtection", "TechSupport"]
count = (df[security] == "Yes").sum(axis=1)
criteria = {
    "Contrato": {
        "Mes a mes": monthly,
        "Un año": df["Contract"] == "One year",
        "Dos años": df["Contract"] == "Two year",
    },
    "Antigüedad": {
        "Hasta 12 meses": first_year,
        "13 a 24 meses": df["tenure"].between(13, 24),
        "25 a 48 meses": df["tenure"].between(25, 48),
        "49 a 72 meses": df["tenure"] >= 49,
    },
    "Internet": {"Fibra óptica": fiber, "DSL": df["InternetService"] == "DSL", "Sin internet": ~internet},
    "Pago": {
        "Cheque electrónico": df["PaymentMethod"] == "Electronic check",
        "Cheque por correo": df["PaymentMethod"] == "Mailed check",
        "Transferencia automática": df["PaymentMethod"].str.startswith("Bank"),
        "Tarjeta automática": df["PaymentMethod"].str.startswith("Credit"),
    },
    "Seguridad y soporte": {
        "Ningún servicio": internet & (count == 0),
        "1 servicio": internet & (count == 1),
        "2 servicios": internet & (count == 2),
        "3 servicios": internet & (count == 3),
        "4 servicios": internet & (count == 4),
    },
}
dimensions = [
    {"name": name, "groups": [{"label": label, **rate(mask)} for label, mask in groups.items()]}
    for name, groups in criteria.items()
]

ladder = [
    {"label": "Todos los clientes", **rate(everyone)},
    {"label": "Contrato mes a mes", **rate(monthly)},
    {"label": "Además, fibra óptica", **rate(monthly & fiber)},
    {"label": "Además, en su primer año", **rate(monthly & fiber & first_year)},
]

# --- Segmentos (K-Means) ----------------------------------------------------------------
summary = pd.read_csv(OUTPUT / "telco_churn_segment_risk_summary.csv")
segments = []
for row in summary.itertuples():
    group = df[df["segment"] == row.segment]
    segments.append(
        {
            "id": int(row.segment),
            "name": row.segment_name,
            **rate(df["segment"] == row.segment),
            "share": round(row.tasa_del_total, 1),
            "churn_share": round(row.parte_de_todos_los_churners, 1),
            "tenure": int(group["tenure"].median()),
            "charge": round(group["MonthlyCharges"].median(), 2),
            "monthly": round((group["Contract"] == "Month-to-month").mean() * 100),
            "two_year": round((group["Contract"] == "Two year").mean() * 100),
            "fiber": round((group["InternetService"] == "Fiber optic").mean() * 100),
            "dsl": round((group["InternetService"] == "DSL").mean() * 100),
            "no_internet": round((group["InternetService"] == "No").mean() * 100, 1),
        }
    )

# Cada cliente en una letra: segmento (0-3) × 2 + si se fue (0-1), a partir de la "A".
# El orden se mezcla con una semilla fija para que la portada no muestre patrones del archivo.
mixed = df.sample(frac=1, random_state=7)
customers = "".join(chr(65 + int(s) * 2 + int(y)) for s, y in zip(mixed["segment"], mixed["y"]))

clustering = pd.read_csv(OUTPUT / "clustering_model_comparison.csv")
k_values = [
    {"k": int(r.k), "algorithm": r.algorithm, "silhouette": round(r.silhouette, 3), "min_pct": round(r.min_cluster_pct, 1)}
    for r in clustering.itertuples()
]

# --- Modelo de churn ---------------------------------------------------------------------
repeated = pd.read_csv(OUTPUT / "final_classifier_repeated_holdout.csv")
splits = [
    {"split": int(r.random_state), "model": r.model, "f1": round(r.f1_yes, 4), "recall": round(r.recall_yes, 4)}
    for r in repeated.itertuples()
]
means = repeated.groupby("model")[["f1_yes", "recall_yes", "precision_yes"]].mean().round(3).to_dict("index")
holdout = json.loads((OUTPUT / "final_classifier_holdout.json").read_text(encoding="utf-8"))
(tn, fp), (fn, tp) = holdout["confusion_matrix_labels_0_1"]

# El umbral en vivo: predicciones out-of-fold de los 7,043 clientes.
probability = df["churn_probability"]
thresholds = []
for step in range(2, 37):
    t = round(step * 0.025, 3)
    flagged = probability >= t
    thresholds.append(
        {
            "t": t,
            "tp": int((flagged & df["y"]).sum()),
            "fp": int((flagged & ~df["y"]).sum()),
            "fn": int((~flagged & df["y"]).sum()),
            "tn": int((~flagged & ~df["y"]).sum()),
        }
    )
bins = (probability // 0.025).astype(int).clip(upper=39)
histogram = [
    {"stay": int((~df["y"] & (bins == b)).sum()), "churn": int((df["y"] & (bins == b)).sum())} for b in range(40)
]

project = {
    "kpis": kpis,
    "dimensions": dimensions,
    "ladder": ladder,
    "segments": segments,
    "customers": customers,
    "k_values": k_values,
    "splits": splits,
    "means": means,
    "holdout": {
        "tn": tn,
        "fp": fp,
        "fn": fn,
        "tp": tp,
        "threshold": holdout["threshold"],
        "recall": holdout["recall_yes"],
        "precision": holdout["precision_yes"],
        "f1": holdout["f1_yes"],
    },
    "thresholds": thresholds,
    "histogram": histogram,
}
path = ROOT / "presentation" / "data" / "project.json"
path.parent.mkdir(exist_ok=True)
path.write_text(json.dumps(project, ensure_ascii=False, indent=1), encoding="utf-8")
print("Guardado", path.relative_to(ROOT), f"({path.stat().st_size / 1024:.0f} KB)")
