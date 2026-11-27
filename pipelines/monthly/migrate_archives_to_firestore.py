"""One-time migration script to seed historical monthly archives and latest standings into Firestore."""

from __future__ import annotations

import calendar
import json
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

from analytics import build_current_document
from firestore_publisher import (
    COL_MONTHLY_ARCHIVES,
    COL_MONTHLY_CURRENT,
    get_firestore_client,
    normalize_archive_doc,
    publish_yearly_aggregation,
)
from models import ChallengeAnalysisResult, ParticipantProgress

KST = ZoneInfo("Asia/Seoul")
REPO_ROOT = Path(__file__).resolve().parents[2]
ARCHIVES_ROOT = REPO_ROOT / "data" / "monthly" / "archives"
STANDINGS_PATH = REPO_ROOT / "data" / "monthly" / "standings.json"


def seed_current_from_standings(db) -> None:
    if not STANDINGS_PATH.exists():
        return
    raw = json.loads(STANDINGS_PATH.read_text(encoding="utf-8"))
    challenges = raw.get("challenges", {})
    if not challenges:
        return

    # Pick the challenge with the most recent snapshot date
    latest_entry = None
    latest_date = ""
    for entry in challenges.values():
        snaps = entry.get("snapshots") or []
        if snaps and snaps[-1].get("date", "") >= latest_date:
            latest_date = snaps[-1]["date"]
            latest_entry = entry

    if not latest_entry:
        return

    snaps = latest_entry.get("snapshots", [])
    last_snap = snaps[-1]
    prev_snap = snaps[-2] if len(snaps) >= 2 else None
    snap_year, snap_month, snap_day = (int(x) for x in last_snap["date"].split("-"))
    last_day_of_month = calendar.monthrange(snap_year, snap_month)[1]
    remaining_days = max(0, last_day_of_month - snap_day)
    target_km = float(latest_entry.get("target_distance_km", 200.0))

    participants = [
        ParticipantProgress(
            display_name=str(p.get("name", "")).strip(),
            rank=int(p.get("rank", idx)),
            distance_km=float(p.get("distance_km", 0.0)),
            is_self=bool(p.get("is_self", False)),
        )
        for idx, p in enumerate(last_snap.get("participants", []), 1)
        if str(p.get("name", "")).strip()
    ]

    result = ChallengeAnalysisResult(
        challenge_name=str(latest_entry.get("challenge_name", f"KU94RUN {snap_month}월 챌린지")),
        remaining_days=remaining_days,
        target_distance_km=target_km,
        remaining_distance_km=0.0,
        daily_req_for_goal=0.0,
        total_participants=len(participants),
        my_rank=1,
        my_distance_km=0.0,
        leader_distance_km=participants[0].distance_km if participants else 0.0,
        target_rank_distance_km=0.0,
        gap_to_leader_km=0.0,
        gap_to_target_km=0.0,
        daily_req_for_leader=0.0,
        daily_req_for_target=0.0,
        participants=participants,
    )

    recent_snapshots = [
        {
            "date": s["date"],
            "participants": [
                {
                    "name": str(p.get("name", "")),
                    "rank": int(p.get("rank", 0)),
                    "distance_km": round(float(p.get("distance_km", 0.0)), 2),
                }
                for p in s.get("participants", [])[:30]
            ],
        }
        for s in snaps[-14:]
    ]

    current_doc = build_current_document(
        result,
        previous_snapshot=prev_snap,
        recent_snapshots=recent_snapshots,
        year=snap_year,
        month=snap_month,
        updated_at=datetime.now(KST).isoformat(),
    )
    db.collection(COL_MONTHLY_CURRENT).document("latest").set(current_doc)
    print(
        f"Seeded monthly_current/latest: {current_doc['challenge_name']} "
        f"({current_doc['summary']['participant_count']} active runners, "
        f"{current_doc['summary']['total_distance_km']} km, D-{remaining_days}, "
        f"{len(current_doc['recent_snapshots'])} snapshots)"
    )


def main() -> None:
    db = get_firestore_client()
    years: set[int] = set()
    migrated = 0

    for year_dir in sorted(ARCHIVES_ROOT.iterdir()):
        if not year_dir.is_dir() or not year_dir.name.isdigit():
            continue
        for json_file in sorted(year_dir.glob("*.json")):
            raw = json.loads(json_file.read_text(encoding="utf-8"))
            doc = normalize_archive_doc(raw)
            db.collection(COL_MONTHLY_ARCHIVES).document(doc["year_month"]).set(doc)
            years.add(doc["year"])
            migrated += 1
            print(f"Seeded monthly_archives/{doc['year_month']} ({len(doc['participants'])} runners)")

    for year in sorted(years):
        yearly = publish_yearly_aggregation(db, year)
        print(
            f"Aggregated monthly_yearly/{year}: {len(yearly['standings'])} ranked runners, "
            f"{yearly['milestones']['total_distance_km']} km total"
        )

    seed_current_from_standings(db)
    print(f"Migration complete: {migrated} monthly archive documents + latest current written.")


if __name__ == "__main__":
    main()
