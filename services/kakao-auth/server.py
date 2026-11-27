"""KU94 RUN Kakao OAuth & Delivery State Service (Cloud Run + Cloud Firestore).

Replaces the legacy Cloudflare Worker + D1 (`run-teller-kakao-auth`) with a
Google Platform native FastAPI + Firestore backend while preserving 1:1 API
compatibility for `/admin/*`, `/internal/*`, `/join/{token}`, and `/oauth/callback`.
"""

from __future__ import annotations

import hashlib
import html
import os
import re
import secrets
import time
from typing import Any, Optional
from urllib.parse import urlencode

import httpx
from fastapi import FastAPI, Header, HTTPException, Query, Request
from fastapi.responses import HTMLResponse, JSONResponse, RedirectResponse
from google.cloud import firestore

TOKEN_URL = "https://kauth.kakao.com/oauth/token"
AUTHORIZE_URL = "https://kauth.kakao.com/oauth/authorize"
DATE_PATTERN = re.compile(r"^\d{4}-\d{2}-\d{2}$")

COL_MEMBERS = "kakao_members"
COL_INVITATIONS = "kakao_invitations"
COL_OAUTH_STATES = "kakao_oauth_states"
COL_DELIVERIES = "kakao_deliveries"

app = FastAPI(title="KU94 RUN Kakao Auth Service", version="1.0.0")

_db_client: Any = None


def get_db() -> Any:
    """Return a lazily initialized Firestore client (injectable in tests)."""
    global _db_client
    if _db_client is None:
        project_id = os.getenv("GOOGLE_CLOUD_PROJECT") or os.getenv("GCP_PROJECT")
        _db_client = firestore.Client(project=project_id) if project_id else firestore.Client()
    return _db_client


def set_db(client: Any) -> None:
    """Override the Firestore client (used in unit tests)."""
    global _db_client
    _db_client = client


def _now() -> int:
    return int(time.time())


def _sha256(value: str) -> str:
    return hashlib.sha256(value.encode("utf-8")).hexdigest()


def _public_base_url(request: Request) -> str:
    configured = os.getenv("PUBLIC_BASE_URL", "").strip()
    if configured:
        return configured.rstrip("/")
    return str(request.base_url).rstrip("/")


def _require_bearer(authorization: str | None, expected_env_var: str) -> None:
    expected = os.getenv(expected_env_var, "").strip()
    if not expected or authorization != f"Bearer {expected}":
        raise HTTPException(status_code=401, detail="unauthorized")


def _html_page(title: str, message: str, status_code: int = 200) -> HTMLResponse:
    safe_title = html.escape(title)
    safe_msg = html.escape(message)
    body = (
        "<!doctype html><html lang='ko'><meta charset='utf-8'>"
        "<meta name='viewport' content='width=device-width,initial-scale=1'>"
        f"<title>{safe_title}</title>"
        "<body style='font-family:-apple-system,sans-serif;max-width:480px;margin:48px auto;padding:0 20px;color:#2b1b20;'>"
        f"<main><h1 style='color:#7a1735;font-size:20px;'>{safe_title}</h1>"
        f"<p style='line-height:1.6;'>{safe_msg}</p></main></body></html>"
    )
    return HTMLResponse(content=body, status_code=status_code, headers={"Cache-Control": "no-store"})


def _no_store_json(data: Any, status_code: int = 200) -> JSONResponse:
    return JSONResponse(content=data, status_code=status_code, headers={"Cache-Control": "no-store"})


def _cleanup_expired(db: Any, now: int) -> None:
    for col_name in (COL_OAUTH_STATES, COL_INVITATIONS):
        expired = db.collection(col_name).where("expires_at", "<=", now).stream()
        batch = db.batch()
        count = 0
        for snap in expired:
            batch.delete(snap.reference)
            count += 1
            if count == 400:
                batch.commit()
                batch = db.batch()
                count = 0
        if count:
            batch.commit()


@app.get("/health")
def health() -> JSONResponse:
    return _no_store_json({"status": "ok", "service": "ku94run-kakao-auth"})


