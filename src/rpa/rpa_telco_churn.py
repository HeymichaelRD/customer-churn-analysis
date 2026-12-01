#!/usr/bin/env python3
"""
RPA: Extracción y actualización automática de los datos (Customer Churn)
Proyecto Final de Ciencia de Datos - Opción A

Autor: Samuel Rodriguez
Equipo: RPA (rama rpa), con Eilhard Molina y Hansliery Sanchez

Este script es el robot. Cada vez que se ejecuta hace 5 pasos:
  1. Descarga el dataset desde Kaggle (con reintentos).
  2. Valida que el archivo esté bien.
  3. Prepara los datos: los limpia igual que el equipo de Limpieza (TotalCharges en
     blanco = 0) y les agrega el segmento y la probabilidad de abandono.
  4. Guarda una copia histórica y el archivo que lee Power BI.
  5. Anota lo que pasó en la bitácora.

Cómo ejecutarlo (desde la raíz del repo, con el .venv activo):
    python src/rpa/rpa_telco_churn.py

Qué genera:
    data/output/telco_churn_rpa.csv    los datos para Power BI
    src/rpa/datos/                     copias históricas y bitácora

    Nada de eso se sube a main. GitHub Actions ejecuta el robot cada lunes y publica el CSV
    y la bitácora en la rama rpa-data (ver .github/workflows/rpa.yml).

No modifica data/raw/ ni los archivos de los equipos de Limpieza y de Modelos.

De dónde salen las predicciones:
    - Cliente sin cambios: se copian las del equipo de Modelos (telco_churn_model_output.csv).
      Son probabilidades "out-of-fold": a cada cliente lo predijo un modelo que no lo había
      visto. Si el robot las volviera a calcular con el modelo final, saldrían otras cifras.
    - Cliente nuevo, o con algún dato distinto: se predice con los modelos de models/.

Código de salida (importante para GitHub Actions y el Programador de tareas):
    0 = la ejecución fue exitosa
    1 = hubo un error (el archivo de Power BI NO se modificó)
"""

import argparse
import filecmp
import json
import os
import shutil
import sys
import time
from datetime import datetime
from pathlib import Path

import joblib
import pandas as pd

# ----------------------------------------------------------------------------
# Configuración
# ----------------------------------------------------------------------------

# Las rutas se calculan a partir de la carpeta donde está este script, así el
# robot funciona igual sin importar desde dónde se ejecute (GitHub, Windows...).
BASE = Path(__file__).resolve().parent
RAIZ = BASE.parents[1]

# Usamos la limpieza del equipo de Limpieza y EDA, para no tener dos criterios distintos
sys.path.insert(0, str(RAIZ / "src" / "cleaning"))
from clean_data import ALLOWED_VALUES, EXPECTED_COLUMNS, INTERNET_EXTRAS, clean  # noqa: E402

# De dónde se descargan los datos (Kaggle)
DATASET_KAGGLE = "blastchar/telco-customer-churn"
ARCHIVO_EN_KAGGLE = "WA_Fn-UseC_-Telco-Customer-Churn.csv"

# Dónde se guardan
CARPETA_CRUDOS = BASE / "datos" / "crudos"
ARCHIVO_POWER_BI = RAIZ / "data" / "output" / "telco_churn_rpa.csv"
ARCHIVO_BITACORA = BASE / "datos" / "bitacora_ejecuciones.csv"

# Datos y modelos de los otros equipos (solo se leen)
ARCHIVO_LIMPIO = RAIZ / "data" / "processed" / "telco_churn_clean.csv"
ARCHIVO_MODELOS = RAIZ / "data" / "output" / "telco_churn_model_output.csv"
CARPETA_MODELOS = RAIZ / "models"

# Cómo debe ser un archivo correcto (las columnas son las del contrato del proyecto)
COLUMNAS_ESPERADAS = EXPECTED_COLUMNS
MINIMO_DE_FILAS = 1000

