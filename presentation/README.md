# Presentación del proyecto

Hecha con [Slidev](https://sli.dev/) (Vue 3), con el modo oscuro de la página web. Son 25 diapositivas, unos 25 minutos más la demo.

## Abrirla

```bash
cd presentation
npm install
npm run dev
```

Se abre en `http://localhost:3030`.

- **Flechas** o **espacio:** avanzar y retroceder.
- **`O`:** ver todas las diapositivas. **`F`:** pantalla completa.
- **Modo presentador:** `http://localhost:3030/#/presenter/1`. Muestra el guion de cada diapositiva, con quién habla y cuánto tiempo.

### El guion

Está en `guion.md`, que **no se sube a GitHub** ni se publica: pídeselo a Michael y guárdalo en esta carpeta. Cada parte empieza con `## ` y la clave `guion:` de su diapositiva en `slides.md`.

Si lo cambias, reinicia la presentación. No edites las notas con el lápiz del modo presentador: eso las guarda en `slides.md`, que sí es público.

## Quién presenta

| Diapositivas | Equipo |
|---|---|
| 1 a 4 | Introducción (Michael) |
| 5 a 7 | Limpieza y EDA |
| 8 a 13 | Modelos |
| 14 y 15 | RPA |
| 16 a 20 | API y Web, con **GitHub Actions** |
| 21 | Power BI |
| 22 a 25 | Cierre y demo en vivo |

El reparto dentro del equipo API y Web es una propuesta: está en el guion.

**Si hay menos tiempo,** se pueden saltar la 9, 10, 13, 15 y 17 sin perder el hilo.

## Diapositivas interactivas

| Diapositiva | Qué se puede hacer |
|---|---|
| 6 | Cambiar de criterio: contrato, antigüedad, internet, pago, seguridad |
| 8 | Clic en un segmento para destacarlo |
| 13 | Mover el umbral del modelo |
| 18 | Ver cada página de la web |
| 19 | Probar acciones de retención en un cliente |

## Actualizarla

- **Cifras:** salen de `data/` y `models/`. Si cambian, desde la raíz del repo y con el `.venv` activo: `python presentation/scripts/build_data.py`
- **Equipos, pruebas y Pull Requests:** [`config/facts.ts`](config/facts.ts) y la diapositiva 4.
- **Dashboard terminado:** en `config/facts.ts`, `riskPageReady: true`. Para mostrar capturas, guárdalas en `public/dashboard/` y escribe su nombre en `image`.
- **Enlaces:** [`config/links.ts`](config/links.ts).
- **Capturas de la web:** `public/shots/` (1280 × 800).

## Publicarla

Se publica sola en https://heymichaelrd.github.io/customer-churn-analysis/presentation/ cada vez que un cambio llega a `main` ([`pages.yml`](../.github/workflows/pages.yml)). Las partes interactivas también funcionan ahí.
