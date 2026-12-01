---
theme: default
title: Customer Churn Analysis
info: |
  Proyecto final del Técnico en Ciencia de Datos. Talendig, 2026.
colorSchema: dark
canvasWidth: 1280
aspectRatio: 16/9
transition: fade
# Con # en la dirección, GitHub Pages puede abrir y recargar cualquier diapositiva
routerMode: hash
# El modo presentador solo funciona en tu computadora
presenter: dev
mdc: true
lineNumbers: false
drawings:
  persist: false
fonts:
  provider: none
layout: full
guion: portada
---

<div class="cover">
  <CustomerField class="sea" mode="sea" :width="560" :height="720" :cell="7.5" />
  <div class="words">
    <h1>¿Qué clientes están a punto de irse?</h1>
    <p>Cada punto es uno de los 7,043 clientes. Los rojos ya se fueron.</p>
  </div>
  <p class="foot">Customer Churn Analysis<br>Proyecto final, Técnico en Ciencia de Datos. Talendig, 2026</p>
</div>

<style>
.cover { position: absolute; inset: 0; }
.cover .sea { position: absolute; right: 0; top: 0; }
.cover .words { position: absolute; left: 72px; top: 170px; width: 590px; }
.cover h1 { font-size: 76px !important; line-height: 0.98 !important; margin-bottom: 28px !important; }
.cover .words p { font-size: 25px; color: var(--fg-2); }
.cover .foot { position: absolute; left: 72px; bottom: 56px; font-size: 19px; color: var(--fg-3); }
</style>

---
guion: problema
---

# Uno de cada cuatro clientes se fue

<div class="body cols" style="grid-template-columns: 1fr; gap: 26px">
  <CustomerField mode="churn" from="sea" :width="1136" :height="250" :cell="6.2" :gap="28" />
  <div class="cols" style="grid-template-columns: 300px 1fr 1fr; gap: 44px">
    <p><span class="big is-high">26.5%</span><br>1,869 clientes se fueron en el último mes</p>
    <p><span class="mid">US$139,131</span><br>pagaban al mes los que se fueron: el 30.5% del ingreso</p>
    <p><span class="mid">73.5%</span><br>acertaría un modelo que diga «nadie se va». Por eso medimos recall y F1</p>
  </div>
</div>

<style>
.cols p .mid, .cols p .big { display: inline-block; margin-bottom: 10px; }
.cols p .mid { margin-top: 37px; }
.cols p { font-size: 20px; color: var(--fg-2); line-height: 1.35; }
</style>

---
guion: recorrido
---

# Cinco equipos, un solo recorrido

<div class="body"><PipelineMap /></div>

---
guion: equipos
---

# Nada entra a main sin revisión

<div class="body cols" style="grid-template-columns: 1fr 270px; gap: 64px">
  <table class="teams">
    <tbody>
      <tr><td><b>Limpieza y EDA</b></td><td>Bryan Abreu, Jhonfrer Villar, Leonis Matos</td></tr>
      <tr><td><b>Modelos</b></td><td>Anabel Doñe, María de los Ángeles, Teudys Pérez</td></tr>
      <tr><td><b>RPA</b></td><td>Samuel Rodriguez, Eilhard Molina, Hansliery Sanchez</td></tr>
      <tr><td><b>API y Web</b></td><td>Michael Pimentel, Christopher Pujols, Joan Acosta, Tancredi&nbsp;Serrano</td></tr>
      <tr><td><b>Power BI</b></td><td>José Ventura, Morehily Aquino, Elaine Medina, Ashly Decena</td></tr>
    </tbody>
  </table>
  <div class="cols" style="gap: 30px">
    <p><span class="big">21</span><br>Pull Requests unidos</p>
    <p><span class="big">132</span><br>pruebas automáticas</p>
  </div>
</div>

<style>
.teams { width: 100%; border-collapse: collapse; font-size: 21px; }
.teams td { padding: 18px 16px 18px 0; border: 0; border-top: 1px solid var(--line); vertical-align: top; line-height: 1.35; }
.teams td:first-child { width: 210px; white-space: nowrap; }
.teams tr { background: none !important; border: 0; }
</style>

---
team: datos
opens: true
guion: limpieza
---

# El dataset tenía un solo problema: 11 celdas vacías

<div class="body cols" style="grid-template-columns: 1fr 390px">
<div>
<p class="file">src/cleaning/clean_data.py</p>

