"""Pruebas de las rutas de las fases 2 y 3: /insights, /samples, /segments, /model-info,
/recommendations y /predict/batch. Ejecutar con: pytest"""

import io

import pytest

import data_service
import model_effects
import model_service
from conftest import VALID_CUSTOMER, customer

CSV_HEADER = (
    "customerID,gender,SeniorCitizen,Partner,Dependents,tenure,InternetService,Contract,"
    "PaperlessBilling,PaymentMethod,MonthlyCharges,SecuritySupportCount,StreamingServicesCount,Churn\n"
)


@pytest.fixture(autouse=True)
def fresh_data():
    """Cada prueba empieza sin datos calculados (por si otra prueba cambió de modelo)."""
    model_service.reset()
    data_service.reset()
    yield
    model_service.reset()
    data_service.reset()


def upload(client, text, name="clientes.csv"):
    return client.post(
        "/predict/batch",
        data={"file": (io.BytesIO(text.encode("utf-8")), name)},
        content_type="multipart/form-data",
    )


# --- /insights ------------------------------------------------------------


def test_insights_kpis_match_the_dataset(client):
    body = client.get("/insights").get_json()
    kpis = body["kpis"]

    assert kpis["customers"] == 7043
    assert kpis["churned"] == 1869
    assert kpis["churn_rate"] == 0.2654
    assert kpis["monthly_revenue_lost"] == 139130.85
    assert body["riskiest_group"]["churn_rate"] == 0.702


def test_insights_dimensions_add_up_to_all_customers(client):
    body = client.get("/insights").get_json()

    for dimension in body["dimensions"]:
        assert sum(g["customers"] for g in dimension["groups"]) == 7043, dimension["id"]
        assert dimension["insight"]
    contract = next(d for d in body["dimensions"] if d["id"] == "Contract")
    assert [g["value"] for g in contract["groups"]] == ["Month-to-month", "One year", "Two year"]
    assert contract["groups"][0]["churn_rate"] == 0.4271


def test_builder_rows_add_up_to_all_customers(client):
    builder = client.get("/insights").get_json()["builder"]

    assert [d["id"] for d in builder["dimensions"]] == ["Contract", "InternetService", "TenureBand", "PaymentMethod"]
    assert sum(row[4] for row in builder["rows"]) == 7043
    assert sum(row[5] for row in builder["rows"]) == 1869


def test_top_risk_is_sorted(client):
    top = client.get("/insights").get_json()["top_risk"]
    assert len(top) == 3
    assert [t["probability"] for t in top] == sorted((t["probability"] for t in top), reverse=True)


# --- /samples -------------------------------------------------------------


def test_samples_are_real_customers_with_their_outcome(client):
    samples = client.get("/samples").get_json()["samples"]

    assert [s["kind"] for s in samples] == ["high", "medium", "loyal"]
    assert samples[0]["id"] == "9305-CDSKC"
    for sample in samples:
        assert len(sample["customer"]) == 16  # los campos del formulario, con los seis servicios
        assert isinstance(sample["actual_churn"], bool)


def test_random_sample(client):
    sample = client.get("/samples/random").get_json()
    assert sample["kind"] == "random"
    assert sample["id"]


# --- /segments y /model-info -------------------------------------------


def test_segments_come_from_segments_info(client):
    body = client.get("/segments").get_json()

    assert body["k"] == 4
    assert body["columns"] == ["tenure", "MonthlyCharges", "Contract", "InternetService"]
    assert sum(s["customers"] for s in body["segments"]) == 7043


def test_model_info_with_the_real_model(client, monkeypatch):
    monkeypatch.setenv("MODEL_PATH", "models/telco_churn_logistic.joblib")
    churn = client.get("/model-info").get_json()["churn"]

    assert churn["version"] == "telco_churn_logistic"
    assert churn["threshold"] == 0.325
    assert churn["test_customers"] == 1409
    assert churn["metrics"]["accuracy"] == 0.7473
    # Qué pesa más: en puntos de probabilidad, ordenado de mayor a menor efecto.
    by_label = {e["label"]: e["delta"] for e in churn["effects"]}
    assert by_label["Contrato de dos años en vez de mes a mes"] < -0.1
    assert by_label["Fibra óptica en vez de DSL"] > 0.1
    assert by_label["12 meses más como cliente"] < 0
    sizes = [abs(e["delta"]) for e in churn["effects"]]
    assert sizes == sorted(sizes, reverse=True)


