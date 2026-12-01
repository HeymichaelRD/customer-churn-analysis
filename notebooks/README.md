# Notebooks

Cada persona tiene sus propios notebooks y nunca edita el de otro (regla 4 de [Cómo colaborar](../docs/colaborar.md)). Nombre: `NN_tema_nombre.ipynb`.

| Notebook | Autor | Equipo | Qué contiene |
|---|---|---|---|
| `02_eda_bryan.ipynb` | Bryan Abreu | Limpieza y EDA | EDA completo: verificación de la data, calidad de datos, churn por variable, segmentos de alto riesgo, impacto en ingresos, hallazgos y notas de criterio |
| `03_modeling_teudys.ipynb` | Teudys Perez | Modelos | Comparación de clasificadores, reducción de variables, ajuste del umbral, comparación de métodos de segmentación y perfiles de clientes |
| `04_eda_samuel.ipynb` | Samuel Rodriguez, Eilhard Molina y Hansliery Sanchez | RPA | EDA del equipo de RPA: calidad de los datos, abandono por variable, perfil del cliente con más riesgo y conclusiones. Lee el CSV de `data/raw/` |

> Cuando agregues un notebook, súmalo a esta tabla en el mismo Pull Request.

## Cómo abrirlos

- **Solo para verlos:** haz clic en el archivo aquí en GitHub. Se muestran con los gráficos, sin instalar nada.
- **Para correrlos:** ábrelos en VS Code y, en **Select Kernel**, elige el Python de `.venv`. Antes de ejecutar `02_eda_bryan.ipynb`, corre `python src/cleaning/clean_data.py`; `03_modeling_teudys.ipynb` usa el CSV limpio de `data/processed/` y requiere los scripts de modelos indicados en [`src/modeling/README_modeling.md`](../src/modeling/README_modeling.md).

## Hallazgos principales del EDA

Resumen; el detalle está en el notebook y en [`docs/plan-cleaning-eda.md`](../docs/plan-cleaning-eda.md).

1. Se fue el 26.5% de los clientes: US$139,131 al mes, el 30.5% del ingreso.
2. Contrato mes a mes: 42.7% de bajas; un año: 11.3%; dos años: 2.8%.
3. Primer año: 47.4% de bajas, contra 9.5% con más de 4 años.
4. La fibra óptica (41.9%) y el cheque electrónico (45.3%) se relacionan con más bajas.
5. Entre clientes con internet, sin seguridad en línea o soporte técnico se van casi el triple (~42% contra ~15%).