# Valores razonables (mínimo y máximo). En el dataset, la antigüedad llega a 72 meses y el
# cargo mensual a 118.75: dejamos margen, pero no tanto como para aceptar un error de captura
LIMITES = {"tenure": (0, 120), "MonthlyCharges": (0.01, 500)}

# Si desaparece más de esta parte de los clientes, lo más probable es que el archivo venga incompleto
MAXIMO_DE_PERDIDA = 0.10

# Cuántas veces intenta descargar si falla, y cuántos segundos espera entre intentos
INTENTOS = 3
SEGUNDOS_DE_ESPERA = 5


# ----------------------------------------------------------------------------
# Paso 1: Descargar los datos
# ----------------------------------------------------------------------------
def descargar_datos(dataset, segundos_de_espera=SEGUNDOS_DE_ESPERA):
    # Se importa aquí para que, si falta, el error también quede en la bitácora
    try:
        import kagglehub
    except ImportError:
        raise Exception("Falta la librería kagglehub. Instálala con: pip install -r requirements.txt")

    for intento in range(1, INTENTOS + 1):
        try:
            print("Intento", intento, "de", INTENTOS, "-> descargando desde Kaggle...")

            # Kaggle descarga el dataset y nos dice en qué carpeta lo dejó
            carpeta_descarga = kagglehub.dataset_download(dataset, force_download=True)
            ruta_archivo = os.path.join(carpeta_descarga, ARCHIVO_EN_KAGGLE)

            # Confirmamos que el archivo que esperamos está en la descarga
            if os.path.exists(ruta_archivo):
                print("Descarga exitosa.")
                return ruta_archivo

            print("La descarga no trajo el archivo", ARCHIVO_EN_KAGGLE)

        except Exception as error:
            print("No se pudo descargar:", error)

        # Si no es el último intento, esperamos antes de volver a intentar
        if intento < INTENTOS:
            time.sleep(segundos_de_espera)

    # Si llegamos aquí es porque fallaron todos los intentos
    raise Exception("No se pudo descargar el dataset de Kaggle después de " + str(INTENTOS) + " intentos")


# ----------------------------------------------------------------------------
# Paso 2: Validar los datos
# ----------------------------------------------------------------------------
def validar_datos(df):
    # 1. Revisamos las columnas
    columnas_faltantes = []
    for columna in COLUMNAS_ESPERADAS:
        if columna not in df.columns:
            columnas_faltantes.append(columna)

    if len(columnas_faltantes) > 0:
        raise Exception("Faltan columnas en el archivo: " + str(columnas_faltantes))

    # 2. Revisamos la cantidad de filas
    if len(df) < MINIMO_DE_FILAS:
        raise Exception("El archivo tiene muy pocas filas: " + str(len(df)))

    # 3. Revisamos que todos los clientes tengan código y que no haya repetidos
    sin_codigo = (df["customerID"].isna() | (df["customerID"].astype(str).str.strip() == "")).sum()
    if sin_codigo > 0:
        raise Exception("Hay " + str(sin_codigo) + " clientes sin código (customerID)")

    repetidos = df["customerID"].duplicated().sum()
    if repetidos > 0:
        raise Exception("Hay " + str(repetidos) + " códigos de cliente repetidos")

    # 4. Revisamos los valores de Churn
    for valor in df["Churn"].unique():
        if valor not in ["Yes", "No"]:
            raise Exception("La columna Churn tiene un valor que no esperábamos: " + str(valor))

    # 5. Revisamos las demás categorías: los modelos no conocen valores nuevos
    for columna, permitidos in ALLOWED_VALUES.items():
        valores_nuevos = set(df[columna].unique()) - set(permitidos)
        if valores_nuevos:
            raise Exception("La columna " + columna + " tiene valores que no esperábamos: " + str(valores_nuevos))

    # 6. Revisamos los números que usan los modelos
    for columna, (minimo, maximo) in LIMITES.items():
        # Los vacíos, los infinitos y los que se salen del rango dan False en between()
        if not pd.api.types.is_numeric_dtype(df[columna]) or not df[columna].between(minimo, maximo).all():
            raise Exception("La columna " + columna + " tiene valores vacíos, que no son números o fuera de "
                            + str(minimo) + " a " + str(maximo))
    if (df["tenure"] % 1 != 0).any():
        raise Exception("La columna tenure tiene meses que no son números enteros")

    # 7. Revisamos que los servicios tengan sentido (las mismas reglas del equipo de Limpieza)
    sin_telefono = df["PhoneService"] == "No"
    if ((df["MultipleLines"] == "No phone service") != sin_telefono).any():
        raise Exception("Hay clientes con MultipleLines que no coincide con PhoneService")

    sin_internet = df["InternetService"] == "No"
    for columna in INTERNET_EXTRAS:
        if ((df[columna] == "No internet service") != sin_internet).any():
            raise Exception("Hay clientes con " + columna + " que no coincide con InternetService")

    if (sin_telefono & sin_internet).any():
        raise Exception("Hay clientes sin teléfono ni internet")

    print("Validación correcta: el archivo tiene", len(df), "filas y", len(df.columns), "columnas.")


