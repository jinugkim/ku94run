"""Persist Garmin Connect OAuth token files in Cloud Firestore for stateless Cloud Run Jobs."""

from __future__ import annotations

import logging
from datetime import datetime
from pathlib import Path
from typing import Any
from zoneinfo import ZoneInfo

logger = logging.getLogger(__name__)
KST = ZoneInfo("Asia/Seoul")

COL_SYSTEM_STATE = "system_state"
DOC_GARMIN_TOKENS = "garmin_tokens"


def restore_tokens_from_firestore(db: Any, token_dir: Path) -> int:
    """Restore cached Garmin token JSON files from Firestore into `token_dir`."""
    try:
        snap = db.collection(COL_SYSTEM_STATE).document(DOC_GARMIN_TOKENS).get()
        if not snap.exists:
            return 0
        data = snap.to_dict() or {}
        files = data.get("files")
        if not isinstance(files, dict) or not files:
            return 0
        token_dir.mkdir(parents=True, exist_ok=True)
        restored = 0
        for filename, content in files.items():
            if not isinstance(filename, str) or "/" in filename or "\\" in filename:
                continue
            if not filename.endswith(".json") or not isinstance(content, str):
                continue
            (token_dir / filename).write_text(content, encoding="utf-8")
            restored += 1
        if restored:
            logger.info("Restored %d Garmin token file(s) from Firestore", restored)
        return restored
    except Exception as exc:
        logger.warning("Failed to restore Garmin tokens from Firestore: %s", exc)
        return 0


def save_tokens_to_firestore(db: Any, token_dir: Path) -> int:
    """Persist Garmin token JSON files from `token_dir` into Firestore."""
    if not token_dir.exists():
        return 0
    files: dict[str, str] = {}
    for path in sorted(token_dir.glob("*.json")):
        if path.is_file():
            files[path.name] = path.read_text(encoding="utf-8")
    if not files:
        return 0
    try:
        db.collection(COL_SYSTEM_STATE).document(DOC_GARMIN_TOKENS).set(
            {
                "files": files,
                "updated_at": datetime.now(KST).isoformat(),
            }
        )
        logger.info("Saved %d Garmin token file(s) to Firestore", len(files))
        return len(files)
    except Exception as exc:
        logger.warning("Failed to save Garmin tokens to Firestore: %s", exc)
        return 0
