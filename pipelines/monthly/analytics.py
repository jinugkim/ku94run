"""Pure analytics, tiering, coaching summary, and yearly champion aggregation."""

from __future__ import annotations

import re
from datetime import datetime
from typing import Any
from zoneinfo import ZoneInfo

from models import ChallengeAnalysisResult

KST = ZoneInfo("Asia/Seoul")
RANK_POINTS = {1: 10, 2: 8, 3: 6, 4: 5, 5: 4}
SEOUL_BUSAN_ROUNDTRIP_KM = 800.0


def build_coaching_report(result: ChallengeAnalysisResult) -> str:
    """Build deterministic, rule-based coaching advice for Kakao delivery."""
    remaining = max(0.0, result.target_distance_km - result.my_distance_km)
    if remaining <= 0:
        return (
            f"축하합니다! 이번 달 목표({result.target_distance_km:.0f}km)를 완주하셨습니다! "
            "계속해서 멋진 러닝 이어가세요! 🎉"
        )

    if result.gap_to_target_km and 0 < result.gap_to_target_km <= 3.0:
        return (
            f"앞 순위와 단 {result.gap_to_target_km:.1f}km 차이! "
            f"오늘 권장 {result.daily_req_for_goal:.1f}km 페이스로 달려보세요! 🔥"
        )

    if result.remaining_days <= 3:
        return (
            f"챌린지 마감 D-{result.remaining_days}! "
            f"남은 {remaining:.1f}km를 위해 마지막 스퍼트를 시작해보세요! 🏃"
        )

    return (
        f"목표까지 {remaining:.1f}km 남았습니다. "
        f"오늘 권장 {result.daily_req_for_goal:.1f}km 페이스를 유지해보세요! 🏃"
    )


def coach_summary_text(result: ChallengeAnalysisResult, report: str) -> str:
    """Build a compact message fitting Kakao's 200-character text template."""
    clean_report = re.sub(r"(?m)^\s{0,3}#{1,6}\s*|[*_`>\[\]]", "", report)
    clean_report = re.sub(r"^(안녕하세요|반갑습니다|안녕)[^.!\n]*[.!\n]\s*", "", clean_report)
    clean_report = re.sub(r"^.*?Run-teller입니다[^.!\n]*[.!\n]\s*", "", clean_report)
    clean_report = re.sub(r"^.*?AI\s*코치[^.!\n]*[.!\n]\s*", "", clean_report)
    clean_report = " ".join(clean_report.split()).strip() or (
        f"오늘 {result.daily_req_for_goal:.1f}km 러닝으로 목표를 채워보세요!"
    )

    challenge_label = (
        result.challenge_name.split(":")[0].strip()
        if ":" in result.challenge_name
        else result.challenge_name[:18].strip()
    )
    header = (
        f"[{challenge_label}]\n"
        f"🏃 {result.my_distance_km:.1f}/{result.target_distance_km:.1f}km · 잔여 {result.remaining_days}일\n"
        f"🎯 일일권장: {result.daily_req_for_goal:.1f}km/일 ({result.my_rank}위)"
    )
    budget = 195 - len(header) - 5
    advice = clean_report[:budget].rstrip() if len(clean_report) > budget else clean_report
    return f"{header}\n💡 {advice}"[:200]


def infer_tier(distance_km: float, target_distance_km: float, achievement_tiers: dict[str, float] | None = None) -> str:
    """Classify a runner's monthly achievement tier."""
    tiers = achievement_tiers or {}
    super_rabbit = float(tiers.get("super_rabbit") or max(target_distance_km * 1.5, 300.0))
    rabbit = float(tiers.get("rabbit") or target_distance_km or 200.0)
    if distance_km >= super_rabbit:
        return "super_rabbit"
    if distance_km >= rabbit:
        return "rabbit"
    return "none"


