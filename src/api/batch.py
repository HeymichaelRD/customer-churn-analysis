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

import csv
import io

import model_service
from schema import SERVICE_COUNTS, FIELD_NAMES, ValidationError, validate_customer

MAX_ROWS = 20000
# Se muestran como mucho estos errores (el total sí se informa).
MAX_ERRORS_LISTED = 50

BASE_FIELDS = [name for name in FIELD_NAMES if name not in SERVICE_COUNTS]
INTEGER_FIELDS = {"SeniorCitizen", "tenure", *SERVICE_COUNTS}
NUMBER_FIELDS = {"MonthlyCharges"}

# Los seis servicios de internet y los valores que pueden traer en el dataset.
SERVICES = [service for names in model_service.COUNTED_SERVICES.values() for service in names]
SERVICE_VALUES = {"Yes", "No", "No internet service"}


class BatchError(Exception):
    """El archivo no se puede procesar (no es un CSV, faltan columnas...)."""


def _read_csv(data):
    """Los títulos y las filas del CSV: (columnas, [(número de fila, {columna: texto} o None)], separador).

    Una fila con más valores que títulos queda en None: no se sabe qué valor sobra.
    """
    if not data:
        raise BatchError("El archivo está vacío")
    # utf-8-sig quita la marca (BOM) que agrega Excel. Si no es UTF-8, se lee como latin-1:
    # así lo guarda Excel en español con "CSV (delimitado por comas)".
    try:
        text = data.decode("utf-8-sig")
    except UnicodeDecodeError:
        text = data.decode("latin-1")

    # Excel separa con ";" en los equipos que usan la coma para los decimales.
    first_line = text.lstrip().split("\n", 1)[0]
    separator = ";" if first_line.count(";") > first_line.count(",") else ","
    reader = csv.reader(io.StringIO(text, newline=""), delimiter=separator, skipinitialspace=True, strict=True)
    columns, rows = None, []
    try:
        for values in reader:
            if not any(value.strip() for value in values):
                continue  # una línea en blanco
            if columns is None:
                columns = [value.strip() for value in values]
                while columns and not columns[-1]:
                    columns.pop()  # los títulos terminan en coma
                continue
            while len(values) > len(columns) and not values[-1].strip():
                values.pop()  # la fila termina en coma
            if len(values) > len(columns):
                rows.append((reader.line_num, None))
            else:
                values += [""] * (len(columns) - len(values))
                rows.append((reader.line_num, dict(zip(columns, values))))
            if len(rows) > MAX_ROWS:
                raise BatchError(f"El CSV tiene más de {MAX_ROWS:,} filas, que es el máximo")
    except csv.Error as error:
        raise BatchError("No se pudo leer el CSV: revisa que las columnas estén separadas por comas") from error

    if columns is None:
        raise BatchError("El archivo está vacío")
    repeated = sorted({column for column in columns if column and columns.count(column) > 1})
    if repeated:
        raise BatchError(f"El CSV tiene columnas repetidas: {', '.join(repeated)}")
    return columns, rows, separator


def _check_columns(columns):
    """Revisa que estén las columnas. Devuelve True si los conteos hay que calcularlos con los seis servicios."""
    missing = [c for c in BASE_FIELDS if c not in columns]
    if missing:
        raise BatchError(f"Al CSV le faltan columnas: {', '.join(missing)}")
    if all(c in columns for c in SERVICE_COUNTS):
        return False
    absent = [s for s in SERVICES if s not in columns]
    if absent:
        raise BatchError(
            "El CSV necesita SecuritySupportCount y StreamingServicesCount, "
            f"o las seis columnas de servicios de internet (faltan: {', '.join(absent)})"
        )
    return True


def _add_counts(row):
    """Calcula los dos conteos con los seis servicios, igual que la página."""
    for service in SERVICES:
        # Sin esta revisión, un "yes" o un "Sí" contaría como que NO tiene el servicio.
        if row[service].strip() not in SERVICE_VALUES:
            raise ValidationError(f"El campo {service} tiene un valor no permitido", service)
    for name, services in model_service.COUNTED_SERVICES.items():
        row[name] = str(sum(row[service].strip() == "Yes" for service in services))


def _convert(field, text, separator):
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
            # Si se separa con ";", los decimales van con coma: 89,10
            return float(text.replace(",", ".") if separator == ";" else text)
        except ValueError:
            return text
    return text


def _actual(value):
    """Lo que pasó de verdad (columna Churn): Yes/No, sin importar mayúsculas, o 1/0."""
    return {"yes": True, "1": True, "no": False, "0": False}.get(str(value).strip().lower())


def predict_csv(data, source):
    """Lee el CSV (bytes), predice cada fila válida y resume los resultados."""
    columns, rows, separator = _read_csv(data)
    if columns and not rows:
        _check_columns(columns)
        raise BatchError("El CSV no tiene filas de clientes")
    needs_counts = _check_columns(columns)
    has_churn = "Churn" in columns

    valid, errors = [], []
    for line, row in rows:
        try:
            if row is None:
                raise ValidationError("La fila tiene más valores que columnas el archivo", None)
            if needs_counts:
                _add_counts(row)
            customer = validate_customer({field: _convert(field, row[field], separator) for field in FIELD_NAMES})
        except ValidationError as error:
            errors.append({"row": line, "field": error.field, "error": error.message})
            continue
        valid.append(
            {
                "row": line,
                "id": row.get("customerID", "").strip() or None,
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
        "summary": _summary(len(rows), results, len(errors)),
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
