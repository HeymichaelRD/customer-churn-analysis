# 🚀 Instalar y ejecutar

> [← Volver al README](../README.md)

Cómo correr el proyecto en tu computadora, paso a paso.

## 📦 Instalación

### 1. Instala las herramientas (una sola vez)

| Herramienta | Para qué sirve | Descarga |
|---|---|---|
| **Python 3.14** | Correr el código del proyecto | [python.org/downloads](https://www.python.org/downloads/) |
| **Git** | Control de versiones | [git-scm.com](https://git-scm.com/downloads) |
| **GitHub Desktop** | Usar Git con botones, sin terminal | [desktop.github.com](https://desktop.github.com/) |
| **VS Code** | Editor de código y notebooks | [code.visualstudio.com](https://code.visualstudio.com/) |
| **Power BI Desktop** | Solo el equipo de dashboard | Microsoft Store |

> [!IMPORTANT]
> Al instalar Python en Windows, marca la casilla **"Add python.exe to PATH"** en la primera pantalla del instalador.

### 2. Descarga (clona) el proyecto

1. Abre **GitHub Desktop** e inicia sesión con tu cuenta de GitHub.
2. Ve a **File → Clone repository → URL**.
3. Pega la dirección del repo: `https://github.com/HeymichaelRD/customer-churn-analysis`
4. Elige en qué carpeta de tu computadora guardarlo y haz clic en **Clone**.
5. Haz clic en **Open in Visual Studio Code**.

### 3. Crea tu ambiente virtual e instala las librerías

En VS Code abre una terminal (**Terminal → New Terminal**) y ejecuta los comandos según tu sistema:

<details open>
<summary><b>🪟 Windows (PowerShell)</b></summary>

```powershell
# Crear el ambiente virtual (solo la primera vez)
py -3.14 -m venv .venv

# Activarlo (cada vez que abras una terminal nueva)
.venv\Scripts\Activate.ps1

# Instalar las librerías
pip install -r requirements.txt

# Crear tu archivo de configuración
copy .env.example .env
```

</details>

<details>
<summary><b>🍎 Mac / 🐧 Linux</b></summary>

```bash
# Crear el ambiente virtual (solo la primera vez)
python3.14 -m venv .venv

# Activarlo (cada vez que abras una terminal nueva)
source .venv/bin/activate

# Instalar las librerías
pip install -r requirements.txt

# Crear tu archivo de configuración
cp .env.example .env
```

</details>

✅ Sabrás que el ambiente está activo porque la terminal muestra **`(.venv)`** al principio de la línea.

> [!TIP]
> Si alguien agrega una librería nueva a `requirements.txt`, vuelve a correr `pip install -r requirements.txt` después de descargar los cambios.

---

## 💻 Cómo ejecutar

> Activa siempre el ambiente virtual antes de correr cualquier cosa.

**Notebooks (EDA y experimentos)**

Abre el `.ipynb` en VS Code y, arriba a la derecha, en **Select Kernel**, elige el Python de **`.venv`**.
También puedes usar Jupyter en el navegador:

```bash
jupyter notebook
```

**API (Flask)**

```bash
flask --app src/api/app run
```

La API queda disponible en `http://localhost:5000`. Para comprobar que está encendida, abre `http://localhost:5000/health` en el navegador: debe responder `{"status": "ok", ...}`.

**Página web**

Con la API corriendo, abre otra terminal:

```bash
python -m http.server 8000 --directory web
```

Luego abre `http://localhost:8000` en el navegador. Arriba a la derecha verás si la página está conectada con la API (punto verde) o no (punto rojo).

**Versión publicada**

| Qué | Enlace | Quién la publica |
|---|---|---|
| Página web | https://heymichaelrd.github.io/customer-churn-analysis/ | GitHub Actions ([`pages.yml`](../.github/workflows/pages.yml)) |
| Presentación | https://heymichaelrd.github.io/customer-churn-analysis/presentation/ | GitHub Actions ([`pages.yml`](../.github/workflows/pages.yml)) |
| API | https://customer-churn-talendig.onrender.com/health | Render ([`render.yaml`](../render.yaml)) |

Se actualizan solas cuando un cambio llega a `main`. La API se apaga tras 15 minutos sin visitas: la primera visita tarda alrededor de un minuto en despertarla.

**Robot de RPA**

```bash
python src/rpa/rpa_telco_churn.py
```

Necesita internet. Genera `data/output/telco_churn_rpa.csv` y anota cada ejecución en `src/rpa/datos/bitacora_ejecuciones.csv`. Esos archivos se quedan en tu computadora.

La versión oficial la genera **GitHub Actions** ([`.github/workflows/rpa.yml`](../.github/workflows/rpa.yml)) cada lunes, y la publica en la rama `rpa-data`. Para ejecutarlo a mano: pestaña **Actions → Robot RPA → Run workflow**.

> [!IMPORTANT]
> La rama `rpa-data` solo la escribe el robot. No trabajes en ella ni la unas a `main`.

**Pruebas**

```bash
pytest
```

---

## 🧯 Problemas comunes

<details>
<summary><b>"python" o "py" no se reconoce como comando</b></summary>

Python no quedó en el PATH. Reinstala Python y marca **"Add python.exe to PATH"** en la primera pantalla.

</details>

<details>
<summary><b>PowerShell dice "la ejecución de scripts está deshabilitada"</b></summary>

Ejecuta esto una sola vez y vuelve a activar el ambiente:

```powershell
Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned
```

</details>

<details>
<summary><b>El notebook dice <code>ModuleNotFoundError: No module named 'pandas'</code></b></summary>

El notebook está usando otro Python. Arriba a la derecha, en **Select Kernel**, elige el de **`.venv`**. Si sigue fallando, activa el ambiente y corre `pip install -r requirements.txt`.

</details>

<details>
<summary><b>GitHub Desktop muestra un conflicto</b></summary>

No borres nada ni fuerces nada. Avísale a Michael en el grupo y lo resuelven juntos.

</details>

<details>
<summary><b>Subí un archivo por error</b></summary>

Avísale a Michael. Si fue una contraseña, cámbiala de inmediato: aunque se borre después, queda en el historial.

</details>
