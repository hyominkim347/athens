import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.api.knowledge import _sources


@pytest.fixture(autouse=True)
def clear_sources():
    _sources.clear()
    yield
    _sources.clear()


client = TestClient(app)


def test_upload_text_file():
    resp = client.post("/api/knowledge/upload", files={"file": ("test.txt", b"Hello world", "text/plain")})
    assert resp.status_code == 200
    data = resp.json()
    assert data["name"] == "test.txt"
    assert data["file_type"] == "txt"
    assert data["size_bytes"] == 11


def test_upload_rejects_unsupported_type():
    resp = client.post("/api/knowledge/upload", files={"file": ("test.exe", b"binary", "application/octet-stream")})
    assert resp.status_code == 400


def test_list_sources():
    client.post("/api/knowledge/upload", files={"file": ("a.txt", b"A", "text/plain")})
    client.post("/api/knowledge/upload", files={"file": ("b.csv", b"x,y\n1,2", "text/csv")})
    resp = client.get("/api/knowledge/sources")
    assert resp.status_code == 200
    assert len(resp.json()) == 2


def test_delete_source():
    resp = client.post("/api/knowledge/upload", files={"file": ("del.txt", b"bye", "text/plain")})
    source_id = resp.json()["id"]
    del_resp = client.delete(f"/api/knowledge/sources/{source_id}")
    assert del_resp.status_code == 200
    list_resp = client.get("/api/knowledge/sources")
    assert len(list_resp.json()) == 0


def test_submit_and_list_feedback():
    from app.api.knowledge import _feedbacks
    _feedbacks.clear()
    resp = client.post("/api/knowledge/feedback", json={
        "execution_id": "exec-123",
        "rating": 4,
        "comment": "Good result",
    })
    assert resp.status_code == 200
    assert resp.json()["rating"] == 4

    list_resp = client.get("/api/knowledge/feedback")
    assert len(list_resp.json()) == 1
    _feedbacks.clear()