```python {all|3-5|7-9|11-12}
def clean(df: pd.DataFrame) -> pd.DataFrame:
    clean_df = df.copy()
    total = pd.to_numeric(clean_df["TotalCharges"],
                          errors="coerce")
    blank = total.isna()

    # Los vacíos solo pueden ser clientes nuevos (tenure 0)
    assert (clean_df.loc[blank, "tenure"] == 0).all(), \
        "Hay TotalCharges vacíos con tenure mayor que 0"

    # Recién llegados: todavía no han pagado nada
    clean_df["TotalCharges"] = total.fillna(0.0)
    return clean_df
```

</div>
<ul class="facts">
  <li><strong>TotalCharges</strong> venía como texto, con 11 espacios en blanco</li>
  <li>Los 11 son clientes con <strong>0 meses</strong>: se llenan con 0, no se borran</li>
  <li>Ninguna otra columna cambia, y el script <strong>lo comprueba</strong></li>
  <li>Si el archivo trae algo raro, <strong>se detiene</strong></li>
</ul>
</div>

---
team: datos
guion: eda
---

# El contrato es lo que más se relaciona con irse

<div class="body"><DimensionExplorer /></div>

---
team: datos
clicks: 3
guion: riesgos
---

# Cuando los riesgos se juntan, se van siete de cada diez

<div class="body"><RiskLadder :step="$clicks" /></div>

---
team: modelos
opens: true
guion: segmentos
---

# K-Means encontró cuatro tipos de cliente sin saber quién se fue

<div class="body" style="margin-top: 20px"><SegmentBoard /></div>

---
team: modelos
guion: cuatro-grupos
---

# Elegimos cuatro grupos para poder actuar sobre ellos

<div class="body">
  <KCompare />
  <p style="margin-top: 14px; color: var(--fg-2); font-size: 20px">Con más grupos la silueta sube, pero el más pequeño baja al 8%. Con cuatro, ninguno tiene menos del 21% de los clientes.</p>
</div>

---
team: modelos
guion: campos
---

# De 21 columnas a 12 campos, con casi el mismo F1

<div class="body"><FieldFunnel /></div>

---
team: modelos
guion: comparacion
---

# La regresión logística ganó por poco

<div class="body cols" style="grid-template-columns: 1fr 286px; gap: 30px; margin-top: 44px">
  <SplitDots />
  <ul class="facts" style="align-content: start">
    <li>La regla la fijamos <strong>antes</strong>: empate si la diferencia de F1 es de 0.005 o menos</li>
    <li>La diferencia fue de <strong>0.007</strong></li>
    <li>Random Forest tiene más recall: <strong>0.777</strong> contra 0.739</li>
  </ul>
</div>

---
team: modelos
guion: examen
---

# En el examen final detectó a 74 de cada 100 que se fueron

<div class="body">
  <HoldoutBars />
  <p class="note" style="margin-top: 34px">1,409 clientes que no se usaron para elegir el modelo ni el umbral. F1: 0.607. Matriz: 778 verdaderos negativos, 257 falsos positivos, 99 falsos negativos y 275 verdaderos positivos.</p>
</div>

---
team: modelos
guion: umbral
---

# El umbral decide a cuántos clientes llamamos

<div class="body" style="margin-top: 18px"><ThresholdLab /></div>

---
team: rpa
opens: true
guion: robot
---

# El robot no deja pasar un archivo malo

<div class="body" style="margin-top: 24px"><RobotGate /></div>

---
team: rpa
guion: robot-codigo
---

# Conserva lo oficial y predice solo lo nuevo

<div class="body cols" style="grid-template-columns: 1fr 350px">
<div>
<p class="file">src/rpa/rpa_telco_churn.py (extracto)</p>

```python {all|1-4|6-8|10-13}
# Si el cliente y todos sus datos coinciden,
# se conserva la predicción oficial
predicciones = con_conteos[clave].merge(
    oficiales, on=clave, how="left")

# Los vacíos son nuevos o tienen algún dato distinto
por_predecir = predicciones["churn_probability"].isna()
nuevas = predecir(con_conteos[por_predecir], info_modelo)

# Primero se escribe un temporal: si algo falla
# a la mitad, el archivo anterior queda intacto
df_preparado.to_csv(archivo_temporal, index=False)
os.replace(archivo_temporal, ARCHIVO_POWER_BI)
```

</div>
<ul class="facts">
  <li>Usa la <strong>misma limpieza</strong> del equipo 1 y los <strong>mismos modelos</strong> del equipo 2</li>
  <li>Las cifras de Power BI no cambian si los datos no cambian</li>
  <li>El archivo se reemplaza <strong>entero o nada</strong></li>
  <li><strong>30 pruebas</strong> automáticas, sin internet</li>