# ----------------------------------------------------------------------------
# Paso 3: Preparar los datos
# ----------------------------------------------------------------------------
def leer_json(ruta):
    return json.loads(ruta.read_text(encoding="utf-8"))


def agregar_conteos(df, info_modelo):
    """Agrega los dos conteos de servicios que usa el modelo de churn ("Yes" cuenta 1)."""
    df = df.copy()
    for conteo, servicios in info_modelo["derived_features"].items():
        df[conteo] = (df[servicios] == "Yes").sum(axis=1)
    return df


def predecir(df, info_modelo):
    """Segmento y probabilidad de abandono con los modelos finales de models/."""
    info_segmentos = leer_json(CARPETA_MODELOS / "segments_info.json")
    modelo_churn = joblib.load(CARPETA_MODELOS / "telco_churn_logistic.joblib")
    modelo_segmentos = joblib.load(CARPETA_MODELOS / "telco_customer_segments.joblib")

    nombres = {segmento["id"]: segmento["name"] for segmento in info_segmentos["segments"]}
    probabilidad = modelo_churn.predict_proba(df[info_modelo["input_columns"]])[:, 1]
    segmento = modelo_segmentos.predict(df[info_segmentos["columns"]])

    return pd.DataFrame({
        "churn_probability": probabilidad,
        "predicted_churn": (probabilidad >= info_modelo["threshold"]).astype(int),
        "segment": segmento,
        "segment_name": [nombres[int(numero)] for numero in segmento],
    }, index=df.index)


def agregar_predicciones(df):
    """Agrega las columnas de los modelos. Devuelve la tabla y cuántos clientes predijo el robot."""
    info_modelo = leer_json(CARPETA_MODELOS / "churn_model_info.json")
    clave = ["customerID"] + info_modelo["input_columns"]

    # Las predicciones oficiales, junto a los datos con los que se hicieron
    oficiales = agregar_conteos(pd.read_csv(ARCHIVO_LIMPIO), info_modelo)[clave]
    oficiales = oficiales.merge(pd.read_csv(ARCHIVO_MODELOS), on="customerID", validate="one_to_one")

    # Si el cliente y todos sus datos coinciden, se conserva la predicción oficial
    con_conteos = agregar_conteos(df, info_modelo)
    predicciones = con_conteos[clave].merge(oficiales, on=clave, how="left", validate="one_to_one")
    predicciones = predicciones.drop(columns=clave)
    predicciones.index = df.index

    # Los que quedaron vacíos son nuevos o tienen algún dato distinto
    por_predecir = predicciones["churn_probability"].isna()
    if por_predecir.any():
        nuevas = predecir(con_conteos[por_predecir], info_modelo)
        for columna in predicciones.columns:
            predicciones.loc[por_predecir, columna] = nuevas[columna]

    predicciones = predicciones.astype({"predicted_churn": int, "segment": int})
    return df.join(predicciones), int(por_predecir.sum())