@app.post("/admin/invites")
async def make_invite(
    request: Request,
    authorization: Optional[str] = Header(default=None),
) -> JSONResponse:
    _require_bearer(authorization, "ADMIN_TOKEN")
    try:
        body = await request.json()
    except Exception:
        return _no_store_json({"error": "invalid_json"}, status_code=400)

    member = body.get("member", "").strip() if isinstance(body, dict) and isinstance(body.get("member"), str) else ""
    if not member or len(member) > 64 or "\r" in member or "\n" in member:
        return _no_store_json({"error": "invalid_member"}, status_code=400)

    db = get_db()
    now = _now()
    _cleanup_expired(db, now)

    token = secrets.token_hex(32)
    token_hash = _sha256(token)
    expires_at = now + 7 * 24 * 60 * 60

    db.collection(COL_INVITATIONS).document(token_hash).set(
        {
            "token_hash": token_hash,
            "member": member,
            "reserved_at": None,
            "used_at": None,
            "expires_at": expires_at,
            "created_at": now,
        }
    )

    invite_url = f"{_public_base_url(request)}/join/{token}"
    return _no_store_json({"member": member, "invite_url": invite_url, "expires_at": expires_at}, status_code=201)


@app.post("/admin/import")
async def import_tokens(
    request: Request,
    authorization: Optional[str] = Header(default=None),
) -> JSONResponse:
    _require_bearer(authorization, "ADMIN_TOKEN")
    try:
        body = await request.json()
    except Exception:
        return _no_store_json({"error": "invalid_json"}, status_code=400)

    if not isinstance(body, dict):
        return _no_store_json({"error": "expected_member_token_map"}, status_code=400)

    for member, token in body.items():
        if not member or not isinstance(token, str) or not token:
            return _no_store_json({"error": "invalid_member_token_map"}, status_code=400)

    db = get_db()
    now = _now()
    batch = db.batch()
    count = 0
    for member, token in body.items():
        ref = db.collection(COL_MEMBERS).document(member)
        batch.set(ref, {"member": member, "refresh_token": token, "updated_at": now}, merge=True)
        count += 1
        if count % 400 == 0:
            batch.commit()
            batch = db.batch()
    if count % 400 != 0:
        batch.commit()

    return _no_store_json({"imported": count})


@app.get("/join/{token}")
def start_oauth(token: str, request: Request) -> Any:
    db = get_db()
    invite_hash = _sha256(token)
    now = _now()
    reservation_cutoff = now - 10 * 60
    invite_ref = db.collection(COL_INVITATIONS).document(invite_hash)

    @firestore.transactional
    def reserve_invite(transaction: Any) -> dict[str, Any] | None:
        snap = invite_ref.get(transaction=transaction)
        if not snap.exists:
            return None
        data = snap.to_dict() or {}
        if data.get("used_at") is not None:
            return None
        if int(data.get("expires_at", 0)) <= now:
            return None
        reserved_at = data.get("reserved_at")
        if reserved_at is not None and int(reserved_at) > reservation_cutoff:
            return None
        transaction.update(invite_ref, {"reserved_at": now})
        return data

    reserved = reserve_invite(db.transaction())
    if not reserved:
        return _html_page(
            "초대 링크를 사용할 수 없습니다",
            "링크가 만료됐거나 이미 사용 중입니다. 초대한 사람에게 새 링크를 요청하세요.",
            status_code=410,
        )

    state = secrets.token_hex(32)
    db.collection(COL_OAUTH_STATES).document(state).set(
        {
            "state": state,
            "invite_hash": invite_hash,
            "expires_at": now + 10 * 60,
        }
    )

    params = urlencode(
        {
            "client_id": os.getenv("KAKAO_REST_API_KEY", ""),
            "redirect_uri": f"{_public_base_url(request)}/oauth/callback",
            "response_type": "code",
            "scope": "talk_message",
            "state": state,
        }
    )
    return RedirectResponse(url=f"{AUTHORIZE_URL}?{params}", status_code=302)