</ul>
</div>

---
team: web
opens: true
guion: api
---

# La página pregunta, la API responde

<div class="body cols" style="grid-template-columns: 1fr 1fr; gap: 36px">
<div>
<p class="file">POST /predict recibe 12 campos</p>

```json
{
  "gender": "Female", "SeniorCitizen": 0,
  "Partner": "No", "Dependents": "No",
  "tenure": 8,
  "InternetService": "Fiber optic",
  "Contract": "Month-to-month",
  "PaperlessBilling": "Yes",
  "PaymentMethod": "Electronic check",
  "MonthlyCharges": 99.65,
  "SecuritySupportCount": 1,
  "StreamingServicesCount": 2
}
```

</div>
<div>
<p class="file">y responde con los dos modelos</p>

```json
{
  "churn": true,
  "probability": 0.75,
  "risk_level": "high",
  "segment": {
    "id": 2,
    "name": "Fibra en riesgo"
  },
  "model_version": "telco_churn_logistic"
}
```

</div>
</div>

<p style="font-size: 20px; color: var(--fg-2)">Flask, 9 rutas. La web nunca lee los modelos ni los datos: todo pasa por la API.</p>

---
team: web
guion: validacion
---

# Si el dato está mal, la API dice cuál

<div class="body cols" style="grid-template-columns: 1fr 400px; gap: 40px">
<div>
<p class="file">src/api/schema.py (extracto)</p>

```python {all|2-4|6-9}
def _is_number(value):
    # En Python, True también es un número: se excluye
    if not isinstance(value, (int, float)) \
            or isinstance(value, bool):
        return False
    try:
        return math.isfinite(value)  # ni NaN ni infinito
    except OverflowError:            # 10**400
        return False
```

<p class="file" style="margin-top: 18px">Respuesta 400</p>

```json
{ "error": "El campo tenure debe ser un número entero",
  "field": "tenure" }
```

</div>
<ul class="facts" style="align-content: start">
  <li>Valida <strong>tipo, valor, rango y coherencia</strong> antes de llamar al modelo</li>
  <li><strong>field</strong> dice el campo, y la página lo marca en rojo</li>
  <li>Una prueba predice a los 7,043 clientes y los compara con el equipo de Modelos: <strong>0 diferencias</strong></li>
  <li><strong>132 pruebas</strong> en todo el proyecto</li>
</ul>
</div>

---
team: web
guion: paginas
---

# Cinco páginas para decidir a quién llamar

<div class="body" style="margin-top: 22px"><ScreenTour /></div>

---
team: web
guion: retencion
---

# De 75% a 43%: qué ofrecerle a este cliente

<div class="body" style="margin-top: 40px"><RetentionCase /></div>

<p style="font-size: 19px; color: var(--fg-3)">El modelo compara clientes parecidos. No demuestra que cambiar el contrato cause que se quede.</p>

---
team: web
guion: actions
---

# Cada lunes el robot corre solo, en GitHub

<div class="body cols" style="grid-template-columns: 560px 1fr; gap: 48px; margin-top: 22px">
<div>
<p class="file">.github/workflows/rpa.yml (extracto)</p>

```yaml {all|2-4|6-7|9-12|all}
on:
  schedule:
    - cron: "0 12 * * 1"  # lunes, 8 a. m.
  workflow_dispatch:      # y un botón

permissions:
  contents: write

steps:
  - run: pip install -r requirements.txt
  - run: python src/rpa/rpa_telco_churn.py
  - run: git push origin rpa-data
```

<p class="note" style="margin-top: 16px">Publica en <strong>rpa-data</strong>, una rama aparte con dirección fija. Power BI la puede leer; main sigue protegida.</p>
</div>
<ActionsRun />
</div>

---
team: dashboard
opens: true
guion: dashboard
---

# El dashboard responde tres preguntas

<div class="body" style="margin-top: 36px"><DashboardPages /></div>

---
after: true
guion: acciones
---

# Una acción distinta para cada grupo

<div class="body cols actions">
  <div><i style="background: #C9559A"></i><h2>Fibra en riesgo</h2><p class="rate">56.7% se fue</p><p>Llamar primero. Revisar la calidad del servicio y ofrecer un contrato de uno o dos años.</p></div>
  <div><i style="background: #A08F22"></i><h2>DSL por fidelizar</h2><p class="rate">26.5% se fue</p><p>Acompañarlos en los primeros meses: factura, pagos y uso del servicio.</p></div>
  <div><i style="background: #7471F0"></i><h2>Conexión consolidada</h2><p class="rate">11.9% se fue</p><p>Cuidar la relación. Evitar descuentos generales: ya se quedan.</p></div>
  <div><i style="background: #3F98D6"></i><h2>Telefonía estable</h2><p class="rate">7.4% se fue</p><p>Atención regular y fidelidad de bajo costo.</p></div>