def preparar_datos(df, fecha_hora):
    # Limpiamos con el mismo criterio del equipo de Limpieza (TotalCharges en blanco = 0)
    df = clean(df[COLUMNAS_ESPERADAS].reset_index(drop=True))
    df = df.astype({"tenure": int, "SeniorCitizen": int})

    # Agregamos el segmento y la probabilidad de abandono
    df, predichos = agregar_predicciones(df)

    # Agregamos la fecha de actualización
    df["FechaActualizacion"] = fecha_hora.strftime("%Y-%m-%d %H:%M:%S")

    print("Datos preparados. Clientes nuevos o con cambios, predichos por el robot:", predichos)
    return df, predichos


# ----------------------------------------------------------------------------
# Paso 4: Guardar los datos
# ----------------------------------------------------------------------------
def comparar_con_version_anterior(df_nuevo):
    # Si no existe un archivo anterior, es la primera vez que se ejecuta
    if not ARCHIVO_POWER_BI.exists():
        return "Primera carga"

    df_anterior = pd.read_csv(ARCHIVO_POWER_BI)

    clientes_antes = set(df_anterior["customerID"])
    clientes_ahora = set(df_nuevo["customerID"])

    nuevos = len(clientes_ahora - clientes_antes)
    eliminados = len(clientes_antes - clientes_ahora)

    if nuevos == 0 and eliminados == 0:
        return "Sin cambios en los clientes"
    return str(nuevos) + " clientes nuevos y " + str(eliminados) + " clientes que ya no aparecen"


def revisar_perdida(df_nuevo):
    """Detiene al robot si desaparecieron demasiados clientes: no reemplazamos datos buenos por incompletos."""
    # La primera vez todavía no hay versión anterior: comparamos con los datos limpios del proyecto
    referencia = ARCHIVO_POWER_BI if ARCHIVO_POWER_BI.exists() else ARCHIVO_LIMPIO
    clientes_antes = set(pd.read_csv(referencia)["customerID"])
    perdidos = len(clientes_antes - set(df_nuevo["customerID"]))

    if perdidos > len(clientes_antes) * MAXIMO_DE_PERDIDA:
        raise Exception("Desaparecieron " + str(perdidos) + " de " + str(len(clientes_antes))
                        + " clientes: el archivo parece incompleto")


def guardar_datos(ruta_descargada, df_preparado, fecha_hora):
    # 1. Copia histórica, tal como se descargó de Kaggle.
    #    Si el archivo es idéntico a la última copia guardada, no se repite: así el
    #    repositorio de GitHub no se llena de copias iguales cada semana.
    copias = sorted(CARPETA_CRUDOS.glob("telco_churn_*.csv"))
    if copias and filecmp.cmp(ruta_descargada, copias[-1], shallow=False):
        print("Copia histórica: el archivo es idéntico a la última copia (" + copias[-1].name + "), no se repite.")
    else:
        nombre_crudo = CARPETA_CRUDOS / ("telco_churn_" + fecha_hora.strftime("%Y-%m-%d_%H%M%S") + ".csv")
        shutil.copy(ruta_descargada, nombre_crudo)
        print("Copia histórica guardada:", nombre_crudo.name)

    # 2. Archivo para Power BI (reemplaza al anterior). Primero se escribe en un archivo
    #    temporal: si algo falla a la mitad, el anterior queda intacto.
    archivo_temporal = ARCHIVO_POWER_BI.with_suffix(".tmp")
    try:
        df_preparado.to_csv(archivo_temporal, index=False)
        os.replace(archivo_temporal, ARCHIVO_POWER_BI)
    finally:
        archivo_temporal.unlink(missing_ok=True)
    print("Archivo para Power BI actualizado:", ARCHIVO_POWER_BI.name)


