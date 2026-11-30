"""POST /recommendations: las acciones de retención que más bajan el riesgo de un cliente.

Cada acción cambia uno o dos datos del cliente (por ejemplo, el contrato). La API predice
al cliente con cada acción aplicada, en una sola llamada al modelo, y devuelve las que más
bajan la probabilidad, de mayor a menor efecto.

Son simulaciones del modelo: dicen cómo cambia el riesgo que estima el modelo, no garantizan
que el cliente se quede.
"""

import model_service

MAX_ACTIONS = 3
# Una acción que baja menos de esto (1 punto) no se muestra.
MIN_REDUCTION = 0.01
AUTOMATIC_PAYMENTS = {"Bank transfer (automatic)", "Credit card (automatic)"}


def _actions(customer):
    """Las acciones que tienen sentido para este cliente: (id, nombre, descripción, cambios)."""
    actions = []
    if customer["Contract"] == "Month-to-month":
        actions.append(
            ("contract_one_year", "Ofrecer un contrato de un año", "Pasar de mes a mes a un contrato de un año.",
             {"Contract": "One year"})
        )
    if customer["Contract"] != "Two year":
        actions.append(
            ("contract_two_year", "Ofrecer un contrato de dos años", "Pasar a un contrato de dos años.",
             {"Contract": "Two year"})
        )
    if customer["PaymentMethod"] not in AUTOMATIC_PAYMENTS:
        actions.append(
            ("auto_payment", "Pasar el pago a automático", "Pagar con tarjeta de crédito automática.",
             {"PaymentMethod": "Credit card (automatic)"})
        )
    if customer["InternetService"] != "No" and customer["SecuritySupportCount"] < 4:
        actions.append(
            ("security_support", "Sumar un servicio de seguridad o soporte",
             "Por ejemplo, soporte técnico o seguridad en línea, sin costo por un tiempo.",
             {"SecuritySupportCount": customer["SecuritySupportCount"] + 1})
        )
    actions.append(
        ("discount", "Bajar el cargo mensual un 10%", "Un descuento de fidelidad sobre lo que paga cada mes.",
         {"MonthlyCharges": round(customer["MonthlyCharges"] * 0.9, 2)})
    )
    return actions


def recommend(customer):
    """Recibe un cliente ya validado (ver schema.validate_customer)."""
    actions = _actions(customer)
    variants = [customer] + [{**customer, **changes} for *_, changes in actions]
    results = model_service.predict_many(variants)
    base = results[0]

    options = []
    for (action_id, name, description, changes), result in zip(actions, results[1:]):
        reduction = round(base["probability"] - result["probability"], 2)
        if reduction >= MIN_REDUCTION:
            options.append(
                {
                    "id": action_id,
                    "name": name,
                    "description": description,
                    "changes": changes,
                    "probability": result["probability"],
                    "risk_level": result["risk_level"],
                    "reduction": reduction,
                }
            )
    options.sort(key=lambda option: option["reduction"], reverse=True)
    return {
        "probability": base["probability"],
        "risk_level": base["risk_level"],
        "actions": options[:MAX_ACTIONS],
    }
