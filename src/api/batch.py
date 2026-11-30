"""POST /predict/batch: predice todos los clientes de un CSV.

El CSV puede venir con:
- los 12 campos del contrato (con SecuritySupportCount y StreamingServicesCount), o
- las columnas originales del dataset (con los seis servicios de internet): los dos
  conteos se calculan aquí, igual que en la página.
Las columnas customerID y Churn son opcionales. Si viene Churn, cada fila dice si el
modelo acertó. Las demás columnas se ignoran.

Cada fila se valida con las mismas reglas de POST /predict. Las filas con error se
informan, pero no detienen el resto.
"""

import io

import pandas as pd

import model_service
from schema import SERVICE_COUNTS, FIELD_NAMES, ValidationError, validate_customer

MAX_ROWS = 20000
# Se muestran como mucho estos errores (el total sí se informa).
MAX_ERRORS_LISTED = 50

BASE_FIELDS = [name for name in FIELD_NAMES if name not in SERVICE_COUNTS]
INTEGER_FIELDS = {"SeniorCitizen", "tenure", *SERVICE_COUNTS}
NUMBER_FIELDS = {"MonthlyCharges"}


class BatchError(Exception):
    """El archivo no se puede procesar (no es un CSV, faltan columnas...)."""


def _read_csv(data):
    if not data:
        raise BatchError("El archivo está vacío")
    # utf-8-sig quita la marca (BOM) que agrega Excel. Si no es UTF-8, se lee como latin-1:
    # así lo guarda Excel en español con "CSV (delimitado por comas)".
    try:
        text = data.decode("utf-8-sig")
    except UnicodeDecodeError:
        text = data.decode("latin-1")
    try:
        df = pd.read_csv(io.StringIO(text), dtype=str, keep_default_na=False, skipinitialspace=True)
    except (pd.errors.ParserError, pd.errors.EmptyDataError) as error:
        raise BatchError("No se pudo leer el CSV: revisa que las columnas estén separadas por comas") from error
    df.columns = [str(c).strip() for c in df.columns]
    if df.empty:
        raise BatchError("El CSV no tiene filas de clientes")
    if len(df) > MAX_ROWS:
        raise BatchError(f"El CSV tiene {len(df):,} filas; el máximo es {MAX_ROWS:,}")
    return df


def _prepare(df):
    """Revisa las columnas y, si hace falta, calcula los conteos desde los seis servicios."""
    missing = [c for c in BASE_FIELDS if c not in df.columns]
    if missing:
        raise BatchError(f"Al CSV le faltan columnas: {', '.join(missing)}")
    if not all(c in df.columns for c in SERVICE_COUNTS):
        services = [s for names in model_service.COUNTED_SERVICES.values() for s in names]
        absent = [s for s in services if s not in df.columns]
        if absent:
            raise BatchError(
                "El CSV necesita SecuritySupportCount y StreamingServicesCount, "
                f"o las seis columnas de servicios de internet (faltan: {', '.join(absent)})"
            )
        df = df.copy()
        for name, names in model_service.COUNTED_SERVICES.items():
            df[name] = (df[names].apply(lambda col: col.str.strip()) == "Yes").sum(axis=1).astype(str)
    return df


def _convert(field, text):
    """Texto del CSV → el tipo del contrato. Si no se puede, deja el texto: la validación lo rechaza."""
    text = text.strip()
    if field in INTEGER_FIELDS:
        try:
            number = float(text)
        except ValueError:
            return text
        return int(number) if number.is_integer() else number
    if field in NUMBER_FIELDS:
        try:
            return float(text)
        except ValueError:
            return text
    return text


def _actual(value):
    """Lo que pasó de verdad (columna Churn): Yes/No, sin importar mayúsculas, o 1/0."""
    return {"yes": True, "1": True, "no": False, "0": False}.get(str(value).strip().lower())


def predict_csv(data, source):
    """Lee el CSV (bytes), predice cada fila válida y resume los resultados."""
    df = _prepare(_read_csv(data))
    has_id = "customerID" in df.columns
    has_churn = "Churn" in df.columns

    valid, errors = [], []
    for position, row in enumerate(df.to_dict("records")):
        line = position + 2  # la fila 1 del archivo son los títulos
        payload = {field: _convert(field, str(row[field])) for field in FIELD_NAMES}
        try:
            customer = validate_customer(payload)
        except ValidationError as error:
            errors.append({"row": line, "field": error.field, "error": error.message})
            continue
        valid.append(
            {
                "row": line,
                "id": row["customerID"].strip() if has_id and row["customerID"].strip() else None,
                "actual_churn": _actual(row["Churn"]) if has_churn else None,
                "customer": customer,
            }
        )

    predictions = model_service.predict_many([item["customer"] for item in valid])
    results = []
    for item, prediction in zip(valid, predictions):
        monthly = item["customer"]["MonthlyCharges"]
        results.append(
            {
                "row": item["row"],
                "id": item["id"],
                "probability": prediction["probability"],
                "risk_level": prediction["risk_level"],
                "churn": prediction["churn"],
                "segment": prediction["segment"]["name"] if prediction["segment"] else None,
                "MonthlyCharges": monthly,
                "revenue_at_risk": round(monthly * prediction["probability"], 2),
                "actual_churn": item["actual_churn"],
                "customer": item["customer"],
            }
        )
    results.sort(key=lambda r: (-r["probability"], -r["MonthlyCharges"], r["row"]))

    return {
        "source": source,
        "summary": _summary(len(df), results, len(errors)),
        "results": results,
        "errors": errors[:MAX_ERRORS_LISTED],
        "model_version": model_service.model_version(),
    }


def _summary(rows, results, error_count):
    by_risk = {level: sum(r["risk_level"] == level for r in results) for level in ("high", "medium", "low")}
    known = [r for r in results if r["actual_churn"] is not None]
    summary = {
        "rows": rows,
        "predicted": len(results),
        "errors": error_count,
        "churn": sum(r["churn"] for r in results),
        "by_risk": by_risk,
        "revenue_at_risk": round(sum(r["revenue_at_risk"] for r in results), 2),
        "avg_probability": round(sum(r["probability"] for r in results) / len(results), 4) if results else None,
        "accuracy": round(sum(r["churn"] == r["actual_churn"] for r in known) / len(known), 4) if known else None,
    }
    return summary
