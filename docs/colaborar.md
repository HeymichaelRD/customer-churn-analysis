# 🤝 Cómo colaborar

> [← Volver al README](../README.md)

Cómo trabajamos en equipo durante el proyecto: ramas, reglas, Pull Requests y convenciones.

## 👥 Equipos

Cada equipo trabaja **en su carpeta** y **en su rama**. Así nadie pisa el trabajo de otro.

| Equipo | Carpeta | Rama | Entrega |
|---|---|---|---|
| 🧹 Limpieza y 🔍 EDA | `src/cleaning/` y `notebooks/` | `cleaning-eda` | Datos limpios en `data/processed/` y notebooks con el análisis y los hallazgos |
| 🤖 Modelos de ML | `src/modeling/` | `modeling` | Dos modelos en `models/`: primero, la segmentación de clientes con K-Means; después, el modelo que predice el churn |
| 🔌 API y 🌐 Web | `src/api/` y `web/` | `api-web` | API en Flask que devuelve predicciones y página en HTML/CSS/JS que la consume |
| 📊 Dashboard | `dashboard/` | `dashboard` | Archivo `.pbix` de Power BI |
| ⚙️ RPA | `src/rpa/` | `rpa` | Robot en Python que actualiza los datos para Power BI |

> [!TIP]
> El plan del equipo API y Web (qué construimos, en qué fases y quién hace qué) está en [`plan-api-web.md`](plan-api-web.md). Lo que se construyó en cada fase, con un documento por fase, está en [`api-web-fases.md`](api-web-fases.md).
>
> El avance y los criterios del equipo de Limpieza y EDA están en [`plan-cleaning-eda.md`](plan-cleaning-eda.md).

---

> [!TIP]
> ¿Primera vez con Git? Lee la **[Guía de Git del proyecto](guia-git.md)**: qué es Git, para qué sirve y los comandos esenciales para colaborar, con ejemplos de este proyecto.

## 🥇 Reglas de oro

1. 🚫 **Nunca trabajes directo en `main`.** Trabaja siempre en la rama de tu equipo.
2. ⬇️ **Antes de empezar, descarga los últimos cambios** (*Fetch origin* → *Pull origin*).
3. 📂 **Trabaja solo en la carpeta de tu equipo.** Si necesitas algo de otra carpeta, habla con ese equipo.
4. 📓 **Cada persona tiene sus propios notebooks.** Nunca edites el notebook de otra persona.
5. 💾 **Haz commits pequeños y seguido**, con un mensaje que explique qué hiciste.
6. 🔐 **Nunca subas contraseñas.** Van en tu `.env`, que no se sube.
7. 📦 **Solo el responsable sube** los datos oficiales (`data/processed/`, `data/output/`), los modelos (`models/`) y el `.pbix`. Para tus pruebas usa una carpeta `tmp/`, que Git ignora.

## 👣 Paso a paso con GitHub Desktop

```mermaid
flowchart LR
    A["1. Pull origin<br/>bajar cambios"] --> B["2. Cambiar a<br/>la rama del equipo"]
    B --> C["3. Trabajar<br/>en VS Code"]
    C --> D["4. Commit<br/>guardar cambios"]
    D --> E["5. Push origin<br/>subir cambios"]
    E --> F["6. Pull Request<br/>pedir revisión"]
    F --> G["7. Revisión<br/>y merge a main"]
```

1. **Bajar cambios:** clic en **Fetch origin** y luego en **Pull origin**.
2. **Cambiar de rama:** en **Current branch**, elige la rama de tu equipo (por ejemplo `cleaning-eda`).
3. **Actualizar tu rama con `main`:** menú **Branch → Update from main**. Así tienes lo último que aprobaron los otros equipos.
4. **Trabajar:** haz tus cambios en VS Code.
5. **Commit:** en GitHub Desktop revisa los archivos de la izquierda (desmarca los que no quieras subir), escribe un resumen abajo y clic en **Commit to `<tu-rama>`**.
6. **Subir:** clic en **Push origin**.
7. **Pull Request:** clic en **Preview Pull Request** (o **Create Pull Request**, según tu versión). Se abre GitHub en el navegador: describe qué hiciste y clic en **Create pull request**.
8. **Revisión:** Michael (mantenedor del repo) revisa y, si todo está bien, lo une a `main` (*merge*).

## 💬 Mensajes de commit

Escribe en español, en presente, empezando con el área:

```
cleaning: elimina clientes duplicados
eda: agrega gráfico de churn por tipo de contrato
api: crea endpoint /predict
```

<details>
<summary><b>📖 Glosario de Git para principiantes</b></summary>

| Término | Qué significa |
|---|---|
| **Repositorio (repo)** | La carpeta del proyecto con todo su historial de cambios. |
| **Clonar** | Descargar el repo de GitHub a tu computadora. |
| **Commit** | Una "foto" de tus cambios, con un mensaje que explica qué hiciste. |
| **Rama (branch)** | Una copia paralela del proyecto donde puedes trabajar sin afectar `main`. |
| **`main`** | La rama principal, con la versión aprobada del proyecto. |
| **Push** | Subir tus commits a GitHub. |
| **Pull** | Bajar a tu computadora los cambios que otros subieron. |
| **Pull Request (PR)** | Una solicitud para unir tu rama a `main`, que otra persona revisa. |
| **Mantenedor (maintainer)** | La persona que revisa los Pull Requests y los une a `main`. |
| **Merge** | Unir los cambios de una rama con otra. |
| **Conflicto** | Cuando dos personas cambiaron la misma parte de un archivo y Git no sabe cuál dejar. |

</details>

---

## 📏 Convenciones

- **Idioma:** el código (variables, funciones, archivos) va en **inglés**, igual que las columnas del dataset. Los comentarios, notebooks y documentación van en **español**.

  ```python
  # Convertimos el cargo total a número; los valores en blanco quedan como NaN
  raw_df["TotalCharges"] = pd.to_numeric(raw_df["TotalCharges"], errors="coerce")
  ```

- **Nombres de archivos y carpetas:** sin tildes, sin ñ y sin espacios. Usa guion bajo: `clean_data.py`, no `clean data.py`.
- **Notebooks:** `NN_tema_nombre.ipynb`. Por ejemplo: `01_cleaning_juan.ipynb`, `02_eda_maria.ipynb`.
- **Datos originales:** lo que está en `data/raw/` **no se modifica nunca**. La limpieza genera archivos nuevos en `data/processed/`.
- **Librerías nuevas:** se agregan a `requirements.txt` con su versión fija (`nombre==X.Y.Z`).
