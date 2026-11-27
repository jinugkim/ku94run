"""One-time migration script to seed historical monthly archives into Cloud Firestore."""

from __future__ import annotations

import json
from pathlib import Path

from firestore_publisher import (
    COL_MONTHLY_ARCHIVES,
    get_firestore_client,
    normalize_archive_doc,
    publish_yearly_aggregation,
)

REPO_ROOT = Path(__file__).resolve().parents[2]
ARCHIVES_ROOT = REPO_ROOT / "data" / "monthly" / "archives"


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

    print(f"Migration complete: {migrated} monthly archive documents written.")


if __name__ == "__main__":
    main()