# ----------------------------------------------------------------------------
# Paso 5: Anotar en la bitácora
# ----------------------------------------------------------------------------
def anotar_en_bitacora(fecha_hora, resultado, filas, clientes_abandono, detalle):
    linea = pd.DataFrame([{
        "FechaHora": fecha_hora.strftime("%Y-%m-%d %H:%M:%S"),
        "Resultado": resultado,
        "Filas": filas,
        "ClientesQueAbandonaron": clientes_abandono,
        "Detalle": detalle
    }])

    # Si la bitácora ya existe, agregamos la línea al final. Si no existe, la creamos.
    # Si no se puede escribir (por ejemplo, está abierta en Excel), avisamos sin detener al robot.
    try:
        if ARCHIVO_BITACORA.exists():
            linea.to_csv(ARCHIVO_BITACORA, mode="a", header=False, index=False)
        else:
            linea.to_csv(ARCHIVO_BITACORA, index=False)
    except OSError as error:
        print("AVISO: no se pudo anotar en la bitácora. ¿Está abierta en Excel?", error)


# ----------------------------------------------------------------------------
# El robot completo
# ----------------------------------------------------------------------------
def ejecutar_rpa(dataset=DATASET_KAGGLE, segundos_de_espera=SEGUNDOS_DE_ESPERA):
    """Ejecuta los 5 pasos. Devuelve True si salió bien y False si hubo un error."""
    fecha_hora = datetime.now()
    print("===== INICIO DEL ROBOT:", fecha_hora.strftime("%Y-%m-%d %H:%M:%S"), "=====")
    CARPETA_CRUDOS.mkdir(parents=True, exist_ok=True)
    ARCHIVO_POWER_BI.parent.mkdir(parents=True, exist_ok=True)

    try:
        # Paso 1: descargar
        ruta_descargada = descargar_datos(dataset, segundos_de_espera)
        df = pd.read_csv(ruta_descargada)

        # Paso 2: validar
        validar_datos(df)

        # Paso 3: preparar
        df_preparado, predichos = preparar_datos(df, fecha_hora)

        # Paso 4: comparar con la versión anterior y guardar
        revisar_perdida(df_preparado)
        detalle = comparar_con_version_anterior(df_preparado)
        detalle = detalle + "; " + str(predichos) + " predichos por el robot"
        guardar_datos(ruta_descargada, df_preparado, fecha_hora)

        # Paso 5: anotar en la bitácora
        clientes_abandono = int((df_preparado["Churn"] == "Yes").sum())
        anotar_en_bitacora(fecha_hora, "EXITOSO", len(df_preparado), clientes_abandono, detalle)
        fecha_fin = datetime.now()
        print("===== FIN DEL ROBOT:", fecha_fin.strftime("%Y-%m-%d %H:%M:%S"), "- EJECUCIÓN EXITOSA (" + detalle + ") =====")
        return True

    except Exception as error:
        # Si algo falla, no se toca el archivo de Power BI y se anota el error
        anotar_en_bitacora(fecha_hora, "ERROR", 0, 0, str(error))
        fecha_fin = datetime.now()
        print("===== FIN DEL ROBOT:", fecha_fin.strftime("%Y-%m-%d %H:%M:%S"), "- HUBO UN ERROR ->", error, "=====")
        print("El archivo de Power BI NO se modificó. Se mantiene la última versión buena.")
        return False


def main():
    parser = argparse.ArgumentParser(description="RPA de datos - Telco Customer Churn")
    parser.add_argument("--dataset", default=DATASET_KAGGLE,
                        help="Dataset de Kaggle a descargar (por defecto: " + DATASET_KAGGLE + ")")
    parser.add_argument("--espera", type=int, default=SEGUNDOS_DE_ESPERA,
                        help="Segundos de espera entre reintentos (por defecto: " + str(SEGUNDOS_DE_ESPERA) + ")")
    args = parser.parse_args()

    # En GitHub Actions, un secreto que no se configuró llega como texto vacío.
    # Lo quitamos para que kagglehub se comporte como si no hubiera credenciales
    # (el dataset es público y se puede descargar sin ellas).
    for variable in ("KAGGLE_USERNAME", "KAGGLE_KEY", "KAGGLE_API_TOKEN"):
        if variable in os.environ and not os.environ[variable].strip():
            del os.environ[variable]

    exito = ejecutar_rpa(args.dataset, args.espera)

    # El código de salida le dice a GitHub (o al Programador de tareas) si falló.
    sys.exit(0 if exito else 1)


if __name__ == "__main__":
    main()
