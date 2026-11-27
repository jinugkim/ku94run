"""Unit tests for Cloud Run Kakao Auth Service using an in-memory Firestore double."""

from __future__ import annotations

from copy import deepcopy
from typing import Any

import pytest
from fastapi.testclient import TestClient

import server


class _FakeSnap:
    def __init__(self, doc_id: str, data: dict[str, Any] | None, ref: "_FakeDocRef"):
        self.id = doc_id
        self._data = deepcopy(data) if data is not None else None
        self.reference = ref

    @property
    def exists(self) -> bool:
        return self._data is not None

    def to_dict(self) -> dict[str, Any] | None:
        return deepcopy(self._data) if self._data is not None else None


class _FakeDocRef:
    def __init__(self, store: dict[str, dict[str, dict[str, Any]]], col: str, doc_id: str):
        self._store = store
        self._col = col
        self.id = doc_id

    def get(self, transaction: Any = None) -> _FakeSnap:
        return _FakeSnap(self.id, self._store.setdefault(self._col, {}).get(self.id), self)

    def set(self, data: dict[str, Any], merge: bool = False) -> None:
        col_data = self._store.setdefault(self._col, {})
        if merge and self.id in col_data:
            col_data[self.id].update(deepcopy(data))
        else:
            col_data[self.id] = deepcopy(data)

    def update(self, data: dict[str, Any]) -> None:
        self._store.setdefault(self._col, {})[self.id].update(deepcopy(data))

    def delete(self) -> None:
        self._store.setdefault(self._col, {}).pop(self.id, None)


class _FakeQuery:
    def __init__(self, store: dict[str, dict[str, dict[str, Any]]], col: str, field: str, op: str, value: Any):
        self._store = store
        self._col = col
        self._field = field
        self._op = op
        self._value = value

    def stream(self):
        for doc_id, data in list(self._store.setdefault(self._col, {}).items()):
            v = data.get(self._field)
            match = (
                (self._op == "==" and v == self._value)
                or (self._op == "<=" and v is not None and v <= self._value)
            )
            if match:
                yield _FakeSnap(doc_id, data, _FakeDocRef(self._store, self._col, doc_id))


class _FakeCollection:
    def __init__(self, store: dict[str, dict[str, dict[str, Any]]], col: str):
        self._store = store
        self._col = col

    def document(self, doc_id: str) -> _FakeDocRef:
        return _FakeDocRef(self._store, self._col, doc_id)

    def where(self, field: str, op: str, value: Any) -> _FakeQuery:
        return _FakeQuery(self._store, self._col, field, op, value)

    def stream(self):
        for doc_id, data in list(self._store.setdefault(self._col, {}).items()):
            yield _FakeSnap(doc_id, data, _FakeDocRef(self._store, self._col, doc_id))


class _FakeBatch:
    def __init__(self) -> None:
        self._ops: list[Any] = []

    def set(self, ref: _FakeDocRef, data: dict[str, Any], merge: bool = False) -> None:
        self._ops.append(lambda: ref.set(data, merge=merge))

    def update(self, ref: _FakeDocRef, data: dict[str, Any]) -> None:
        self._ops.append(lambda: ref.update(data))

    def delete(self, ref: _FakeDocRef) -> None:
        self._ops.append(lambda: ref.delete())

    def commit(self) -> None:
        for op in self._ops:
            op()
        self._ops.clear()


class _FakeTransaction:
    _max_attempts = 1
    _read_only = False
    _id = None

    def _begin(self, retry_id=None):
        self._id = b"tx"

    def _commit(self):
        self._id = None

    def _rollback(self):
        self._id = None

    def _clean_up(self):
        self._id = None

    def set(self, ref: _FakeDocRef, data: dict[str, Any], merge: bool = False) -> None:
        ref.set(data, merge=merge)

    def update(self, ref: _FakeDocRef, data: dict[str, Any]) -> None:
        ref.update(data)


class FakeFirestore:
    def __init__(self) -> None:
        self.store: dict[str, dict[str, dict[str, Any]]] = {}

    def collection(self, name: str) -> _FakeCollection:
        return _FakeCollection(self.store, name)

    def batch(self) -> _FakeBatch:
        return _FakeBatch()

    def transaction(self) -> _FakeTransaction:
        return _FakeTransaction()