@app.get("/oauth/callback")
async def finish_oauth(
    request: Request,
    state: str = Query(default=""),
    code: Optional[str] = Query(default=None),
) -> HTMLResponse:
    if not state:
        return _html_page(
            "인증을 완료할 수 없습니다",
            "인증 상태 정보가 없습니다. 초대 링크를 다시 열어 주세요.",
            status_code=400,
        )

    db = get_db()
    now = _now()
    state_ref = db.collection(COL_OAUTH_STATES).document(state)
    state_snap = state_ref.get()
    if state_snap.exists:
        state_ref.delete()

    state_data = state_snap.to_dict() if state_snap.exists else None
    if not state_data or int(state_data.get("expires_at", 0)) <= now:
        return _html_page("인증 링크가 만료되었습니다", "초대 링크를 다시 열어 주세요.", status_code=400)
    if not code:
        return _html_page(
            "카카오 동의가 완료되지 않았습니다",
            "메시지 권한 동의를 완료하려면 초대 링크를 다시 열어 주세요.",
            status_code=400,
        )

    invite_hash = state_data["invite_hash"]
    invite_ref = db.collection(COL_INVITATIONS).document(invite_hash)
    invite_snap = invite_ref.get()
    invite = invite_snap.to_dict() if invite_snap.exists else None
    if (
        not invite
        or invite.get("reserved_at") is None
        or invite.get("used_at") is not None
        or int(invite.get("expires_at", 0)) <= now
    ):
        return _html_page("초대 링크를 사용할 수 없습니다", "링크가 만료됐거나 이미 사용되었습니다.", status_code=410)

    async with httpx.AsyncClient(timeout=15.0) as client:
        token_resp = await client.post(
            TOKEN_URL,
            headers={"Content-Type": "application/x-www-form-urlencoded;charset=utf-8"},
            data={
                "grant_type": "authorization_code",
                "client_id": os.getenv("KAKAO_REST_API_KEY", ""),
                "redirect_uri": f"{_public_base_url(request)}/oauth/callback",
                "code": code,
                "client_secret": os.getenv("KAKAO_CLIENT_SECRET", ""),
            },
        )

    if token_resp.status_code != 200:
        return _html_page(
            "카카오 인증을 마무리하지 못했습니다",
            "초대한 사람에게 새 링크를 요청해 주세요.",
            status_code=502,
        )

    tokens = token_resp.json()
    refresh_token = tokens.get("refresh_token")
    if not refresh_token:
        return _html_page(
            "갱신 토큰을 받지 못했습니다",
            "카카오 로그인 설정을 확인한 뒤 새 초대 링크를 요청해 주세요.",
            status_code=502,
        )

    member = invite["member"]
    batch = db.batch()
    batch.set(
        db.collection(COL_MEMBERS).document(member),
        {"member": member, "refresh_token": refresh_token, "updated_at": now},
        merge=True,
    )
    batch.update(invite_ref, {"used_at": now})
    batch.commit()

    return _html_page(
        "카카오 동의가 완료되었습니다",
        "이제 이 계정으로 KU94 RUN 러닝 코치 요약을 받을 수 있습니다. 이 창을 닫으셔도 됩니다.",
        status_code=200,
    )


@app.get("/internal/tokens")
def get_internal_tokens(authorization: Optional[str] = Header(default=None)) -> JSONResponse:
    _require_bearer(authorization, "SYNC_TOKEN")
    db = get_db()
    rows = []
    for snap in db.collection(COL_MEMBERS).stream():
        data = snap.to_dict() or {}
        member = data.get("member") or snap.id
        token = data.get("refresh_token")
        if member and token:
            rows.append((member, token))
    rows.sort(key=lambda pair: pair[0])
    return _no_store_json(dict(rows))


@app.put("/internal/tokens")
async def put_internal_token(
    request: Request,
    authorization: Optional[str] = Header(default=None),
) -> JSONResponse:
    _require_bearer(authorization, "SYNC_TOKEN")
    try:
        body = await request.json()
    except Exception:
        return _no_store_json({"error": "invalid_json"}, status_code=400)

    member = body.get("member") if isinstance(body, dict) and isinstance(body.get("member"), str) else ""
    refresh_token = (
        body.get("refresh_token") if isinstance(body, dict) and isinstance(body.get("refresh_token"), str) else ""
    )
    if not member or not refresh_token:
        return _no_store_json({"error": "member_and_refresh_token_required"}, status_code=400)

    db = get_db()
    db.collection(COL_MEMBERS).document(member).set(
        {"member": member, "refresh_token": refresh_token, "updated_at": _now()},
        merge=True,
    )
    return _no_store_json({"saved": True})


