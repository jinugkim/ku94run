"""Unit tests for monthly analytics and Firestore publishing."""

from __future__ import annotations

from copy import deepcopy
from datetime import datetime
from typing import Any
from zoneinfo import ZoneInfo

from pathlib import Path

from analytics import build_coaching_report, compute_yearly_champion, infer_tier
from firestore_publisher import (
    COL_MONTHLY_ARCHIVES,
    COL_MONTHLY_CURRENT,
    COL_MONTHLY_YEARLY,
    publish_monthly_update,
)
from garmin_token_store import restore_tokens_from_firestore, save_tokens_to_firestore
from models import ChallengeAnalysisResult, ParticipantProgress

KST = ZoneInfo("Asia/Seoul")


class _MemSnap:
    def __init__(self, doc_id: str, data: dict[str, Any] | None):
        self.id = doc_id
        self._data = deepcopy(data) if data is not None else None

    @property
    def exists(self) -> bool:
        return self._data is not None

    def to_dict(self) -> dict[str, Any] | None:
        return deepcopy(self._data) if self._data is not None else None


class _MemDocRef:
    def __init__(self, store: dict[str, dict[str, dict[str, Any]]], col: str, doc_id: str):
        self._store = store
        self._col = col
        self.id = doc_id

    def get(self) -> _MemSnap:
        return _MemSnap(self.id, self._store.setdefault(self._col, {}).get(self.id))

    def set(self, data: dict[str, Any]) -> None:
        self._store.setdefault(self._col, {})[self.id] = deepcopy(data)


class _MemQuery:
    def __init__(self, store: dict[str, dict[str, dict[str, Any]]], col: str, field: str, value: Any):
        self._store = store
        self._col = col
        self._field = field
        self._value = value

    def stream(self):
        for doc_id, data in self._store.setdefault(self._col, {}).items():
            if data.get(self._field) == self._value:
                yield _MemSnap(doc_id, data)


class _MemCol:
    def __init__(self, store: dict[str, dict[str, dict[str, Any]]], col: str):
        self._store = store
        self._col = col

    def document(self, doc_id: str) -> _MemDocRef:
        return _MemDocRef(self._store, self._col, doc_id)

    def where(self, field: str, op: str, value: Any) -> _MemQuery:
        assert op == "=="
        return _MemQuery(self._store, self._col, field, value)


class _MemDB:
    def __init__(self) -> None:
        self.store: dict[str, dict[str, dict[str, Any]]] = {}

    def collection(self, col: str) -> _MemCol:
        return _MemCol(self.store, col)


def _sample_result() -> ChallengeAnalysisResult:
    return ChallengeAnalysisResult(
        challenge_name="KU94RUN 11월챌린지: 거북이(100km), 토끼(200km)",
        remaining_days=3,
        target_distance_km=200.0,
        remaining_distance_km=18.0,
        daily_req_for_goal=6.0,
        total_participants=3,
        my_rank=2,
        my_distance_km=182.0,
        leader_distance_km=310.0,
        target_rank_distance_km=184.5,
        gap_to_leader_km=128.0,
        gap_to_target_km=2.5,
        daily_req_for_leader=42.7,
        daily_req_for_target=0.8,
        participants=[
            ParticipantProgress(display_name="러너A", rank=1, distance_km=310.0, is_self=False),
            ParticipantProgress(display_name="러너B", rank=2, distance_km=205.0, is_self=False),
            ParticipantProgress(display_name="러너C", rank=3, distance_km=182.0, is_self=True),
        ],
    )


def test_coaching_summary() -> None:
    res = _sample_result()
    report = build_coaching_report(res)
    assert "2.5km" in report


def test_tier_classification() -> None:
    assert infer_tier(305.0, 200.0) == "super_rabbit"
    assert infer_tier(205.0, 200.0) == "rabbit"
    assert infer_tier(150.0, 200.0) == "none"


def test_yearly_champion_aggregation() -> None:
    archives = [
        {
            "year": 2026,
            "month": 1,
            "target_distance_km": 100.0,
            "participants": [
                {"name": "러너A", "rank": 1, "distance_km": 150.0},
                {"name": "러너B", "rank": 2, "distance_km": 120.0},
            ],
        },
        {
            "year": 2026,
            "month": 2,
            "target_distance_km": 120.0,
            "participants": [
                {"name": "러너A", "rank": 2, "distance_km": 130.0},
                {"name": "러너B", "rank": 1, "distance_km": 160.0},
            ],
        },
    ]
    yearly = compute_yearly_champion(archives, 2026, current_year=2026)
    assert yearly["forecast"] is True
    assert yearly["latest_month"] == 2
    assert len(yearly["podium"]) == 2
    assert yearly["milestones"]["total_distance_km"] == 560.0
    assert yearly["milestones"]["total_finishers"] == 4


def test_publish_monthly_update_and_rollover() -> None:
    db = _MemDB()
    res = _sample_result()

    publish_monthly_update(db, res, today=datetime(2026, 11, 27, 7, 50, tzinfo=KST))

    assert "latest" in db.store[COL_MONTHLY_CURRENT]
    assert "2026" in db.store[COL_MONTHLY_YEARLY]
    latest = db.store[COL_MONTHLY_CURRENT]["latest"]
    assert latest["summary"]["goal_achievers"] == 2
    assert latest["participants"][0]["tier"] == "super_rabbit"

    publish_monthly_update(db, res, today=datetime(2026, 12, 1, 7, 50, tzinfo=KST))
    assert "2026-11" in db.store[COL_MONTHLY_ARCHIVES]


def test_garmin_token_firestore_roundtrip(tmp_path: Path) -> None:
    db = _MemDB()
    src = tmp_path / "src"
    src.mkdir()
    (src / "oauth1_token.json").write_text('{"oauth_token": "abc"}', encoding="utf-8")
    (src / "oauth2_token.json").write_text('{"access_token": "xyz"}', encoding="utf-8")

    saved = save_tokens_to_firestore(db, src)
    assert saved == 2

    dst = tmp_path / "dst"
    restored = restore_tokens_from_firestore(db, dst)
    assert restored == 2
    assert (dst / "oauth1_token.json").read_text(encoding="utf-8") == '{"oauth_token": "abc"}'
    assert (dst / "oauth2_token.json").read_text(encoding="utf-8") == '{"access_token": "xyz"}'