def test_model_info_with_the_demo_model(client):
    churn = client.get("/model-info").get_json()["churn"]
    assert churn["demo"] is True
    assert len(churn["effects"]) == len(model_effects.EFFECTS)


# --- /recommendations -----------------------------------------------------


def test_recommendations_lower_the_risk(client):
    risky = customer(
        tenure=3, InternetService="Fiber optic", MonthlyCharges=95.0, SecuritySupportCount=0, StreamingServicesCount=2
    )
    body = client.post("/recommendations", json=risky).get_json()

    assert 1 <= len(body["actions"]) <= 3
    reductions = [a["reduction"] for a in body["actions"]]
    assert reductions == sorted(reductions, reverse=True)
    for action in body["actions"]:
        assert action["probability"] == round(body["probability"] - action["reduction"], 2)
        assert action["changes"]


def test_recommendations_only_suggest_what_applies(client):
    loyal = customer(Contract="Two year", PaymentMethod="Credit card (automatic)", InternetService="No",
                     SecuritySupportCount=0)
    ids = {a["id"] for a in client.post("/recommendations", json=loyal).get_json()["actions"]}
    assert not ids & {"contract_one_year", "contract_two_year", "auto_payment", "security_support"}


def test_recommendations_validate_like_predict(client):
    response = client.post("/recommendations", json=customer(Contract="Mensual"))
    assert response.status_code == 400
    assert response.get_json()["field"] == "Contract"


# --- /predict/batch -------------------------------------------------------


def test_batch_with_the_contract_columns(client):
    rows = [
        "A1,Female,0,Yes,No,1,DSL,Month-to-month,Yes,Electronic check,29.85,1,0,No",
        "A2,Male,0,No,No,60,No,Two year,No,Credit card (automatic),20.05,0,0,No",
    ]
    body = upload(client, CSV_HEADER + "\n".join(rows)).get_json()

    assert body["summary"]["rows"] == 2
    assert body["summary"]["predicted"] == 2
    assert body["summary"]["errors"] == 0
    assert body["results"][0]["probability"] >= body["results"][1]["probability"]
    assert {r["id"] for r in body["results"]} == {"A1", "A2"}
    assert all(r["actual_churn"] is False for r in body["results"])


def test_batch_computes_the_counts_from_the_dataset_columns(client):
    header = (
        "gender,SeniorCitizen,Partner,Dependents,tenure,PhoneService,InternetService,OnlineSecurity,OnlineBackup,"
        "DeviceProtection,TechSupport,StreamingTV,StreamingMovies,Contract,PaperlessBilling,PaymentMethod,"
        "MonthlyCharges,TotalCharges\n"
    )
    row = "Female,0,Yes,No,1,No,DSL,No,Yes,No,No,No,No,Month-to-month,Yes,Electronic check,29.85,29.85\n"
    body = upload(client, header + row).get_json()
    single = client.post("/predict", json=VALID_CUSTOMER).get_json()

    assert body["results"][0]["customer"] == VALID_CUSTOMER
    assert body["results"][0]["probability"] == single["probability"]


def test_batch_reports_bad_rows_and_keeps_going(client):
    rows = [
        "B1,Female,0,Yes,No,1,DSL,Month-to-month,Yes,Electronic check,29.85,1,0,",
        "B2,Female,2,Yes,No,1,DSL,Month-to-month,Yes,Electronic check,29.85,1,0,",
        "B3,Female,0,Yes,No,1,No,Month-to-month,Yes,Electronic check,29.85,1,0,",
    ]
    body = upload(client, CSV_HEADER + "\n".join(rows)).get_json()

    assert body["summary"]["predicted"] == 1
    assert [(e["row"], e["field"]) for e in body["errors"]] == [(3, "SeniorCitizen"), (4, "SecuritySupportCount")]


@pytest.mark.parametrize(
    "text, message",
    [
        ("", "vacío"),
        ("a,b\n1,2\n", "faltan columnas"),
        (CSV_HEADER, "no tiene filas"),
    ],
)
def test_batch_rejects_files_it_cannot_use(client, text, message):
    response = upload(client, text)
    assert response.status_code == 400
    assert message in response.get_json()["error"]


def test_batch_without_file_returns_400(client):
    assert client.post("/predict/batch").status_code == 400


def test_batch_rejects_files_over_5_mb(client):
    response = upload(client, "x" * (5 * 1024 * 1024 + 1))
    assert response.status_code == 413


