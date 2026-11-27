"""Send today's Kakao coaching message from Firestore `monthly_delivery/{today}`."""

from __future__ import annotations

import json
import sys
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

from firestore_publisher import get_firestore_client, load_today_delivery_payload
from kakao_messenger import KakaoMemoSender

KST = ZoneInfo("Asia/Seoul")


def main() -> None:
    today = datetime.now(KST).date().isoformat()

    if len(sys.argv) == 2:
        payload = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
    else:
        db = get_firestore_client()
        payload = load_today_delivery_payload(db, today)
        if not payload:
            raise SystemExit(f"Firestore monthly_delivery/{today} payload is missing; Kakao message was not sent")

    text = payload.get("text")
    report_url = payload.get("report_url")
    payload_date = payload.get("date")

    if not isinstance(text, str) or not text or not isinstance(report_url, str) or not report_url:
        raise SystemExit("Kakao payload must contain non-empty text and report_url fields")
    if payload_date != today:
        raise SystemExit("Today's report payload is stale; Kakao message was not sent")

    KakaoMemoSender().send_text(text, report_url, delivery_date=payload_date)


if __name__ == "__main__":
    main()
