"""Pruebas del robot de RPA. No usan internet: la descarga de Kaggle se simula. Ejecutar con: pytest"""

import shutil
import sys
import types

import pandas as pd
import pytest

import rpa_telco_churn as rpa

RAW = rpa.RAIZ / "data" / "raw" / rpa.ARCHIVO_EN_KAGGLE
OFFICIAL = rpa.RAIZ / "data" / "output" / "telco_churn_dashboard_with_models.csv"
MODEL_COLUMNS = ["churn_probability", "predicted_churn", "segment", "segment_name"]


@pytest.fixture
def robot(tmp_path, monkeypatch):
    """El robot, pero guardando todo en una carpeta temporal y "descargando" el archivo que se le diga."""
    monkeypatch.setattr(rpa, "CARPETA_CRUDOS", tmp_path / "datos" / "crudos")
    monkeypatch.setattr(rpa, "ARCHIVO_BITACORA", tmp_path / "datos" / "bitacora.csv")
    monkeypatch.setattr(rpa, "ARCHIVO_POWER_BI", tmp_path / "output" / "telco_churn_rpa.csv")

    def run(df=None):
        download = tmp_path / "download.csv"
        if df is None:
            shutil.copy(RAW, download)
        else:
            df.to_csv(download, index=False)
        monkeypatch.setattr(rpa, "descargar_datos", lambda *args: download)
        return rpa.ejecutar_rpa()

    return run


@pytest.fixture
def raw():
    return pd.read_csv(RAW)


def output():
    return pd.read_csv(rpa.ARCHIVO_POWER_BI)


def last_log():
    return pd.read_csv(rpa.ARCHIVO_BITACORA).iloc[-1]


# --- Sin cambios: las cifras son las oficiales -------------------------------


def test_same_dataset_keeps_the_official_figures(robot):
    assert robot() is True
    result = output()
    assert result["FechaActualizacion"].notna().all()
    pd.testing.assert_frame_equal(result.drop(columns="FechaActualizacion"), pd.read_csv(OFFICIAL))

    log = last_log()
    assert log["Resultado"] == "EXITOSO"
    assert log["Filas"] == 7043
    assert log["ClientesQueAbandonaron"] == 1869
    assert log["Detalle"] == "Primera carga; 0 predichos por el robot"


def test_blank_total_charges_become_zero(robot):
    robot()
    result = output()
    assert (result.loc[result["tenure"] == 0, "TotalCharges"] == 0).all()
    assert (result["tenure"] == 0).sum() == 11


def test_second_run_does_not_repeat_the_historical_copy(robot):
    robot()
    robot()
    assert len(list(rpa.CARPETA_CRUDOS.glob("*.csv"))) == 1
    assert last_log()["Detalle"].startswith("Sin cambios en los clientes")


# --- Con cambios: los modelos finales predicen solo lo necesario --------------


def test_new_and_changed_customers_are_predicted(robot, raw):
    new = raw.iloc[[0]].assign(customerID="0000-NUEVO")
    raw.loc[1, ["Contract", "InternetService"]] = ["Month-to-month", "Fiber optic"]
    assert robot(pd.concat([raw, new], ignore_index=True)) is True
    result, official = output(), pd.read_csv(OFFICIAL)

    assert last_log()["Detalle"] == "Primera carga; 2 predichos por el robot"
    for row in (1, 7043):
        customer = result.loc[row]
        assert 0 <= customer["churn_probability"] <= 1
        assert customer["predicted_churn"] == int(customer["churn_probability"] >= 0.325)
    assert result.loc[7043, "customerID"] == "0000-NUEVO"
    assert result.loc[7043, "segment_name"] == official.loc[0, "segment_name"]
    assert result.loc[1, "segment_name"] == "Fibra en riesgo"

    # Los demás no cambian, aunque otros clientes sí
    same = result.index.difference([1, 7043])
    pd.testing.assert_frame_equal(result.loc[same, MODEL_COLUMNS], official.loc[same, MODEL_COLUMNS])


def test_the_order_of_the_rows_does_not_matter(robot, raw):
    assert robot(raw.sample(frac=1, random_state=42)) is True
    result = output().set_index("customerID").sort_index()
    official = pd.read_csv(OFFICIAL).set_index("customerID").sort_index()
    pd.testing.assert_frame_equal(result[MODEL_COLUMNS], official[MODEL_COLUMNS])


def test_log_counts_customers_that_come_and_go(robot, raw):
    robot()
    new = raw.iloc[[0]].assign(customerID="0000-NUEVO")
    robot(pd.concat([raw.iloc[2:], new], ignore_index=True))
    assert last_log()["Detalle"].startswith("1 clientes nuevos y 2 clientes que ya no aparecen")


# --- Errores: el archivo de Power BI no se toca --------------------------------


def break_column(df):
    return df.drop(columns="Contract")


def break_rows(df):
    return df.head(10)


def break_ids(df):
    return pd.concat([df, df.head(1)])


def break_churn(df):
    return df.assign(Churn="Tal vez")


def break_category(df):
    return df.assign(Contract="Semanal")


def break_number(df):
    return df.assign(MonthlyCharges=-1)


def set_first(df, **values):
    """Cambia datos del primer cliente (DSL, sin teléfono, 1 mes)."""
    df = df.astype({column: object for column in values})
    for column, value in values.items():
        df.loc[0, column] = value
    return df