</div>

<p style="font-size: 20px; color: var(--fg-2)">Son propuestas para probar: el dataset no incluye campañas, costos ni resultados.</p>

<style>
.actions { grid-template-columns: repeat(4, 1fr); gap: 40px; margin-top: 44px !important; }
.actions i { display: block; height: 8px; border-radius: 4px; margin-bottom: 20px; }
.actions h2 { font-size: 25px !important; min-height: 62px; }
.actions { align-content: start; }
.actions .rate { font: 700 38px/1.1 var(--display); letter-spacing: -0.03em; margin-bottom: 18px; white-space: nowrap; }
.actions p:last-child { font-size: 24px; color: var(--fg-2); }
</style>

---
after: true
guion: limites
---

# Lo que este proyecto no demuestra

<div class="body cols" style="grid-template-columns: 1fr 1fr; column-gap: 72px; row-gap: 0; align-content: start">
  <div class="limit"><h2>Relación no es causa</h2><p>La fibra se relaciona con irse. Puede ser el precio, la calidad o la competencia, y eso no está en los datos.</p></div>
  <div class="limit"><h2>Son datos de ejemplo</h2><p>IBM los preparó como una foto de un momento. No hay fechas ni campañas para medir si la retención funciona.</p></div>
  <div class="limit"><h2>El modelo se equivoca</h2><p>Se le escapa 1 de cada 4 que se van, y casi la mitad de sus alertas son falsas.</p></div>
  <div class="limit"><h2>Falta revisar la equidad</h2><p>Usa género y edad. No evaluamos si se equivoca más con algún grupo.</p></div>
</div>

<style>
.limit { border-top: 1px solid var(--line); padding: 34px 0 56px; }
.limit h2 { font-size: 34px !important; margin-bottom: 12px !important; }
.limit p { font-size: 25px; color: var(--fg-2); }
</style>

---
after: true
guion: demo
---

# Demo en vivo: del problema a la llamada, en tres minutos

<div class="body cols" style="grid-template-columns: 1fr 250px; gap: 72px">
  <ol class="demo">
    <li><b>Inicio</b><span>Los 7,043 clientes, por riesgo</span></li>
    <li><b>Predecir</b><span>Un cliente de alto riesgo, su segmento y qué ofrecerle</span></li>
    <li><b>Simulador</b><span>Cambiar el contrato y ver bajar el riesgo</span></li>
    <li><b>Hallazgos</b><span>Los cuatro segmentos</span></li>
    <li><b>Por lotes</b><span>El dataset completo, ordenado por riesgo</span></li>
    <li><b>GitHub Actions</b><span>Pulsar el botón y ver correr al robot</span></li>
  </ol>
  <div class="qr"><QrRepo /></div>
</div>

<style>
.demo { margin: 0; padding: 0; list-style: none; counter-reset: n; }
.demo li { counter-increment: n; display: grid; grid-template-columns: 44px 190px 1fr; align-items: baseline; padding: 13px 0; border-top: 1px solid var(--line); margin: 0; }
.demo li::before { content: counter(n); color: var(--accent); font: 700 24px/1 var(--display); }
.demo b { font: 650 23px/1.2 var(--display); }
.demo span { font-size: 20px; color: var(--fg-2); }
</style>

---
layout: full
guion: cierre
---

<div class="end">
  <CustomerField class="sea" mode="churn" from="sea" :width="560" :height="720" :cell="7.5" :gap="16" />
  <div class="words">
    <h1>Ahora sabemos a quién llamar primero</h1>
    <p>Gracias. ¿Preguntas?</p>
  </div>
  <p class="foot">github.com/HeymichaelRD/customer-churn-analysis</p>
</div>

<style>
.end { position: absolute; inset: 0; }
.end .sea { position: absolute; right: 0; top: 0; }
.end .words { position: absolute; left: 72px; top: 190px; width: 570px; }
.end h1 { font-size: 72px !important; line-height: 1 !important; margin-bottom: 28px !important; }
.end .words p { font-size: 28px; color: var(--fg-2); }
.end .foot { position: absolute; left: 72px; bottom: 56px; font-size: 19px; color: var(--fg-3); }
</style>
