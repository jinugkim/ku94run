"""Firestore publisher for monthly Garmin challenge data."""

from __future__ import annotations

import os
from datetime import datetime
from typing import Any
from zoneinfo import ZoneInfo

from google.cloud import firestore

from analytics import build_current_document, compute_yearly_champion, infer_tier
from models import ChallengeAnalysisResult

KST = ZoneInfo("Asia/Seoul")

COL_MONTHLY_CURRENT = "monthly_current"
COL_MONTHLY_ARCHIVES = "monthly_archives"
COL_MONTHLY_YEARLY = "monthly_yearly"

DEFAULT_REPORT_URL = "https://ku94run-challenge.web.app/monthly/"


def get_firestore_client() -> Any:
    project_id = os.getenv("FIREBASE_PROJECT_ID") or os.getenv("GOOGLE_CLOUD_PROJECT") or "ku94run-challenge"
    return firestore.Client(project=project_id)


def normalize_archive_doc(raw: dict[str, Any]) -> dict[str, Any]:
    """Normalize a monthly archive JSON into the Firestore `monthly_archives` schema."""
    year = int(raw["year"])
    month = int(raw["month"])
    target_km = float(raw.get("target_distance_km", 200.0))
    tiers = raw.get("achievement_tiers") or {"rabbit": target_km}
    participants = []
    for p in raw.get("participants", []):
        dist = round(float(p.get("distance_km", 0.0)), 2)
        if dist <= 0:
            continue
        participants.append(
            {
                "name": str(p.get("name", "")).strip(),
                "rank": int(p.get("rank", 0)),
                "distance_km": dist,
                "tier": infer_tier(dist, target_km, tiers),
            }
        )
    return {
        "year": year,
        "month": month,
        "year_month": f"{year}-{month:02d}",
        "title": str(raw.get("title", f"KU94RUN {year}년 {month}월 챌린지")),
        "end_date": str(raw.get("end_date", "")),
        "target_distance_km": target_km,
        "achievement_tiers": tiers,
        "participants": participants,
    }


def publish_monthly_update(
    db: Any,
    result: ChallengeAnalysisResult,
    *,
    today: datetime | None = None,
) -> dict[str, Any]:
    """Upsert `monthly_current/latest`, auto-archive on month rollover, and refresh yearly stats."""
    now = today or datetime.now(KST)
    today_str = now.date().isoformat()

    current_ref = db.collection(COL_MONTHLY_CURRENT).document("latest")
    existing_snap = current_ref.get()
    existing_data = existing_snap.to_dict() if existing_snap.exists else {}

    same_month = (
        existing_data.get("year") == now.year
        and existing_data.get("month") == now.month
    )
    recent_snapshots = existing_data.get("recent_snapshots", []) if same_month else []

    if existing_data and not same_month and existing_data.get("year") and existing_data.get("month"):
        prev_ym = f"{int(existing_data['year'])}-{int(existing_data['month']):02d}"
        prev_archive_ref = db.collection(COL_MONTHLY_ARCHIVES).document(prev_ym)
        if not prev_archive_ref.get().exists:
            prev_archive_ref.set(
                normalize_archive_doc(
                    {
                        "year": existing_data["year"],
                        "month": existing_data["month"],
                        "title": existing_data.get("challenge_name", prev_ym),
                        "end_date": f"최종 기록 · {existing_data.get('updated_at', '')[:10]}",
                        "target_distance_km": existing_data.get("target_distance_km", 200.0),
                        "participants": existing_data.get("participants", []),
                    }
                )
            )

    prev_snap = (
        recent_snapshots[-2]
        if len(recent_snapshots) >= 2 and recent_snapshots[-1].get("date") == today_str
        else (recent_snapshots[-1] if recent_snapshots else None)
    )

    current_doc = build_current_document(
        result,
        previous_snapshot=prev_snap,
        recent_snapshots=recent_snapshots,
        year=now.year,
        month=now.month,
        updated_at=now.isoformat(),
    )
    current_ref.set(current_doc)

    publish_yearly_aggregation(db, now.year)
    return {"current": current_doc}


def publish_yearly_aggregation(db: Any, year: int) -> dict[str, Any]:
    """Recompute and store `monthly_yearly/{year}` from `monthly_archives`."""
    archives = [
        snap.to_dict()
        for snap in db.collection(COL_MONTHLY_ARCHIVES).where("year", "==", year).stream()
        if snap.to_dict()
    ]
    yearly_doc = compute_yearly_champion(archives, year)
    db.collection(COL_MONTHLY_YEARLY).document(str(year)).set(yearly_doc)
    return yearly_doc