def break_empty_id(df):
    return set_first(df, customerID=None)


def break_blank_id(df):
    return set_first(df, customerID="   ")


def break_big_charge(df):
    return set_first(df, MonthlyCharges=99999)


def break_infinite_charge(df):
    return set_first(df, MonthlyCharges="inf")


def break_half_month(df):
    return set_first(df, tenure=1.5)


def break_long_tenure(df):
    return set_first(df, tenure=999)


def break_internet(df):
    return set_first(df, InternetService="No")


def break_internet_extras(df):
    return set_first(df, TechSupport="No internet service")


def break_phone(df):
    return set_first(df, PhoneService="Yes")


def break_no_services(df):
    services = ["OnlineSecurity", "OnlineBackup", "DeviceProtection", "TechSupport", "StreamingTV", "StreamingMovies"]
    return set_first(df, InternetService="No", **{service: "No internet service" for service in services})


def break_incomplete(df):
    return df.head(1100)


@pytest.mark.parametrize(
    "change, message",
    [
        (break_column, "Faltan columnas"),
        (break_rows, "muy pocas filas"),
        (break_ids, "repetidos"),
        (break_churn, "Churn"),
        (break_category, "Contract"),
        (break_number, "MonthlyCharges"),
        (break_empty_id, "1 clientes sin código"),
        (break_blank_id, "1 clientes sin código"),
        (break_big_charge, "MonthlyCharges"),
        (break_infinite_charge, "MonthlyCharges"),
        (break_half_month, "enteros"),
        (break_long_tenure, "tenure"),
        (break_internet, "InternetService"),
        (break_internet_extras, "TechSupport"),
        (break_phone, "PhoneService"),
        (break_no_services, "sin teléfono ni internet"),
        (break_incomplete, "Desaparecieron 5943 de 7043"),
    ],
)
def test_invalid_file_does_not_touch_the_output(robot, raw, change, message):
    robot()
    before = rpa.ARCHIVO_POWER_BI.read_bytes()
    assert robot(change(raw)) is False
    assert rpa.ARCHIVO_POWER_BI.read_bytes() == before
    assert last_log()["Resultado"] == "ERROR"
    assert message in last_log()["Detalle"]


def test_failed_write_keeps_the_previous_file(robot, monkeypatch):
    robot()
    before = rpa.ARCHIVO_POWER_BI.read_bytes()

    def locked(*args):
        raise PermissionError("Power BI tiene el archivo abierto")

    monkeypatch.setattr(rpa.os, "replace", locked)
    assert robot() is False
    assert rpa.ARCHIVO_POWER_BI.read_bytes() == before
    assert list(rpa.ARCHIVO_POWER_BI.parent.iterdir()) == [rpa.ARCHIVO_POWER_BI]


def test_incomplete_file_is_rejected_on_the_first_run(robot, raw):
    assert robot(raw.head(1100)) is False
    assert not rpa.ARCHIVO_POWER_BI.exists()
    assert list(rpa.CARPETA_CRUDOS.glob("*.csv")) == []


def test_losing_a_few_customers_is_accepted(robot, raw):
    robot()
    assert robot(raw.iloc[700:]) is True
    assert len(output()) == 6343


def test_locked_log_does_not_stop_the_robot(robot, monkeypatch, capsys):
    robot()
    rpa.ARCHIVO_POWER_BI.unlink()
    original = pd.DataFrame.to_csv

    def locked(self, path, *args, **kwargs):
        if path == rpa.ARCHIVO_BITACORA:
            raise PermissionError("abierta en Excel")
        return original(self, path, *args, **kwargs)

    monkeypatch.setattr(pd.DataFrame, "to_csv", locked)
    assert robot() is True
    assert rpa.ARCHIVO_POWER_BI.exists()
    assert "AVISO: no se pudo anotar en la bitácora" in capsys.readouterr().out


def test_decimal_zeros_do_not_change_the_predictions(robot, raw):
    """Un 34.0 es el mismo mes que un 34: el cliente no cuenta como cambiado."""
    assert robot(raw.astype({"tenure": float, "SeniorCitizen": float})) is True
    pd.testing.assert_frame_equal(output().drop(columns="FechaActualizacion"), pd.read_csv(OFFICIAL))


# --- Descarga ------------------------------------------------------------------


def fake_kaggle(monkeypatch, folder, failures):
    """Una kagglehub de mentira que falla las primeras veces. Devuelve la lista de intentos."""
    attempts = []

    def dataset_download(dataset, force_download):
        attempts.append(dataset)
        if len(attempts) <= failures:
            raise ConnectionError("sin internet")
        return str(folder)

    monkeypatch.setitem(sys.modules, "kagglehub", types.SimpleNamespace(dataset_download=dataset_download))
    return attempts


def test_download_retries_until_it_works(monkeypatch, tmp_path):
    shutil.copy(RAW, tmp_path)
    attempts = fake_kaggle(monkeypatch, tmp_path, failures=2)
    assert rpa.descargar_datos("dataset", 0) == str(tmp_path / rpa.ARCHIVO_EN_KAGGLE)
    assert len(attempts) == 3


def test_download_gives_up_after_three_attempts(monkeypatch, tmp_path):
    attempts = fake_kaggle(monkeypatch, tmp_path, failures=99)
    with pytest.raises(Exception, match="después de 3 intentos"):
        rpa.descargar_datos("dataset", 0)
    assert len(attempts) == 3
