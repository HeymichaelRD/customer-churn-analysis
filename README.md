<div align="center">

<a href="https://heymichaelrd.github.io/customer-churn-analysis/">
  <img src="assets/readme/banner.webp" alt="¿Qué clientes están a punto de irse? Los 7,043 clientes del dataset, un punto por cliente: 1,869 se fueron, y K-Means los agrupa en 4 segmentos" width="100%">
</a>

<br>

**Predecimos qué clientes de telecomunicaciones se van a ir, por qué y qué ofrecerles para que se queden.**<br>
De un CSV de Kaggle a una página web, un robot y un dashboard.

<a href="https://heymichaelrd.github.io/customer-churn-analysis/"><img src="assets/readme/btn-web.svg" alt="Abrir la página web" height="46"></a>
&nbsp;
<a href="https://heymichaelrd.github.io/customer-churn-analysis/presentation/"><img src="assets/readme/btn-slides.svg" alt="Ver la presentación" height="46"></a>

<br>

[![Web](https://img.shields.io/website?url=https%3A%2F%2Fheymichaelrd.github.io%2Fcustomer-churn-analysis%2F&up_message=en%20l%C3%ADnea&down_message=apagada&label=web)](https://heymichaelrd.github.io/customer-churn-analysis/)
[![Robot RPA](https://github.com/HeymichaelRD/customer-churn-analysis/actions/workflows/rpa.yml/badge.svg)](https://github.com/HeymichaelRD/customer-churn-analysis/actions/workflows/rpa.yml)
![Python](https://img.shields.io/badge/Python-3.14-3776AB?logo=python&logoColor=white)
![scikit-learn](https://img.shields.io/badge/scikit--learn-1.9-F7931E?logo=scikitlearn&logoColor=white)
![Flask](https://img.shields.io/badge/Flask-3.1-000000?logo=flask&logoColor=white)
![Power BI](https://img.shields.io/badge/Power%20BI-Dashboard-F2C811)
![Pruebas](https://img.shields.io/badge/pruebas-132-38B6C8)

[El problema](#-el-problema) · [Página web](#-la-página-web) · [Cómo funciona](#-cómo-funciona) · [Hallazgos](#-qué-encontramos) · [Modelos](#-los-modelos) · [Robot](#-el-robot) · [Ejecutarlo](#-ejecutarlo-en-tu-computadora) · [Equipo](#-equipo)

</div>

## 🎯 El problema

Conseguir un cliente nuevo suele costar más que conservar uno. Si la empresa sabe **quién está por irse**, puede llamarlo a tiempo.

| 26.5% | US$139,131 | 70.2% |
|:---:|:---:|:---:|
| **de los clientes se fue**<br>1,869 de 7,043 | **pagaban al mes los que se fueron**<br>el 30.5% del ingreso | **se va en el grupo más riesgoso**<br>mes a mes, fibra óptica y primer año |

Usamos [Telco Customer Churn](https://www.kaggle.com/datasets/blastchar/telco-customer-churn) (Kaggle): datos de ejemplo de IBM sobre una empresa ficticia, con 7,043 clientes y 21 columnas.

## 🌐 La página web

<a href="https://heymichaelrd.github.io/customer-churn-analysis/">
  <img src="assets/readme/web.webp" alt="La página web en computadora y en celular: un cliente con 75% de probabilidad de irse" width="100%">
</a>

<br>

| Página | Qué hace |
|---|---|
| 🔮 **[Predecir](https://heymichaelrd.github.io/customer-churn-analysis/predict.html)** | Cambias un dato del cliente y su riesgo se recalcula. También muestra el ingreso en riesgo y las 3 acciones que más lo bajan |
| 📋 **[Por lotes](https://heymichaelrd.github.io/customer-churn-analysis/batch.html)** | Subes un CSV y obtienes la lista de a quién llamar primero |
| 💡 **[Hallazgos](https://heymichaelrd.github.io/customer-churn-analysis/insights.html)** | Con qué se relaciona el abandono y los 4 tipos de cliente |
| 📖 **[Sobre el proyecto](https://heymichaelrd.github.io/customer-churn-analysis/about.html)** | Qué modelos usamos, qué tan bien predicen y sus límites |

<table>
  <tr>
    <td width="50%"><img src="assets/readme/web-lotes.webp" alt="Por lotes: los 7,043 clientes ordenados por riesgo"></td>
    <td width="50%"><img src="assets/readme/web-hallazgos.webp" alt="Hallazgos: los 4 segmentos de K-Means"></td>
  </tr>
</table>

> [!NOTE]
> La API usa un servidor gratis que se apaga sin visitas. Si la página dice **«Despertando la API…»**, espera alrededor de un minuto.

## 🔄 Cómo funciona

```mermaid
flowchart TB
    K[("Kaggle<br/>7,043 clientes")]:::data --> C["🧹 Limpieza y EDA<br/>datos limpios y hallazgos"]:::step
    C --> M["🤖 Dos modelos<br/>K-Means y regresión logística"]:::ml
    M --> A["🔌 API en Flask<br/>9 rutas"]:::app
    A <--> W["🌐 Página web<br/>5 páginas"]:::app
    K --> R["🦾 Robot RPA<br/>cada lunes, en GitHub Actions"]:::bot
    M --> R
    R --> D[("rama rpa-data<br/>CSV actualizado")]:::data
    D -. "por conectar" .-> B["📊 Power BI<br/>dashboard"]:::app
    C --> B

    classDef data fill:#20202C,stroke:#62627A,color:#F2F2F7
    classDef step fill:#12333A,stroke:#38B6C8,color:#F2F2F7
    classDef ml fill:#26254F,stroke:#8B8BFF,color:#F2F2F7
    classDef app fill:#3A1A26,stroke:#F75E7A,color:#F2F2F7
    classDef bot fill:#362C14,stroke:#F4B740,color:#F2F2F7
```

<details>
<summary><b>🔮 Qué pasa cuando predices un cliente</b></summary>
<br>

```mermaid
sequenceDiagram
    autonumber
    actor U as Persona
    participant W as Página web<br/>GitHub Pages
    participant A as API Flask<br/>Render
    participant M as Modelos<br/>scikit-learn
    U->>W: Cambia el contrato del cliente
    W->>A: POST /predict con 12 campos
    A->>A: Valida los datos
    alt Un dato está mal
        A-->>W: 400 con el campo que falla
        W-->>U: Marca el campo en rojo
    else Todo bien
        A->>M: Calcula el riesgo y el segmento
        M-->>A: 0.75 y «Fibra en riesgo»
        A-->>W: Probabilidad, nivel y segmento
        W-->>U: Actualiza el anillo de riesgo
    end
```

El formato exacto de cada petición y respuesta está en [los contratos](docs/contratos.md).

</details>

<details>
<summary><b>🚀 Cómo se publica</b></summary>
<br>

```mermaid
flowchart LR
    PR["Pull Request<br/>revisado"] --> MAIN["main<br/>rama protegida"]
    MAIN --> GA["GitHub Actions"] --> GP["GitHub Pages<br/>web y presentación"]
    MAIN --> RE["Render<br/>API"]
    GP <-- "JSON" --> RE
```

Al unir un cambio a `main`, la parte que cambió se publica sola: la web y la presentación con [`pages.yml`](.github/workflows/pages.yml), y la API con [`render.yaml`](render.yaml).

</details>

## 💡 Qué encontramos

**Ningún dato explica el abandono por sí solo: el riesgo crece cuando se juntan.**

<img src="assets/readme/slide-riesgos.webp" alt="El abandono sube de 26.5% a 42.7%, 54.6% y 70.2% al sumar contrato mes a mes, fibra óptica y primer año" width="100%">

| Con qué se relaciona | Donde más se van | Donde menos se van |
|---|---|---|
| **Contrato** | Mes a mes: **42.7%** | Dos años: **2.8%** |
| **Antigüedad** | Hasta 12 meses: **47.4%** | 49 a 72 meses: **9.5%** |
| **Seguridad y soporte** | Ningún servicio: **56.7%** | Los 4 servicios: **5.3%** |

Son relaciones, no causas: los datos no dicen *por qué* se fue cada cliente.

## 🤖 Los modelos

### 🧩 Primero, cuatro tipos de cliente

K-Means agrupa a los clientes que se parecen **sin saber quién se fue**. Después vemos cuánto abandono hay en cada grupo.

<img src="assets/readme/slide-segmentos.webp" alt="Los 4 segmentos, con un punto por cliente" width="100%">

| Segmento | Clientes | Se&nbsp;fue | Qué hacer |
|---|---:|---:|---|
| 🩷 **Fibra en riesgo** | 1,931 | **56.7%** | Llamar primero: revisar la calidad y ofrecer un contrato de uno o dos años |
| 🟡 **DSL por fidelizar** | 1,618 | **26.5%** | Acompañarlos en los primeros meses: factura, pagos y uso |
| 🟣 **Conexión consolidada** | 1,966 | **11.9%** | Cuidar la relación y evitar descuentos generales |
| 🔵 **Telefonía estable** | 1,528 | **7.4%** | Atención regular y fidelidad de bajo costo |

Son propuestas para probar: el dataset no incluye campañas ni costos.

### 🎯 Después, quién se va a ir

Una **regresión logística** con 12 campos. Le ganó a Random Forest en F1 promedio (0.633 contra 0.626) con una regla fijada antes de comparar, y se puede explicar.

| Recall | Precisión | F1 | Umbral |
|:---:|:---:|:---:|:---:|
| **73.5%** | **51.7%** | **0.607** | **32.5%** |
| detecta a 275 de los<br>374 que se fueron | 275 de sus 532<br>alertas aciertan | equilibrio entre<br>las dos | elegido con<br>validación cruzada |

Medido en 1,409 clientes que no se usaron para elegir el modelo ni el umbral.

<table>
  <tr>
    <td width="50%"><img src="assets/readme/slide-umbral.webp" alt="El umbral decide a cuántos clientes se llama"></td>
    <td width="50%"><img src="assets/readme/slide-retencion.webp" alt="Con un contrato de dos años, el riesgo de este cliente baja de 75% a 43%"></td>
  </tr>
  <tr>
    <td align="center"><sub><b>El umbral decide a cuántos llamamos.</b> Muévelo en la <a href="https://heymichaelrd.github.io/customer-churn-analysis/presentation/#/13">diapositiva 13</a></sub></td>
    <td align="center"><sub><b>De 75% a 43%.</b> Prueba qué ofrecer en la <a href="https://heymichaelrd.github.io/customer-churn-analysis/presentation/#/19">diapositiva 19</a></sub></td>
  </tr>
</table>

<details>
<summary><b>⚠️ Lo que el modelo no demuestra</b></summary>
<br>

- **Relación no es causa.** Que el contrato baje la probabilidad no prueba que cambiarlo retenga al cliente.
- **Se equivoca.** Se le escapa 1 de cada 4 que se van, y casi la mitad de sus alertas son falsas.
- **Son datos de ejemplo,** una foto de un momento: no hay fechas ni campañas para medir la retención.
- **Falta revisar la equidad.** Usa género y edad, y no evaluamos si se equivoca más con algún grupo.

</details>

El detalle del entrenamiento está en [`README_modeling.md`](src/modeling/README_modeling.md).

## 🦾 El robot

Cada lunes, GitHub Actions ejecuta un robot que descarga los datos, los valida, predice solo a los clientes nuevos o con cambios y publica el resultado.

```mermaid
flowchart LR
    D["1. Descarga<br/>de Kaggle, 3 intentos"] --> V{"2. ¿Es válido?"}
    V -- "sí" --> P["3. Prepara<br/>segmento y riesgo"] --> G["4. Guarda<br/>reemplaza el CSV entero"] --> B["5. Anota<br/>en la bitácora"]
    V -- "no" --> X["Conserva el CSV anterior"] --> B
```

<img src="assets/readme/slide-actions.webp" alt="La primera ejecución en GitHub Actions: 56 segundos y 7,043 clientes publicados" width="100%">

Si llega un archivo incompleto, con códigos repetidos o incoherente, el CSV anterior **queda intacto**. Los datos publicados: [`telco_churn_rpa.csv`](https://raw.githubusercontent.com/HeymichaelRD/customer-churn-analysis/rpa-data/telco_churn_rpa.csv).

## 📊 El dashboard

En Power BI ([`dashboard/`](dashboard)), para responder tres preguntas:

| Página | Pregunta |
|---|---|
| **Perfil y comportamiento** | ¿Quiénes son nuestros clientes? |
| **Factor de abandono** | ¿Con qué se relaciona que se vayan? |
| **Modelo de riesgo** _(en construcción)_ | ¿A quién hay que llamar? |

## 💻 Ejecutarlo en tu computadora

Con **Python 3.14** y **Git** instalados:

```bash
git clone https://github.com/HeymichaelRD/customer-churn-analysis
cd customer-churn-analysis
python3.14 -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\Activate.ps1
pip install -r requirements.txt
cp .env.example .env               # Windows: copy .env.example .env
```

| Qué | Comando |
|---|---|
| **API** en `localhost:5000` | `flask --app src/api/app run` |
| **Página web** en `localhost:8000` | `python -m http.server 8000 --directory web` |
| **Robot** | `python src/rpa/rpa_telco_churn.py` |
| **Pruebas** | `pytest` |
| **Presentación** en `localhost:3030` | `cd presentation`, `npm install` y `npm run dev` |

En Windows, usa `py -3.14` en lugar de `python3.14`. El paso a paso y los problemas comunes están en [Instalar y ejecutar](docs/instalacion.md).

<details>
<summary><b>📁 Estructura de carpetas</b></summary>

```
customer-churn-analysis/
├── data/
│   ├── raw/             dataset original (no se modifica)
│   ├── processed/       datos limpios
│   └── output/          datos para Power BI y resultados
├── notebooks/           EDA y experimentos
├── src/
│   ├── cleaning/        limpieza
│   ├── modeling/        segmentación y modelo de churn
│   ├── api/             API en Flask
│   └── rpa/             robot
├── models/              modelos entrenados
├── web/                 página web (HTML, CSS y JavaScript)
├── dashboard/           Power BI
├── presentation/        presentación (Slidev)
├── tests/               132 pruebas automáticas
├── docs/                documentación
├── assets/              imágenes
├── requirements.txt     librerías
├── requirements-api.txt librerías de la API publicada
└── render.yaml          publicación de la API
```

</details>

## 📚 Documentación

| Tema | Documento |
|---|---|
| Instalar, ejecutar y problemas comunes | [instalacion.md](docs/instalacion.md) |
| Cómo trabajamos: ramas, Pull Requests y convenciones | [colaborar.md](docs/colaborar.md) y [guia-git.md](docs/guia-git.md) |
| Qué entrega cada equipo y el contrato de la API | [contratos.md](docs/contratos.md) |
| La API y la web, fase por fase | [api-web-fases.md](docs/api-web-fases.md) |
| Limpieza y EDA | [plan-cleaning-eda.md](docs/plan-cleaning-eda.md) |
| Los datos | [data/README.md](data/README.md) |
| Los modelos | [README_modeling.md](src/modeling/README_modeling.md) |
| La presentación | [presentation/README.md](presentation/README.md) |

## 👥 Equipo

| Equipo | Integrantes |
|---|---|
| 🧹 **Limpieza y EDA** | Bryan Abreu ([BryanAbreuu](https://github.com/BryanAbreuu)), Jhonfrer Villar, Leonis Matos |
| 🤖 **Modelos** | Anabel Doñe, María de los Ángeles, Teudys Pérez |
| 🦾 **RPA** | Samuel Rodriguez ([samuelrod2107](https://github.com/samuelrod2107)), Eilhard Molina, Hansliery Sanchez |
| 🌐 **API y Web** | Michael Pimentel ([HeymichaelRD](https://github.com/HeymichaelRD), mantenedor del repo), Christopher Pujols ([chpujols-DS07](https://github.com/chpujols-DS07)), Joan Acosta ([choanm](https://github.com/choanm)), Tancredi Serrano ([tancredi22](https://github.com/tancredi22)) |
| 📊 **Power BI** | José Ventura, Morehily Aquino, Elaine Medina, Ashly Decena |

<div align="center">
<br>

Proyecto final del **Técnico en Ciencia de Datos** en Talendig, 2026

[Página web](https://heymichaelrd.github.io/customer-churn-analysis/) · [Presentación](https://heymichaelrd.github.io/customer-churn-analysis/presentation/) · [Volver arriba](#readme)

</div>