@pytest.fixture
def client(monkeypatch: pytest.MonkeyPatch) -> TestClient:
    monkeypatch.setenv("ADMIN_TOKEN", "admin-secret")
    monkeypatch.setenv("SYNC_TOKEN", "sync-secret")
    monkeypatch.setenv("KAKAO_REST_API_KEY", "kakao-key")
    monkeypatch.setenv("KAKAO_CLIENT_SECRET", "kakao-secret")
    monkeypatch.setenv("PUBLIC_BASE_URL", "https://ku94run-kakao-auth.run.app")
    server.set_db(FakeFirestore())
    return TestClient(server.app)


def test_health(client: TestClient) -> None:
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"


def test_unauthorized_rejected(client: TestClient) -> None:
    assert client.post("/admin/invites", json={"member": "runner1"}).status_code == 401
    assert client.get("/internal/tokens").status_code == 401
    assert client.post("/internal/deliveries", json={"date": "2026-11-27", "member": "runner1"}).status_code == 401


def test_import_and_read_tokens(client: TestClient) -> None:
    res = client.post(
        "/admin/import",
        headers={"Authorization": "Bearer admin-secret"},
        json={"kim": "rt_kim", "lee": "rt_lee"},
    )
    assert res.status_code == 200
    assert res.json() == {"imported": 2}

    tokens = client.get("/internal/tokens", headers={"Authorization": "Bearer sync-secret"})
    assert tokens.status_code == 200
    assert tokens.json() == {"kim": "rt_kim", "lee": "rt_lee"}

    upd = client.put(
        "/internal/tokens",
        headers={"Authorization": "Bearer sync-secret"},
        json={"member": "kim", "refresh_token": "rt_kim_v2"},
    )
    assert upd.status_code == 200
    assert client.get("/internal/tokens", headers={"Authorization": "Bearer sync-secret"}).json()["kim"] == "rt_kim_v2"


def test_invite_and_reservation_flow(client: TestClient) -> None:
    inv = client.post(
        "/admin/invites",
        headers={"Authorization": "Bearer admin-secret"},
        json={"member": "hong"},
    )
    assert inv.status_code == 201
    invite_url = inv.json()["invite_url"]
    token = invite_url.rsplit("/", 1)[-1]

    # First join redirects to Kakao OAuth
    join1 = client.get(f"/join/{token}", follow_redirects=False)
    assert join1.status_code == 302
    assert "kauth.kakao.com/oauth/authorize" in join1.headers["location"]

    # Immediate duplicate join is blocked for 10 minutes
    join2 = client.get(f"/join/{token}", follow_redirects=False)
    assert join2.status_code == 410


def test_delivery_deduplication_state_machine(client: TestClient) -> None:
    headers = {"Authorization": "Bearer sync-secret"}
    payload = {"date": "2026-11-27", "member": "kim"}

    # 1. First claim succeeds
    r1 = client.post("/internal/deliveries", headers=headers, json=payload)
    assert r1.json() == {"claimed": True, "status": "sending"}

    # 2. Second claim while sending is rejected
    r2 = client.post("/internal/deliveries", headers=headers, json=payload)
    assert r2.json() == {"claimed": False, "status": "sending"}

    # 3. Mark failed -> allows retry
    r3 = client.put("/internal/deliveries", headers=headers, json={**payload, "status": "failed", "error": "timeout"})
    assert r3.json() == {"updated": True}

    r4 = client.post("/internal/deliveries", headers=headers, json=payload)
    assert r4.json() == {"claimed": True, "status": "sending"}

    # 4. Mark sent -> further claims permanently blocked
    r5 = client.put("/internal/deliveries", headers=headers, json={**payload, "status": "sent"})
    assert r5.json() == {"updated": True}

    r6 = client.post("/internal/deliveries", headers=headers, json=payload)
    assert r6.json() == {"claimed": False, "status": "sent"}

    # 5. List deliveries for date
    listed = client.get("/internal/deliveries?date=2026-11-27", headers=headers)
    assert listed.status_code == 200
    assert len(listed.json()) == 1
    assert listed.json()[0]["status"] == "sent"