@app.get("/internal/deliveries")
def list_deliveries(
    date: str = Query(default=""),
    authorization: Optional[str] = Header(default=None),
) -> JSONResponse:
    _require_bearer(authorization, "SYNC_TOKEN")
    if not DATE_PATTERN.match(date):
        return _no_store_json({"error": "valid_date_required"}, status_code=400)

    db = get_db()
    results = []
    for snap in db.collection(COL_DELIVERIES).where("delivery_date", "==", date).stream():
        data = snap.to_dict() or {}
        results.append(
            {
                "delivery_date": data.get("delivery_date"),
                "member": data.get("member"),
                "status": data.get("status"),
                "attempted_at": data.get("attempted_at"),
                "updated_at": data.get("updated_at"),
                "error": data.get("error"),
            }
        )
    results.sort(key=lambda item: str(item.get("member") or ""))
    return _no_store_json(results)


@app.post("/internal/deliveries")
async def claim_delivery(
    request: Request,
    authorization: Optional[str] = Header(default=None),
) -> JSONResponse:
    _require_bearer(authorization, "SYNC_TOKEN")
    try:
        body = await request.json()
    except Exception:
        return _no_store_json({"error": "invalid_json"}, status_code=400)

    delivery_date = body.get("date") if isinstance(body, dict) and isinstance(body.get("date"), str) else ""
    member = body.get("member") if isinstance(body, dict) and isinstance(body.get("member"), str) else ""
    if not DATE_PATTERN.match(delivery_date) or not member:
        return _no_store_json({"error": "date_and_member_required"}, status_code=400)

    db = get_db()
    now = _now()
    doc_id = f"{delivery_date}_{member}"
    ref = db.collection(COL_DELIVERIES).document(doc_id)

    @firestore.transactional
    def try_claim(transaction: Any) -> tuple[bool, str]:
        snap = ref.get(transaction=transaction)
        if snap.exists:
            existing_status = (snap.to_dict() or {}).get("status", "unknown")
            if existing_status != "failed":
                return False, existing_status
        transaction.set(
            ref,
            {
                "delivery_date": delivery_date,
                "member": member,
                "status": "sending",
                "attempted_at": now,
                "updated_at": now,
                "error": None,
            },
        )
        return True, "sending"

    claimed, status = try_claim(db.transaction())
    return _no_store_json({"claimed": claimed, "status": status})


@app.put("/internal/deliveries")
async def finalize_delivery(
    request: Request,
    authorization: Optional[str] = Header(default=None),
) -> JSONResponse:
    _require_bearer(authorization, "SYNC_TOKEN")
    try:
        body = await request.json()
    except Exception:
        return _no_store_json({"error": "invalid_json"}, status_code=400)

    delivery_date = body.get("date") if isinstance(body, dict) and isinstance(body.get("date"), str) else ""
    member = body.get("member") if isinstance(body, dict) and isinstance(body.get("member"), str) else ""
    status = body.get("status") if isinstance(body, dict) and isinstance(body.get("status"), str) else ""
    error = body.get("error")[:300] if isinstance(body, dict) and isinstance(body.get("error"), str) else None

    if not DATE_PATTERN.match(delivery_date) or not member:
        return _no_store_json({"error": "date_and_member_required"}, status_code=400)
    if status not in {"sent", "failed", "uncertain"}:
        return _no_store_json({"error": "invalid_status"}, status_code=400)

    db = get_db()
    now = _now()
    doc_id = f"{delivery_date}_{member}"
    ref = db.collection(COL_DELIVERIES).document(doc_id)

    @firestore.transactional
    def try_update(transaction: Any) -> bool:
        snap = ref.get(transaction=transaction)
        if not snap.exists:
            return False
        if (snap.to_dict() or {}).get("status") != "sending":
            return False
        transaction.update(ref, {"status": status, "updated_at": now, "error": error})
        return True

    updated = try_update(db.transaction())
    return _no_store_json({"updated": updated})