def build_current_document(
    result: ChallengeAnalysisResult,
    *,
    previous_snapshot: dict[str, Any] | None = None,
    recent_snapshots: list[dict[str, Any]] | None = None,
    year: int | None = None,
    month: int | None = None,
    updated_at: str | None = None,
) -> dict[str, Any]:
    """Build the Firestore `monthly_current/latest` document payload."""
    now = datetime.now(KST)
    target_year = year or now.year
    target_month = month or now.month
    iso_now = updated_at or now.isoformat()

    prev_distances: dict[str, float] = {}
    if previous_snapshot:
        for p in previous_snapshot.get("participants", []):
            prev_distances[str(p.get("name", ""))] = float(p.get("distance_km", 0.0))

    participants_out: list[dict[str, Any]] = []
    total_km = 0.0
    achievers = 0
    for p in result.participants:
        dist = round(float(p.distance_km), 2)
        if dist <= 0 and p.rank > 100:
            continue
        total_km += dist
        if dist >= result.target_distance_km:
            achievers += 1
        prev_dist = prev_distances.get(p.display_name)
        delta_km = round(dist - prev_dist, 2) if prev_dist is not None else 0.0
        participants_out.append(
            {
                "name": p.display_name,
                "rank": int(p.rank),
                "distance_km": dist,
                "delta_km": max(0.0, delta_km),
                "tier": infer_tier(dist, result.target_distance_km),
            }
        )

    active_runners = [p for p in participants_out if p["distance_km"] > 0]
    avg_km = round(total_km / len(active_runners), 1) if active_runners else 0.0

    # Keep last 14 snapshots for trend chart
    snapshots = list(recent_snapshots or [])
    today_str = now.date().isoformat()
    new_snap = {
        "date": today_str,
        "participants": [
            {"name": p["name"], "rank": p["rank"], "distance_km": p["distance_km"]}
            for p in participants_out[:30]
        ],
    }
    if snapshots and snapshots[-1].get("date") == today_str:
        snapshots[-1] = new_snap
    else:
        snapshots.append(new_snap)
    snapshots = snapshots[-14:]

    return {
        "year": target_year,
        "month": target_month,
        "year_month": f"{target_year}-{target_month:02d}",
        "challenge_name": result.challenge_name,
        "target_distance_km": float(result.target_distance_km),
        "remaining_days": int(result.remaining_days),
        "summary": {
            "total_distance_km": round(total_km, 1),
            "participant_count": len(active_runners),
            "total_joined": len(participants_out),
            "goal_achievers": achievers,
            "avg_distance_km": avg_km,
            "remaining_days": int(result.remaining_days),
        },
        "participants": participants_out,
        "recent_snapshots": snapshots,
        "updated_at": iso_now,
    }


def compute_yearly_champion(
    archives: list[dict[str, Any]],
    year: int,
    *,
    current_year: int | None = None,
) -> dict[str, Any]:
    """Aggregate yearly Consistency Champion leaderboard, podium, and milestones."""
    now_year = current_year or datetime.now(KST).year
    completed = sorted(
        (a for a in archives if int(a.get("year", 0)) == year and not a.get("is_current")),
        key=lambda a: int(a.get("month", 0)),
    )

    if not completed:
        return {
            "year": year,
            "completed_months": [],
            "forecast": False,
            "standings": [],
            "podium": [],
            "milestones": {
                "total_distance_km": 0.0,
                "seoul_busan_roundtrips": 0.0,
                "total_finishers": 0,
            },
            "updated_at": datetime.now(KST).isoformat(),
        }

    latest_month = max(int(a["month"]) for a in completed)
    completed_months = [int(a["month"]) for a in completed]
    forecast = year == now_year and latest_month < 12

    month_totals: dict[str, int] = {}
    month_distances: dict[str, float] = {}
    monthly_series: dict[str, dict[int, int]] = {}
    year_total_km = 0.0
    year_finishers = 0

    for archive in completed:
        month = int(archive["month"])
        target_km = float(archive.get("target_distance_km", 100.0))
        for person in archive.get("participants", []):
            dist = float(person.get("distance_km", 0.0))
            if dist <= 0:
                continue
            rank = int(person.get("rank", 999))
            name = str(person.get("name", "")).strip()
            if not name:
                continue
            score = RANK_POINTS.get(rank, 2 if rank <= 10 else 1)
            month_totals[name] = month_totals.get(name, 0) + score
            month_distances[name] = round(month_distances.get(name, 0.0) + dist, 2)
            monthly_series.setdefault(name, {})[month] = score
            year_total_km += dist
            if dist >= target_km:
                year_finishers += 1

    estimates = {
        name: round(total * 12 / latest_month) if forecast else total
        for name, total in month_totals.items()
    }
    ordered_names = sorted(
        month_totals,
        key=lambda name: (-estimates[name], -month_totals[name], -month_distances.get(name, 0.0), name.casefold()),
    )

    standings = []
    for idx, name in enumerate(ordered_names[:20], 1):
        running = 0
        cumulative_by_month = []
        for m in range(1, latest_month + 1):
            running += monthly_series.get(name, {}).get(m, 0)
            cumulative_by_month.append({"month": m, "points": running})
        standings.append(
            {
                "rank": idx,
                "name": name,
                "points": month_totals[name],
                "projected_points": estimates[name],
                "total_distance_km": month_distances.get(name, 0.0),
                "cumulative_by_month": cumulative_by_month,
            }
        )

    return {
        "year": year,
        "completed_months": completed_months,
        "latest_month": latest_month,
        "forecast": forecast,
        "standings": standings,
        "podium": standings[:3],
        "milestones": {
            "total_distance_km": round(year_total_km, 1),
            "seoul_busan_roundtrips": round(year_total_km / SEOUL_BUSAN_ROUNDTRIP_KM, 1),
            "total_finishers": year_finishers,
        },
        "updated_at": datetime.now(KST).isoformat(),
    }