def test_batch_with_the_whole_dataset(client):
    body = client.post("/predict/batch?source=dataset").get_json()

    assert body["summary"]["rows"] == body["summary"]["predicted"] == 7043
    assert sum(body["summary"]["by_risk"].values()) == 7043
    assert body["summary"]["accuracy"] is not None


# --- CSV de Excel y otros detalles de /predict/batch ------------------------


def _row(customer_id="X-1", churn="Yes"):
    """Una fila de CSV_HEADER con el cliente válido."""
    return ",".join([customer_id, *(str(v) for v in VALID_CUSTOMER.values()), churn]) + "\n"


def test_batch_reads_csv_saved_by_excel_in_spanish(client):
    # Excel en español guarda "CSV (delimitado por comas)" en latin-1, no en UTF-8.
    # La ñ en latin-1 no es UTF-8 válido: antes este archivo se rechazaba.
    text = CSV_HEADER + _row(customer_id="PEÑA-01")
    response = client.post(
        "/predict/batch",
        data={"file": (io.BytesIO(text.encode("latin-1")), "clientes.csv")},
        content_type="multipart/form-data",
    )
    assert response.status_code == 200
    assert response.get_json()["results"][0]["id"] == "PEÑA-01"


@pytest.mark.parametrize("value, expected", [("yes", True), ("1", True), ("NO", False), ("0", False), ("", None)])
def test_batch_reads_churn_in_several_formats(client, value, expected):
    result = upload(client, CSV_HEADER + _row(churn=value)).get_json()["results"][0]
    assert result["actual_churn"] is expected


def test_batch_rejects_files_that_are_not_csv(client):
    response = upload(client, CSV_HEADER + _row(), name="clientes.xlsx")
    assert response.status_code == 400
    assert response.get_json()["field"] == "file"


def test_batch_too_big_says_the_limit(client):
    response = upload(client, "x" * (5 * 1024 * 1024 + 1))
    assert response.status_code == 413
    assert "5 MB" in response.get_json()["error"]


# --- CSV que antes daban un resultado equivocado o un error confuso ---------

SERVICES_HEADER = (
    "gender,SeniorCitizen,Partner,Dependents,tenure,InternetService,OnlineSecurity,OnlineBackup,DeviceProtection,"
    "TechSupport,StreamingTV,StreamingMovies,Contract,PaperlessBilling,PaymentMethod,MonthlyCharges\n"
)


@pytest.mark.parametrize("value", ["yes", "Sí", "1", ""])
def test_batch_rejects_unknown_service_values(client, value):
    # Antes contaba como que el cliente NO tenía el servicio, sin avisar.
    row = f"Female,0,Yes,No,1,DSL,No,{value},No,No,No,No,Month-to-month,Yes,Electronic check,29.85\n"
    body = upload(client, SERVICES_HEADER + row).get_json()
    assert body["summary"]["predicted"] == 0
    assert body["errors"][0]["field"] == "OnlineBackup"


def test_batch_reads_semicolons_and_decimal_commas(client):
    text = (CSV_HEADER + _row()).replace(",", ";").replace("29.85", "29,85")
    result = upload(client, text).get_json()["results"][0]
    assert result["customer"] == VALID_CUSTOMER


def test_batch_ignores_trailing_commas(client):
    body = upload(client, CSV_HEADER + _row().replace("\n", ",\n") * 2).get_json()
    assert body["summary"]["predicted"] == 2
    assert body["results"][0]["customer"] == VALID_CUSTOMER


def test_batch_reports_rows_with_too_many_values(client):
    body = upload(client, CSV_HEADER + _row().replace("\n", ",sobra\n") + _row(customer_id="X-2")).get_json()
    assert body["summary"]["predicted"] == 1
    assert body["errors"][0]["row"] == 2
    assert "más valores" in body["errors"][0]["error"]


def test_batch_skips_blank_lines_and_keeps_the_row_numbers(client):
    body = upload(client, CSV_HEADER + "\n" + _row()).get_json()
    assert [r["row"] for r in body["results"]] == [3]


def test_batch_rejects_repeated_columns(client):
    response = upload(client, CSV_HEADER.replace("Churn", "gender") + _row())
    assert response.status_code == 400
    assert "repetidas: gender" in response.get_json()["error"]


def test_security_groups_separate_customers_without_internet(client):
    dimensions = client.get("/insights").get_json()["dimensions"]
    groups = {g["label"]: g for g in next(d for d in dimensions if d["id"] == "SecurityLevel")["groups"]}
    assert groups["Sin internet"]["customers"] == 1526
    assert groups["Con internet, ninguno"]["customers"] == 1267
