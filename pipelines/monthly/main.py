"""End-to-end Garmin monthly challenge pipeline publishing directly to Firestore.

Git main branch auto-commits and static HTML generation have been removed;
the Next.js web app reads `monthly_current`, `monthly_archives`, and `monthly_yearly`
directly from Cloud Firestore.
"""

from __future__ import annotations

import logging
import os
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

from analytics import build_coaching_report
from challenge_analyzer import ChallengeAnalyzer
from challenge_registry import load_active_challenge, upsert_active_challenge
from config import Config
from courier import ConsoleCourier, Courier, SlackCourier
from firestore_publisher import (
    DEFAULT_REPORT_URL,
    get_firestore_client,
    publish_monthly_update,
    publish_yearly_aggregation,
)
from garmin_client import GarminSessionManager
from kakao_messenger import KakaoMemoSender

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
logger = logging.getLogger(__name__)
KST = ZoneInfo("Asia/Seoul")

REPO_ROOT = Path(__file__).resolve().parents[2]
REGISTRY_DIR = REPO_ROOT / "data" / "monthly" / "challenges"


def main() -> None:
    config = Config.from_env()
    client = GarminSessionManager(config.garmin_email, config.garmin_password, str(config.token_store_path))
    today = datetime.now(KST).date()

    challenge_uuid: str | None = None
    target_distance_km: float | None = None
    active_challenge = None

    # Step 1: Auto-discover active crew challenge from Garmin Connect
    try:
        discovered = client.discover_crew_challenge(today=today)
        if discovered:
            challenge_uuid, raw_item = discovered
            title = str(
                raw_item.get("challengeName")
                or raw_item.get("adHocChallengeName")
                or raw_item.get("name")
                or f"KU94RUN {today.month}월 챌린지"
            )
            logger.info("Auto-discovered active Garmin challenge: %s (UUID: %s)", title, challenge_uuid)
            active_challenge = upsert_active_challenge(
                registry_dir=REGISTRY_DIR,
                year=today.year,
                month=today.month,
                title=title,
                uuid=challenge_uuid,
                target_distance_km=config.challenge_target_distance_km or 200.0,
            )
            target_distance_km = active_challenge.target_distance_km
    except Exception as exc:
        logger.warning("Auto-discovery from Garmin Connect encountered an issue: %s", exc)

    # Step 2: Fallback to local YAML registry
    if not challenge_uuid:
        try:
            active_challenge = load_active_challenge(today, registry_dir=REGISTRY_DIR)
            if active_challenge:
                challenge_uuid = active_challenge.garmin_uuid or os.getenv(active_challenge.garmin_uuid_secret)
                target_distance_km = active_challenge.target_distance_km
                if challenge_uuid:
                    logger.info("Selected challenge from registry: %s", active_challenge.challenge_id)
        except Exception as exc:
            logger.info("Registry lookup fallback note: %s", exc)

    # Step 3: Fallback to global env var
    if not challenge_uuid:
        challenge_uuid = config.garmin_challenge_uuid

    if target_distance_km is None:
        target_distance_km = (
            active_challenge.target_distance_km
            if active_challenge and active_challenge.target_distance_km is not None
            else config.challenge_target_distance_km
        )

    db = get_firestore_client()

    if not challenge_uuid:
        logger.warning(
            "No active Garmin challenge UUID found for %d-%02d. Refreshing yearly aggregation only.",
            today.year,
            today.month,
        )
        publish_yearly_aggregation(db, today.year)
        return

    raw = client.get_challenge_detail(challenge_uuid)
    result = ChallengeAnalyzer().analyze(raw, target_distance_km=target_distance_km)
    report = build_coaching_report(result)
    report_url = os.getenv("REPORT_BASE_URL", DEFAULT_REPORT_URL)

    publish_monthly_update(db, result, report, report_url=report_url)
    logger.info("Published monthly update to Firestore for %s", result.challenge_name)

    courier: Courier = SlackCourier(config.slack_webhook_url) if config.slack_webhook_url else ConsoleCourier()
    courier.send(result, report, report_url)

    if os.getenv("KAKAO_SEND_ENABLED", "false").strip().lower() in {"1", "true", "yes"}:
        KakaoMemoSender().send(result, report)


if __name__ == "__main__":
    main()
