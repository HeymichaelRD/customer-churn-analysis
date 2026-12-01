"""Pruebas de la API de Flask. Ejecutar con: pytest"""

from pathlib import Path

import pytest


def test_health_returns_ok(client):
    response = client.get("/health")

    assert response.status_code == 200
    assert response.get_json()["status"] == "ok"
    assert "model_version" in response.get_json()


def test_unknown_route_returns_json_error(client):
    response = client.get("/ruta-que-no-existe")

    assert response.status_code == 404
    assert "error" in response.get_json()


@pytest.mark.parametrize(
    "origin", ["http://localhost:8000", "http://127.0.0.1:8000", "https://heymichaelrd.github.io"]
)
def test_cors_allows_the_web_page(client, origin):
    response = client.get("/health", headers={"Origin": origin})

    assert response.headers["Access-Control-Allow-Origin"] == origin


def test_cors_blocks_other_pages(client):
    response = client.get("/health", headers={"Origin": "https://otra-pagina.github.io"})

    assert "Access-Control-Allow-Origin" not in response.headers


def test_published_api_uses_the_same_versions():
    """requirements-api.txt (Render) debe tener las versiones con que se entrenó el modelo."""
    root = Path(__file__).resolve().parents[1]
    lines = (root / "requirements.txt").read_text(encoding="utf-8").splitlines()
    published = (root / "requirements-api.txt").read_text(encoding="utf-8").splitlines()
    packages = [line for line in published if "==" in line and not line.startswith(("#", "gunicorn"))]

    assert packages
    assert [line for line in packages if line not in lines] == []
