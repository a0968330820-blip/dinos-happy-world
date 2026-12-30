#!/usr/bin/env python3
"""
DINOWORLD 4.0 - 恐龍復健島 Backend Server
Pure Python 3 standard library HTTP server + SQLite persistence.
Supports local development and cloud deployment (Render / Zeabur).
"""

import asyncio
import hashlib
import json
import mimetypes
import os

mimetypes.add_type("model/gltf-binary", ".glb")
mimetypes.add_type("model/gltf+json", ".gltf")
mimetypes.add_type("application/javascript", ".js")
import re
import secrets
import shutil
import sqlite3
import subprocess
import threading
import time
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

try:
    import edge_tts
except ImportError:
    edge_tts = None

from dino_catalog import (
    BADGE_CATALOG,
    BUBBLE_REHAB_MODES,
    CARE_CATALOG,
    DINO_DEX,
    EGG_TYPES,
    FOOD_CATALOG,
    FOOD_LEGACY_MAP,
    FURNITURE_CATALOG,
    ISLAND_CATALOG,
    MYSTERY_MISSIONS,
    PERSONALITIES,
    TOY_CATALOG,
    VALID_TOY_IDS,
    get_toy_reaction_line,
)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
PUBLIC_DIR = os.path.join(BASE_DIR, "public")
DATA_DIR = os.environ.get("DATA_DIR", os.path.join(BASE_DIR, "data"))
DB_PATH = os.path.join(DATA_DIR, "rehab.db")
UPLOAD_DIR = os.path.join(DATA_DIR, "uploads")
TTS_CACHE_DIR = os.path.join(DATA_DIR, "tts_cache")
TAIPEI_TZ = timezone(timedelta(hours=8))
MAX_UPLOAD_BYTES = 50 * 1024 * 1024  # 50 MB

DB_LOCK = threading.Lock()
DINO_BY_ID = {d["id"]: d for d in DINO_DEX}
FOOD_BY_ID = {f["id"]: f for f in FOOD_CATALOG}
TOY_BY_ID = {t["id"]: t for t in TOY_CATALOG}
FURNITURE_BY_ID = {f["id"]: f for f in FURNITURE_CATALOG}
CARE_BY_ID = {c["id"]: c for c in CARE_CATALOG}
MISSION_BY_ID = {m["id"]: m for m in MYSTERY_MISSIONS}


def now_taipei() -> datetime:
    return datetime.now(TAIPEI_TZ)


def today_str() -> str:
    return now_taipei().strftime("%Y-%m-%d")


def now_iso() -> str:
    return now_taipei().isoformat(timespec="seconds")


def get_conn() -> sqlite3.Connection:
    os.makedirs(DATA_DIR, exist_ok=True)
    os.makedirs(UPLOAD_DIR, exist_ok=True)
    conn = sqlite3.connect(DB_PATH, timeout=15.0, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA foreign_keys=ON")
    return conn


def compute_level(xp: int) -> dict:
    # Smooth RPG leveling curve: Lv.1 at 0 XP, +100 XP per level
    lvl = max(1, (xp // 100) + 1)
    min_xp = (lvl - 1) * 100
    next_xp = lvl * 100
    titles = ["初芽旅人", "龍島見習生", "元氣馴龍師", "星辰守護者", "傳說龍王夥伴"]
    title = titles[min(len(titles) - 1, (lvl - 1) // 2)]
    return {"level": lvl, "name": f"Lv.{lvl} {title}", "min_xp": min_xp, "next_xp": next_xp}


def compute_dino_level(dino_xp: int) -> dict:
    dxp = max(0, int(dino_xp or 0))
    lvl = max(1, (dxp // 30) + 1)
    if lvl <= 1:
        stage = "🐣 幼年期"
    elif lvl <= 3:
        stage = "🦖 成長期"
    elif lvl <= 5:
        stage = "🔥 成熟期"
    else:
        stage = "👑 完全體夥伴"
    return {
        "dino_xp": dxp,
        "dino_level": lvl,
        "dino_stage": stage,
        "dino_level_progress": dxp % 30,
        "dino_level_req": 30,
    }


def award_dino_xp(conn: sqlite3.Connection, patient_id: int, dino_id: str, base_xp: int) -> dict:
    row = conn.execute(
        "SELECT dino_xp, dino_level FROM patient_dinos WHERE patient_id = ? AND dino_id = ?",
        (patient_id, dino_id),
    ).fetchone()
    if not row:
        return {"dino_xp_gain": 0, "dino_leveled_up": False, "new_dino_level": 1}
    gain = base_xp
    old_dxp = int(row["dino_xp"] or 0)
    old_lvl = compute_dino_level(old_dxp)["dino_level"]
    new_dxp = old_dxp + gain
    new_info = compute_dino_level(new_dxp)
    new_lvl = new_info["dino_level"]
    conn.execute(
        "UPDATE patient_dinos SET dino_xp = ?, dino_level = ? WHERE patient_id = ? AND dino_id = ?",
        (new_dxp, new_lvl, patient_id, dino_id),
    )
    return {
        "dino_xp_gain": gain,
        "dino_leveled_up": new_lvl > old_lvl,
        "old_dino_level": old_lvl,
        "new_dino_level": new_lvl,
        "dino_stage": new_info["dino_stage"],
    }


def ensure_column(conn: sqlite3.Connection, table: str, col: str, ddl: str) -> None:
    cols = {r["name"] for r in conn.execute(f"PRAGMA table_info({table})").fetchall()}
    if col not in cols:
        conn.execute(f"ALTER TABLE {table} ADD COLUMN {ddl}")


def init_db() -> None:
    with DB_LOCK:
        conn = get_conn()
        try:
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS users (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    role TEXT NOT NULL CHECK(role IN ('therapist', 'patient')),
                    username TEXT UNIQUE NOT NULL,
                    password TEXT NOT NULL,
                    display_name TEXT NOT NULL,
                    patient_code TEXT UNIQUE,
                    created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS exercise_templates (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    name TEXT NOT NULL,
                    instructions TEXT NOT NULL,
                    precautions TEXT NOT NULL DEFAULT '',
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS assigned_tasks (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    patient_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                    template_id INTEGER REFERENCES exercise_templates(id) ON DELETE SET NULL,
                    exercise_name TEXT NOT NULL,
                    instructions TEXT NOT NULL,
                    precautions TEXT NOT NULL DEFAULT '',
                    unit TEXT NOT NULL CHECK(unit IN ('reps', 'seconds')),
                    dosage_value INTEGER NOT NULL,
                    sets INTEGER NOT NULL,
                    daily_frequency INTEGER NOT NULL DEFAULT 1,
                    start_date TEXT NOT NULL,
                    end_date TEXT NOT NULL,
                    custom_notes TEXT NOT NULL DEFAULT '',
                    is_custom INTEGER NOT NULL DEFAULT 0,
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS exercise_reports (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    task_id INTEGER NOT NULL REFERENCES assigned_tasks(id) ON DELETE CASCADE,
                    patient_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                    report_date TEXT NOT NULL,
                    status TEXT NOT NULL CHECK(status IN ('completed', 'partial', 'missed')),
                    actual_sets INTEGER NOT NULL DEFAULT 0,
                    pain_level INTEGER NOT NULL DEFAULT 0,
                    has_difficulty INTEGER NOT NULL DEFAULT 0,
                    difficulty_note TEXT NOT NULL DEFAULT '',
                    notes TEXT NOT NULL DEFAULT '',
                    video_url TEXT NOT NULL DEFAULT '',
                    xp_awarded INTEGER NOT NULL DEFAULT 0,
                    coins_awarded INTEGER NOT NULL DEFAULT 0,
                    therapist_confirmed INTEGER NOT NULL DEFAULT 0,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL,
                    UNIQUE(task_id, patient_id, report_date)
                );

                CREATE TABLE IF NOT EXISTS patient_state (
                    patient_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
                    xp INTEGER NOT NULL DEFAULT 0,
                    coins INTEGER NOT NULL DEFAULT 30,
                    dino_name TEXT NOT NULL DEFAULT '阿吉',
                    active_dino_id TEXT NOT NULL DEFAULT 'D01',
                    badges_json TEXT NOT NULL DEFAULT '[]',
                    unlocked_items_json TEXT NOT NULL DEFAULT '["flower_patch"]',
                    unlocked_toys_json TEXT NOT NULL DEFAULT '["toy_ball"]',
                    daily_bonus_dates_json TEXT NOT NULL DEFAULT '[]',
                    weekly_bonus_weeks_json TEXT NOT NULL DEFAULT '[]',
                    last_incubation_date TEXT NOT NULL DEFAULT '',
                    mystery_completed_count INTEGER NOT NULL DEFAULT 0,
                    eggs_hatched_count INTEGER NOT NULL DEFAULT 0,
                    reminder_time TEXT NOT NULL DEFAULT '19:30',
                    reminder_enabled INTEGER NOT NULL DEFAULT 1,
                    reminder_paused INTEGER NOT NULL DEFAULT 0
                );

                CREATE TABLE IF NOT EXISTS patient_dinos (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    patient_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                    dino_id TEXT NOT NULL,
                    affection INTEGER NOT NULL DEFAULT 20,
                    collected_at TEXT NOT NULL,
                    UNIQUE(patient_id, dino_id)
                );

                CREATE TABLE IF NOT EXISTS patient_eggs (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    patient_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                    egg_type TEXT NOT NULL,
                    incubation_progress INTEGER NOT NULL DEFAULT 0,
                    steps_required INTEGER NOT NULL DEFAULT 1,
                    hatched INTEGER NOT NULL DEFAULT 0,
                    hatched_dino_id TEXT NOT NULL DEFAULT '',
                    source TEXT NOT NULL DEFAULT '系統贈送',
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS daily_mystery_progress (
                    patient_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                    mission_date TEXT NOT NULL,
                    mission_id TEXT NOT NULL,
                    claimed INTEGER NOT NULL DEFAULT 0,
                    claimed_at TEXT NOT NULL DEFAULT '',
                    PRIMARY KEY (patient_id, mission_date)
                );

                CREATE TABLE IF NOT EXISTS patient_inventory (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    patient_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                    item_category TEXT NOT NULL CHECK(item_category IN ('food', 'toy', 'furniture', 'care')),
                    item_id TEXT NOT NULL,
                    qty INTEGER NOT NULL DEFAULT 0,
                    updated_at TEXT NOT NULL,
                    UNIQUE(patient_id, item_category, item_id)
                );

                CREATE TABLE IF NOT EXISTS dino_room_layouts (
                    patient_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                    dino_id TEXT NOT NULL,
                    bed_id TEXT NOT NULL DEFAULT 'bed_classic',
                    rug_id TEXT NOT NULL DEFAULT 'rug_pastel',
                    wall_id TEXT NOT NULL DEFAULT 'wall_warm',
                    curtain_id TEXT NOT NULL DEFAULT 'curtain_cream',
                    decor_id TEXT NOT NULL DEFAULT 'decor_lamp',
                    placed_toys_json TEXT NOT NULL DEFAULT '["toy_ball"]',
                    updated_at TEXT NOT NULL,
                    PRIMARY KEY (patient_id, dino_id)
                );
                """
            )
            # Safe schema migrations if upgrading an existing database
            ensure_column(conn, "users", "created_by", "created_by INTEGER")
            ensure_column(conn, "exercise_reports", "therapist_confirmed", "therapist_confirmed INTEGER NOT NULL DEFAULT 0")
            ensure_column(conn, "patient_state", "active_dino_id", "active_dino_id TEXT NOT NULL DEFAULT 'D01'")
            ensure_column(conn, "patient_state", "last_incubation_date", "last_incubation_date TEXT NOT NULL DEFAULT ''")
            ensure_column(conn, "patient_state", "mystery_completed_count", "mystery_completed_count INTEGER NOT NULL DEFAULT 0")
            ensure_column(conn, "patient_state", "eggs_hatched_count", "eggs_hatched_count INTEGER NOT NULL DEFAULT 0")
            ensure_column(conn, "patient_state", "unlocked_items_json", "unlocked_items_json TEXT NOT NULL DEFAULT '[\"flower_patch\"]'")
            ensure_column(conn, "patient_state", "island_layout_json", "island_layout_json TEXT NOT NULL DEFAULT '{}'")
            ensure_column(conn, "patient_state", "unlocked_toys_json", "unlocked_toys_json TEXT NOT NULL DEFAULT '[\"toy_ball\"]'")
            ensure_column(conn, "patient_state", "rehab_paused_care", "rehab_paused_care INTEGER NOT NULL DEFAULT 0")
            ensure_column(conn, "patient_state", "daily_care_date", "daily_care_date TEXT NOT NULL DEFAULT ''")
            ensure_column(conn, "patient_state", "bubble_rehab_mode", "bubble_rehab_mode TEXT NOT NULL DEFAULT 'free'")
            ensure_column(conn, "patient_dinos", "dino_xp", "dino_xp INTEGER NOT NULL DEFAULT 0")
            ensure_column(conn, "patient_dinos", "dino_level", "dino_level INTEGER NOT NULL DEFAULT 1")
            ensure_column(conn, "patient_dinos", "weather_forms_json", "weather_forms_json TEXT NOT NULL DEFAULT '[]'")
            ensure_column(conn, "patient_dinos", "vitality", "vitality INTEGER NOT NULL DEFAULT 85")
            ensure_column(conn, "patient_dinos", "health", "health INTEGER NOT NULL DEFAULT 90")
            ensure_column(conn, "patient_dinos", "mood", "mood INTEGER NOT NULL DEFAULT 85")
            ensure_column(conn, "patient_dinos", "personality_override", "personality_override TEXT NOT NULL DEFAULT ''")
            ensure_column(conn, "patient_dinos", "last_free_rest_date", "last_free_rest_date TEXT NOT NULL DEFAULT ''")
            conn.commit()
        finally:
            conn.close()


def clamp_stat(val: int, lo: int = 0, hi: int = 100) -> int:
    return max(lo, min(hi, int(val)))


def adjust_dino_stats(
    conn: sqlite3.Connection,
    patient_id: int,
    dino_id: str,
    d_vitality: int = 0,
    d_health: int = 0,
    d_mood: int = 0,
    d_affection: int = 0,
) -> dict:
    row = conn.execute(
        "SELECT vitality, health, mood, affection FROM patient_dinos WHERE patient_id = ? AND dino_id = ?",
        (patient_id, dino_id),
    ).fetchone()
    if not row:
        return {"vitality": 85, "health": 90, "mood": 85, "affection": 20}
    nv = clamp_stat((row["vitality"] if row["vitality"] is not None else 85) + d_vitality, 0, 100)
    nh = clamp_stat((row["health"] if row["health"] is not None else 90) + d_health, 0, 100)
    nm = clamp_stat((row["mood"] if row["mood"] is not None else 85) + d_mood, 0, 100)
    na = clamp_stat((row["affection"] if row["affection"] is not None else 20) + d_affection, 0, 1000)
    conn.execute(
        "UPDATE patient_dinos SET vitality = ?, health = ?, mood = ?, affection = ? WHERE patient_id = ? AND dino_id = ?",
        (nv, nh, nm, na, patient_id, dino_id),
    )
    return {"vitality": nv, "health": nh, "mood": nm, "affection": na}


def compute_missed_rehab_days(conn: sqlite3.Connection, patient_id: int, state_row: dict) -> int:
    if state_row.get("rehab_paused_care"):
        return 0
    today_d = now_taipei().date()
    lookback_start = (today_d - timedelta(days=30)).isoformat()
    yesterday_str = (today_d - timedelta(days=1)).isoformat()
    tasks = conn.execute(
        "SELECT start_date, end_date FROM assigned_tasks WHERE patient_id = ? AND start_date <= ?",
        (patient_id, yesterday_str),
    ).fetchall()
    if not tasks:
        return 0
    reports = conn.execute(
        "SELECT DISTINCT report_date FROM exercise_reports WHERE patient_id = ? AND report_date >= ? AND status IN ('completed', 'partial')",
        (patient_id, lookback_start),
    ).fetchall()
    done_dates = {r["report_date"] for r in reports}
    missed = 0
    for offset in range(1, 31):
        d_obj = today_d - timedelta(days=offset)
        d_str = d_obj.isoformat()
        scheduled = any(t["start_date"] <= d_str <= t["end_date"] for t in tasks)
        if not scheduled:
            continue
        if d_str in done_dates:
            break
        missed += 1
    return missed


def derive_care_status(missed_days: int, vitality: int, health: int) -> tuple:
    if missed_days >= 14 or (health <= 15 and vitality <= 15):
        return ("deep_sleep", "深度休眠（需要照護與溫和復健喚醒）", "透過免費休息照護、健康中心道具或完成復健即可溫柔恢復，絕對不會失去恐龍！")
    if missed_days >= 7 or health <= 35:
        return ("needs_care", "需要照護狀態", "最近比較久沒有一起活動，帶牠去健康中心、臥室休息或吃喜歡的食物吧！")
    if missed_days >= 4 or vitality <= 45:
        return ("resting", "較常休息中", "體力稍低，不太會主動玩耍，餵點好吃的或到臥室休養一下吧！")
    if missed_days >= 2 or vitality <= 62:
        return ("yawning", "開始打哈欠", "有一點點想念你的陪伴與復健節奏囉！")
    return ("normal", "精神飽滿", "元氣滿滿、非常健康！繼續保持適度復健好習慣！")


def ensure_patient_game_records(conn: sqlite3.Connection, patient_id: int) -> None:
    """Backfill starter dino, starter egg, and starter backpack inventory cleanly."""
    cnt = conn.execute("SELECT COUNT(*) AS c FROM patient_dinos WHERE patient_id = ?", (patient_id,)).fetchone()["c"]
    now = now_iso()
    if cnt == 0:
        conn.execute(
            "INSERT OR IGNORE INTO patient_dinos (patient_id, dino_id, affection, vitality, health, mood, collected_at) VALUES (?, ?, ?, 88, 92, 88, ?)",
            (patient_id, "D01", 25, now),
        )
        conn.execute("UPDATE patient_state SET active_dino_id = 'D01' WHERE patient_id = ?", (patient_id,))
    egg_cnt = conn.execute("SELECT COUNT(*) AS c FROM patient_eggs WHERE patient_id = ?", (patient_id,)).fetchone()["c"]
    if egg_cnt == 0:
        conn.execute(
            """INSERT INTO patient_eggs (patient_id, egg_type, incubation_progress, steps_required, hatched, source, created_at)
               VALUES (?, 'common', 1, 1, 0, '新手見面禮', ?)""",
            (patient_id, now),
        )
    inv_cnt = conn.execute("SELECT COUNT(*) AS c FROM patient_inventory WHERE patient_id = ?", (patient_id,)).fetchone()["c"]
    if inv_cnt == 0:
        starter_foods = [("food", "food_apple", 2), ("food", "food_strawberry", 2), ("food", "food_cookie", 1)]
        for cat, iid, q in starter_foods:
            conn.execute(
                "INSERT OR IGNORE INTO patient_inventory (patient_id, item_category, item_id, qty, updated_at) VALUES (?, ?, ?, ?, ?)",
                (patient_id, cat, iid, q, now),
            )
        conn.execute(
            "INSERT OR IGNORE INTO patient_inventory (patient_id, item_category, item_id, qty, updated_at) VALUES (?, 'care', 'care_juice', 1, ?)",
            (patient_id, now),
        )
    for furn in FURNITURE_CATALOG:
        if furn.get("starter"):
            conn.execute(
                "INSERT OR IGNORE INTO patient_inventory (patient_id, item_category, item_id, qty, updated_at) VALUES (?, 'furniture', ?, 1, ?)",
                (patient_id, furn["id"], now),
            )
    st = conn.execute("SELECT unlocked_toys_json FROM patient_state WHERE patient_id = ?", (patient_id,)).fetchone()
    if st:
        toys = json.loads(st["unlocked_toys_json"] or '["toy_ball"]')
        for tid in toys:
            conn.execute(
                "INSERT OR IGNORE INTO patient_inventory (patient_id, item_category, item_id, qty, updated_at) VALUES (?, 'toy', ?, 1, ?)",
                (patient_id, tid, now),
            )


def seed_demo_data() -> None:
    """Idempotent seed so fresh cloud restarts always start with usable demo accounts."""
    with DB_LOCK:
        conn = get_conn()
        try:
            existing = conn.execute("SELECT COUNT(*) AS c FROM users").fetchone()["c"]
            if existing == 0:
                now = now_iso()
                today = now_taipei().date()
                start_d = (today - timedelta(days=5)).isoformat()
                end_d = (today + timedelta(days=14)).isoformat()

                conn.execute(
                    "INSERT INTO users (role, username, password, display_name, patient_code, created_at) VALUES (?, ?, ?, ?, ?, ?)",
                    ("therapist", "therapist", "1234", "林物理治療師", None, now),
                )
                cur1 = conn.execute(
                    "INSERT INTO users (role, username, password, display_name, patient_code, created_at) VALUES (?, ?, ?, ?, ?, ?)",
                    ("patient", "P001", "1234", "王小明", "P001", now),
                )
                p1_id = cur1.lastrowid

                cur2 = conn.execute(
                    "INSERT INTO users (role, username, password, display_name, patient_code, created_at) VALUES (?, ?, ?, ?, ?, ?)",
                    ("patient", "P002", "1234", "陳美華", "P002", now),
                )
                p2_id = cur2.lastrowid

                templates = [
                    ("坐姿抬腿訓練", "坐在有靠背的椅子上，將單側膝蓋緩慢伸直抬高，維持後慢慢放下。", "保持呼吸順暢，避免腰部過度後仰；若膝蓋劇痛請立即停止。"),
                    ("靠牆半蹲訓練", "背部輕靠牆面，雙腳與肩同寬向前一步，緩慢屈膝微蹲至舒適角度。", "膝蓋不超過腳尖太多，保持骨盆穩定不歪斜。"),
                    ("肩關節鐘擺運動", "健側手扶桌緣支撐，患側手臂自然垂放放鬆，以身體帶動輕柔畫小圓。", "手臂保持放鬆不要用力聳肩，幅度以不引起刺痛為原則。"),
                    ("單腳站立平衡", "靠近穩固椅背或牆面，單腳輕輕抬離地面維持平衡。", "雙手隨時可輕扶支撐物以防跌倒，專注核心微收。"),
                ]
                tpl_ids = []
                for name, inst, prec in templates:
                    c = conn.execute(
                        "INSERT INTO exercise_templates (name, instructions, precautions, created_at) VALUES (?, ?, ?, ?)",
                        (name, inst, prec, now),
                    )
                    tpl_ids.append(c.lastrowid)

                t1 = conn.execute(
                    """INSERT INTO assigned_tasks
                       (patient_id, template_id, exercise_name, instructions, precautions, unit, dosage_value, sets, daily_frequency, start_date, end_date, custom_notes, is_custom, created_at)
                       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                    (p1_id, tpl_ids[0], "坐姿抬腿訓練", templates[0][1], templates[0][2], "reps", 10, 3, 1, start_d, end_d, "左腳為主，抬起時在最高點停留 2 秒。", 0, now),
                ).lastrowid
                t2 = conn.execute(
                    """INSERT INTO assigned_tasks
                       (patient_id, template_id, exercise_name, instructions, precautions, unit, dosage_value, sets, daily_frequency, start_date, end_date, custom_notes, is_custom, created_at)
                       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                    (p1_id, tpl_ids[1], "靠牆半蹲訓練", templates[1][1], templates[1][2], "seconds", 20, 3, 1, start_d, end_d, "每組維持 20 秒即可，大腿微痠屬正常。", 0, now),
                ).lastrowid
                conn.execute(
                    """INSERT INTO assigned_tasks
                       (patient_id, template_id, exercise_name, instructions, precautions, unit, dosage_value, sets, daily_frequency, start_date, end_date, custom_notes, is_custom, created_at)
                       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                    (p1_id, None, "腳踝幫浦伸展", "平躺或坐姿將腳尖盡量向上勾起、再向下踩到底，來回活動踝關節。", "動作緩慢完整，感到小腿微緊即可。", "reps", 15, 2, 2, start_d, end_d, "早晚各做一回有助消腫。", 1, now),
                )

                conn.execute(
                    """INSERT INTO assigned_tasks
                       (patient_id, template_id, exercise_name, instructions, precautions, unit, dosage_value, sets, daily_frequency, start_date, end_date, custom_notes, is_custom, created_at)
                       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                    (p2_id, tpl_ids[2], "肩關節鐘擺運動", templates[2][1], templates[2][2], "seconds", 30, 2, 1, start_d, end_d, "右肩放鬆，順時針與逆時針各半。", 0, now),
                )
                conn.execute(
                    """INSERT INTO assigned_tasks
                       (patient_id, template_id, exercise_name, instructions, precautions, unit, dosage_value, sets, daily_frequency, start_date, end_date, custom_notes, is_custom, created_at)
                       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                    (p2_id, tpl_ids[3], "單腳站立平衡", templates[3][1], templates[3][2], "seconds", 15, 3, 1, start_d, end_d, "請務必站在餐桌或椅背旁邊執行。", 0, now),
                )

                for offset in (3, 2, 1):
                    d = (today - timedelta(days=offset)).isoformat()
                    conn.execute(
                        """INSERT INTO exercise_reports
                           (task_id, patient_id, report_date, status, actual_sets, pain_level, has_difficulty, difficulty_note, notes, video_url, xp_awarded, coins_awarded, therapist_confirmed, created_at, updated_at)
                           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                        (t1, p1_id, d, "completed", 3, 2, 0, "", "今天做起來滿穩的", "", 40, 25, 1, now, now),
                    )
                    if offset != 2:
                        conn.execute(
                            """INSERT INTO exercise_reports
                               (task_id, patient_id, report_date, status, actual_sets, pain_level, has_difficulty, difficulty_note, notes, video_url, xp_awarded, coins_awarded, therapist_confirmed, created_at, updated_at)
                               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                            (t2, p1_id, d, "partial", 2, 4, 1, "蹲到第3組膝蓋有點緊", "先做2組休息", "", 30, 22, 1, now, now),
                        )

                # P001 state & rich starter collection (5 dinos across varied species & personalities)
                conn.execute(
                    """INSERT INTO patient_state
                       (patient_id, xp, coins, dino_name, active_dino_id, unlocked_items_json, badges_json, reminder_time)
                       VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
                    (
                        p1_id,
                        155,
                        120,
                        "赤焰小霸王・阿吉",
                        "D01",
                        json.dumps(["tree_palm", "flower_patch"]),
                        json.dumps(["first_exercise", "streak_3", "honest_reporter", "dex_5"]),
                        "20:00",
                    ),
                )
                for did, aff in [("D01", 45), ("D04", 35), ("D05", 30), ("D08", 25), ("D23", 30)]:
                    conn.execute(
                        "INSERT INTO patient_dinos (patient_id, dino_id, affection, collected_at) VALUES (?, ?, ?, ?)",
                        (p1_id, did, aff, now),
                    )
                conn.execute(
                    """INSERT INTO patient_eggs (patient_id, egg_type, incubation_progress, steps_required, hatched, source, created_at)
                       VALUES (?, 'rare', 2, 2, 0, '連續 3 天復健達成獎勵', ?)""",
                    (p1_id, now),
                )
                conn.execute(
                    """INSERT INTO patient_eggs (patient_id, egg_type, incubation_progress, steps_required, hatched, source, created_at)
                       VALUES (?, 'epic', 1, 2, 0, '每日探險發現', ?)""",
                    (p1_id, now),
                )

                # P002 state & starter collection
                conn.execute(
                    """INSERT INTO patient_state
                       (patient_id, xp, coins, dino_name, active_dino_id, badges_json, reminder_time)
                       VALUES (?, ?, ?, ?, ?, ?, ?)""",
                    (
                        p2_id,
                        75,
                        80,
                        "撒嬌三角龍・蜜桃",
                        "D05",
                        json.dumps(["first_exercise"]),
                        "19:00",
                    ),
                )
                for did, aff in [("D05", 30), ("D12", 20)]:
                    conn.execute(
                        "INSERT INTO patient_dinos (patient_id, dino_id, affection, collected_at) VALUES (?, ?, ?, ?)",
                        (p2_id, did, aff, now),
                    )
                conn.execute(
                    """INSERT INTO patient_eggs (patient_id, egg_type, incubation_progress, steps_required, hatched, source, created_at)
                       VALUES (?, 'legendary', 2, 3, 0, '復健初心者特別蛋', ?)""",
                    (p2_id, now),
                )

            # Backfill any pre-existing patients from earlier schema versions
            p_rows = conn.execute("SELECT id FROM users WHERE role = 'patient'").fetchall()
            for pr in p_rows:
                ensure_patient_game_records(conn, pr["id"])
            conn.commit()
        finally:
            conn.close()


def calculate_streak(conn: sqlite3.Connection, patient_id: int) -> int:
    rows = conn.execute(
        """SELECT DISTINCT report_date FROM exercise_reports
           WHERE patient_id = ? AND status IN ('completed', 'partial')
           ORDER BY report_date DESC""",
        (patient_id,),
    ).fetchall()
    dates = {r["report_date"] for r in rows}
    if not dates:
        return 0
    cursor = now_taipei().date()
    if cursor.isoformat() not in dates:
        cursor = cursor - timedelta(days=1)
        if cursor.isoformat() not in dates:
            return 0
    streak = 0
    while cursor.isoformat() in dates:
        streak += 1
        cursor = cursor - timedelta(days=1)
    return streak


def get_or_create_daily_mystery(conn: sqlite3.Connection, patient_id: int, today: str) -> dict:
    row = conn.execute(
        "SELECT * FROM daily_mystery_progress WHERE patient_id = ? AND mission_date = ?",
        (patient_id, today),
    ).fetchone()
    if not row:
        seed_bytes = hashlib.sha256(f"{patient_id}:{today}".encode("utf-8")).digest()
        idx = int.from_bytes(seed_bytes[:4], "big") % len(MYSTERY_MISSIONS)
        mission = MYSTERY_MISSIONS[idx]
        conn.execute(
            "INSERT INTO daily_mystery_progress (patient_id, mission_date, mission_id, claimed, claimed_at) VALUES (?, ?, ?, 0, '')",
            (patient_id, today, mission["id"]),
        )
        claimed = False
        claimed_at = ""
    else:
        mission = MISSION_BY_ID.get(row["mission_id"], MYSTERY_MISSIONS[0])
        claimed = bool(row["claimed"])
        claimed_at = row["claimed_at"]

    today_tasks_cnt = conn.execute(
        "SELECT COUNT(*) AS c FROM assigned_tasks WHERE patient_id = ? AND start_date <= ? AND end_date >= ?",
        (patient_id, today, today),
    ).fetchone()["c"]
    done_today_cnt = conn.execute(
        """SELECT COUNT(*) AS c FROM exercise_reports
           WHERE patient_id = ? AND report_date = ? AND status IN ('completed', 'partial')""",
        (patient_id, today),
    ).fetchone()["c"]

    effective_required = min(mission["required_tasks"], max(1, today_tasks_cnt))
    progress = min(done_today_cnt, effective_required)
    can_claim = (not claimed) and (done_today_cnt >= effective_required) and (today_tasks_cnt > 0)

    return {
        "mission": mission,
        "mission_date": today,
        "progress": progress,
        "effective_required": effective_required,
        "can_claim": can_claim,
        "claimed": claimed,
        "claimed_at": claimed_at,
    }


def evaluate_badges(conn: sqlite3.Connection, patient_id: int) -> list:
    state_row = conn.execute("SELECT * FROM patient_state WHERE patient_id = ?", (patient_id,)).fetchone()
    badges = set(json.loads(state_row["badges_json"]))

    completed_cnt = conn.execute(
        "SELECT COUNT(*) AS c FROM exercise_reports WHERE patient_id = ? AND status IN ('completed', 'partial')",
        (patient_id,),
    ).fetchone()["c"]
    if completed_cnt >= 1:
        badges.add("first_exercise")
    if completed_cnt >= 10:
        badges.add("total_10")

    if calculate_streak(conn, patient_id) >= 3:
        badges.add("streak_3")

    week_start = (now_taipei().date() - timedelta(days=now_taipei().date().weekday())).isoformat()
    week_days = conn.execute(
        """SELECT COUNT(DISTINCT report_date) AS c FROM exercise_reports
           WHERE patient_id = ? AND report_date >= ? AND status IN ('completed', 'partial')""",
        (patient_id, week_start),
    ).fetchone()["c"]
    if week_days >= 5:
        badges.add("weekly_plan")

    honest_cnt = conn.execute(
        "SELECT COUNT(*) AS c FROM exercise_reports WHERE patient_id = ? AND (has_difficulty = 1 OR pain_level >= 4)",
        (patient_id,),
    ).fetchone()["c"]
    if honest_cnt >= 1:
        badges.add("honest_reporter")

    dex_cnt = conn.execute("SELECT COUNT(*) AS c FROM patient_dinos WHERE patient_id = ?", (patient_id,)).fetchone()["c"]
    if dex_cnt >= 5:
        badges.add("dex_5")
    if dex_cnt >= 15:
        badges.add("dex_15")

    if state_row["mystery_completed_count"] >= 3:
        badges.add("mystery_3")
    if state_row["eggs_hatched_count"] >= 1:
        badges.add("egg_hatcher")

    ordered = [b["id"] for b in BADGE_CATALOG if b["id"] in badges]
    conn.execute("UPDATE patient_state SET badges_json = ? WHERE patient_id = ?", (json.dumps(ordered), patient_id))
    return ordered


def advance_daily_incubation(conn: sqlite3.Connection, patient_id: int, today: str) -> int:
    """Safe incubation: advances at most +1 step per calendar day regardless of exercise volume."""
    state_row = conn.execute("SELECT last_incubation_date FROM patient_state WHERE patient_id = ?", (patient_id,)).fetchone()
    if state_row["last_incubation_date"] == today:
        return 0
    conn.execute("UPDATE patient_state SET last_incubation_date = ? WHERE patient_id = ?", (today, patient_id))
    res = conn.execute(
        """UPDATE patient_eggs
           SET incubation_progress = MIN(steps_required, incubation_progress + 1)
           WHERE patient_id = ? AND hatched = 0 AND incubation_progress < steps_required""",
        (patient_id,),
    )
    return res.rowcount


def build_patient_dashboard(conn: sqlite3.Connection, patient_id: int) -> dict:
    user = conn.execute(
        "SELECT id, role, username, display_name, patient_code FROM users WHERE id = ?",
        (patient_id,),
    ).fetchone()
    if not user:
        return {}

    ensure_patient_game_records(conn, patient_id)
    state_row = conn.execute("SELECT * FROM patient_state WHERE patient_id = ?", (patient_id,)).fetchone()
    state = dict(state_row)
    today = today_str()

    tasks = conn.execute(
        """SELECT * FROM assigned_tasks
           WHERE patient_id = ? AND start_date <= ? AND end_date >= ?
           ORDER BY id ASC""",
        (patient_id, today, today),
    ).fetchall()
    task_list = [dict(t) for t in tasks]

    today_reports_rows = conn.execute(
        "SELECT * FROM exercise_reports WHERE patient_id = ? AND report_date = ?",
        (patient_id, today),
    ).fetchall()
    today_reports = {r["task_id"]: dict(r) for r in today_reports_rows}
    for t in task_list:
        t["today_report"] = today_reports.get(t["id"])

    total_tasks = len(task_list)
    completed_units = 0.0
    for t in task_list:
        rep = t["today_report"]
        if rep:
            if rep["status"] == "completed":
                completed_units += 1.0
            elif rep["status"] == "partial":
                completed_units += 0.5
    today_progress_pct = round((completed_units / total_tasks) * 100) if total_tasks > 0 else 0

    week_days = [(now_taipei().date() - timedelta(days=i)).isoformat() for i in range(6, -1, -1)]
    week_rows = conn.execute(
        """SELECT report_date, status FROM exercise_reports
           WHERE patient_id = ? AND report_date >= ?""",
        (patient_id, week_days[0]),
    ).fetchall()
    active_days = {wr["report_date"] for wr in week_rows if wr["status"] in ("completed", "partial")}

    total_completed_count = conn.execute(
        "SELECT COUNT(*) AS c FROM exercise_reports WHERE patient_id = ? AND status IN ('completed', 'partial')",
        (patient_id,),
    ).fetchone()["c"]

    history_rows = conn.execute(
        """SELECT r.*, t.exercise_name, t.unit, t.dosage_value, t.sets
           FROM exercise_reports r
           JOIN assigned_tasks t ON r.task_id = t.id
           WHERE r.patient_id = ?
           ORDER BY r.report_date DESC, r.updated_at DESC
           LIMIT 30""",
        (patient_id,),
    ).fetchall()

    # Collected dinosaurs + 4 Core Care Stats + Room Layouts + Backpack
    missed_days = compute_missed_rehab_days(conn, patient_id, state)
    owned_rows = conn.execute(
        """SELECT dino_id, affection, collected_at, dino_xp, dino_level, weather_forms_json,
                  vitality, health, mood, personality_override, last_free_rest_date
           FROM patient_dinos WHERE patient_id = ? ORDER BY id ASC""",
        (patient_id,),
    ).fetchall()

    layout_rows = conn.execute(
        "SELECT * FROM dino_room_layouts WHERE patient_id = ?",
        (patient_id,),
    ).fetchall()
    room_layouts = {}
    for lr in layout_rows:
        room_layouts[lr["dino_id"]] = {
            "bed_id": lr["bed_id"],
            "rug_id": lr["rug_id"],
            "wall_id": lr["wall_id"],
            "curtain_id": lr["curtain_id"],
            "decor_id": lr["decor_id"],
            "placed_toys": [tid for tid in json.loads(lr["placed_toys_json"] or '["toy_ball"]') if tid in VALID_TOY_IDS] or ["toy_ball"],
        }

    default_layout = {
        "bed_id": "bed_classic",
        "rug_id": "rug_pastel",
        "wall_id": "wall_warm",
        "curtain_id": "curtain_cream",
        "decor_id": "decor_lamp",
        "placed_toys": ["toy_ball"],
    }

    owned_map = {}
    for r in owned_rows:
        rd = dict(r)
        linfo = compute_dino_level(rd.get("dino_xp", 0))
        rd.update(linfo)
        rd["weather_forms"] = json.loads(rd.get("weather_forms_json") or "[]")
        raw_v = 85 if rd.get("vitality") is None else int(rd["vitality"])
        raw_h = 90 if rd.get("health") is None else int(rd["health"])
        raw_m = 85 if rd.get("mood") is None else int(rd["mood"])
        # Reflect scheduled missed days softly in effective display without deleting stats
        eff_v = clamp_stat(raw_v - min(45, missed_days * 4), 10, 100) if missed_days >= 2 else raw_v
        eff_h = clamp_stat(raw_h - min(40, max(0, missed_days - 3) * 4), 10, 100) if missed_days >= 4 else raw_h
        c_status, c_label, c_hint = derive_care_status(missed_days, eff_v, eff_h)
        spec_r = DINO_BY_ID.get(r["dino_id"], DINO_DEX[0])
        eff_pers_id = rd.get("personality_override") or spec_r["personality_id"]
        if eff_pers_id not in PERSONALITIES:
            eff_pers_id = spec_r["personality_id"]
        rd["vitality"] = eff_v
        rd["health"] = eff_h
        rd["mood"] = raw_m
        rd["care_status"] = c_status
        rd["care_label"] = c_label
        rd["care_hint"] = c_hint
        rd["missed_rehab_days"] = missed_days
        rd["personality_id"] = eff_pers_id
        rd["free_rest_available"] = (rd.get("last_free_rest_date") or "") != today
        rd["room_layout"] = room_layouts.get(r["dino_id"], default_layout)
        owned_map[r["dino_id"]] = rd

    inv_rows = conn.execute(
        "SELECT item_category, item_id, qty FROM patient_inventory WHERE patient_id = ? AND qty > 0",
        (patient_id,),
    ).fetchall()
    backpack = {"food": {}, "toy": {}, "furniture": {}, "care": {}}
    for ir in inv_rows:
        cat = ir["item_category"]
        if cat == "toy" and ir["item_id"] not in VALID_TOY_IDS:
            continue
        if cat in backpack:
            backpack[cat][ir["item_id"]] = int(ir["qty"])

    active_id = state.get("active_dino_id") or "D01"
    if active_id not in owned_map and owned_rows:
        active_id = owned_rows[0]["dino_id"]
    active_spec = DINO_BY_ID.get(active_id, DINO_DEX[0])
    active_owned = owned_map.get(
        active_id,
        {
            "affection": 20, "collected_at": today, "vitality": 85, "health": 90, "mood": 85,
            "care_status": "normal", "care_label": "精神飽滿", "care_hint": "", "missed_rehab_days": 0,
            "personality_id": active_spec["personality_id"], "free_rest_available": True,
            "room_layout": default_layout, **compute_dino_level(0), "weather_forms": [],
        },
    )
    active_personality = PERSONALITIES[active_owned["personality_id"]]

    # Eggs
    eggs_rows = conn.execute(
        "SELECT * FROM patient_eggs WHERE patient_id = ? ORDER BY hatched ASC, id DESC",
        (patient_id,),
    ).fetchall()
    eggs_list = []
    for er in eggs_rows:
        ed = dict(er)
        ed["meta"] = EGG_TYPES.get(ed["egg_type"], EGG_TYPES["common"])
        ed["ready"] = (not ed["hatched"]) and (ed["incubation_progress"] >= ed["steps_required"])
        if ed["hatched_dino_id"] and ed["hatched_dino_id"] in DINO_BY_ID:
            ed["hatched_dino"] = DINO_BY_ID[ed["hatched_dino_id"]]
        eggs_list.append(ed)

    mystery = get_or_create_daily_mystery(conn, patient_id, today)
    conn.commit()

    return {
        "user": dict(user),
        "today": today,
        "today_progress_pct": today_progress_pct,
        "tasks": task_list,
        "stats": {
            "streak_days": calculate_streak(conn, patient_id),
            "weekly_active_days": len(active_days),
            "total_completed": total_completed_count,
            "week_days": [{"date": d, "label": d[5:], "active": d in active_days} for d in week_days],
            "mystery_completed_count": state["mystery_completed_count"],
            "eggs_hatched_count": state["eggs_hatched_count"],
        },
        "history": [dict(h) for h in history_rows],
        "player": {
            "xp": state["xp"],
            "coins": state["coins"],
            "level": compute_level(state["xp"]),
            "badges": json.loads(state["badges_json"]),
            "unlocked_items": json.loads(state.get("unlocked_items_json") or '["flower_patch"]'),
            "island_layout": json.loads(state.get("island_layout_json") or "{}"),
            "unlocked_toys": [tid for tid in json.loads(state.get("unlocked_toys_json") or '["toy_ball"]') if tid in VALID_TOY_IDS] or ["toy_ball"],
        },
        "backpack": backpack,
        "room_layouts": room_layouts,
        "care_summary": {
            "missed_rehab_days": missed_days,
            "rehab_paused_care": bool(state.get("rehab_paused_care", 0)),
            "daily_care_claimed": (state.get("daily_care_date") or "") == today,
            "bubble_rehab_mode": state.get("bubble_rehab_mode") or "free",
        },
        "partner": {
            **active_spec,
            "personality_id": active_personality["id"],
            "personality": active_personality,
            "affection": active_owned["affection"],
            "vitality": active_owned["vitality"],
            "health": active_owned["health"],
            "mood": active_owned["mood"],
            "care_status": active_owned["care_status"],
            "care_label": active_owned["care_label"],
            "care_hint": active_owned["care_hint"],
            "missed_rehab_days": active_owned["missed_rehab_days"],
            "free_rest_available": active_owned["free_rest_available"],
            "room_layout": active_owned["room_layout"],
            "collected_at": active_owned["collected_at"],
            "dino_xp": active_owned["dino_xp"],
            "dino_level": active_owned["dino_level"],
            "dino_stage": active_owned["dino_stage"],
            "dino_level_progress": active_owned["dino_level_progress"],
            "dino_level_req": active_owned["dino_level_req"],
            "weather_forms": active_owned["weather_forms"],
        },
        "collection": {
            "owned_map": owned_map,
            "owned_count": len(owned_map),
            "total_count": len(DINO_DEX),
        },
        "mystery": mystery,
        "eggs": eggs_list,
        "reminders": {
            "time": state["reminder_time"],
            "enabled": bool(state["reminder_enabled"]),
            "paused": bool(state["reminder_paused"]),
        },
        "catalogs": {
            "dinos": DINO_DEX,
            "personalities": PERSONALITIES,
            "foods": FOOD_CATALOG,
            "toys": TOY_CATALOG,
            "furniture": FURNITURE_CATALOG,
            "care_items": CARE_CATALOG,
            "bubble_rehab_modes": BUBBLE_REHAB_MODES,
            "island_items": ISLAND_CATALOG,
            "egg_types": EGG_TYPES,
            "badges": BADGE_CATALOG,
        },
    }


def generate_patient_code(conn: sqlite3.Connection) -> str:
    for _ in range(50):
        num = 100 + secrets.randbelow(900)
        code = f"P{num}"
        if not conn.execute("SELECT 1 FROM users WHERE patient_code = ?", (code,)).fetchone():
            return code
    return f"P{int(time.time()) % 10000}"


class RehabHandler(BaseHTTPRequestHandler):
    server_version = "DinoWorld4/1.0"

    def log_message(self, format, *args):
        print(f"[{now_iso()}] {self.address_string()} - {format % args}", flush=True)

    def send_json(self, status: int, payload: dict):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def read_json_body(self) -> dict:
        length = int(self.headers.get("Content-Length", "0"))
        if length <= 0 or length > 2 * 1024 * 1024:
            return {}
        try:
            return json.loads(self.rfile.read(length).decode("utf-8"))
        except Exception:
            return {}

    def get_current_user_id(self):
        uid = self.headers.get("X-User-Id", "").strip()
        return int(uid) if uid.isdigit() else None

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        query = urllib.parse.parse_qs(parsed.query)

        if path == "/api/health":
            return self.send_json(200, {"ok": True, "version": "4.0", "tts": edge_tts is not None, "time": now_iso()})

        if path == "/api/tts":
            return self.handle_tts(query)

        if path == "/api/demo-accounts":
            with DB_LOCK:
                conn = get_conn()
                try:
                    rows = conn.execute(
                        """SELECT id, role, username, display_name, patient_code, password
                           FROM users
                           WHERE username IN ('therapist', 'P001', 'P002')
                           ORDER BY role DESC, id ASC"""
                    ).fetchall()
                    return self.send_json(200, {"accounts": [dict(r) for r in rows]})
                finally:
                    conn.close()

        if path == "/api/patient/dashboard":
            uid = self.get_current_user_id()
            if not uid:
                return self.send_json(401, {"error": "請先登入病人帳號"})
            with DB_LOCK:
                conn = get_conn()
                try:
                    user = conn.execute("SELECT role FROM users WHERE id = ?", (uid,)).fetchone()
                    if not user or user["role"] != "patient":
                        return self.send_json(403, {"error": "僅限病人帳號存取"})
                    return self.send_json(200, build_patient_dashboard(conn, uid))
                finally:
                    conn.close()

        if path == "/api/therapist/overview":
            uid = self.get_current_user_id()
            if not uid:
                return self.send_json(401, {"error": "請先登入治療師帳號"})
            with DB_LOCK:
                conn = get_conn()
                try:
                    u = conn.execute("SELECT role, username FROM users WHERE id = ?", (uid,)).fetchone()
                    if not u or u["role"] != "therapist":
                        return self.send_json(403, {"error": "僅限治療師帳號存取"})

                    is_demo_t = u["username"] == "therapist"
                    owner_cond = "(u.created_by = ? OR u.created_by IS NULL)" if is_demo_t else "u.created_by = ?"

                    patients_rows = conn.execute(
                        f"""SELECT u.id, u.display_name, u.patient_code, u.password, u.created_at,
                                  ps.xp, ps.coins, ps.active_dino_id
                           FROM users u
                           JOIN patient_state ps ON u.id = ps.patient_id
                           WHERE u.role = 'patient' AND {owner_cond}
                           ORDER BY u.id ASC""",
                        (uid,),
                    ).fetchall()
                    patients = []
                    today = today_str()
                    for p in patients_rows:
                        pd = dict(p)
                        pd["level"] = compute_level(pd["xp"])
                        pd["dex_count"] = conn.execute(
                            "SELECT COUNT(*) AS c FROM patient_dinos WHERE patient_id = ?", (pd["id"],)
                        ).fetchone()["c"]
                        pd["dex_total"] = len(DINO_DEX)
                        active_spec = DINO_BY_ID.get(pd["active_dino_id"], DINO_DEX[0])
                        pd["active_dino_name"] = active_spec["name"]
                        pd["streak_days"] = calculate_streak(conn, pd["id"])
                        pd["active_tasks_count"] = conn.execute(
                            "SELECT COUNT(*) AS c FROM assigned_tasks WHERE patient_id = ? AND start_date <= ? AND end_date >= ?",
                            (pd["id"], today, today),
                        ).fetchone()["c"]
                        pd["recent_alert_count"] = conn.execute(
                            "SELECT COUNT(*) AS c FROM exercise_reports WHERE patient_id = ? AND (pain_level >= 5 OR has_difficulty = 1) AND report_date >= ?",
                            (pd["id"], (now_taipei().date() - timedelta(days=7)).isoformat()),
                        ).fetchone()["c"]
                        patients.append(pd)

                    templates = [
                        dict(r)
                        for r in conn.execute("SELECT * FROM exercise_templates ORDER BY id DESC").fetchall()
                    ]

                    task_filter_pid = query.get("patient_id", [""])[0]
                    if task_filter_pid.isdigit():
                        tasks_rows = conn.execute(
                            f"""SELECT t.*, u.display_name AS patient_name, u.patient_code
                               FROM assigned_tasks t
                               JOIN users u ON t.patient_id = u.id
                               WHERE t.patient_id = ? AND {owner_cond}
                               ORDER BY t.id DESC""",
                            (int(task_filter_pid), uid),
                        ).fetchall()
                    else:
                        tasks_rows = conn.execute(
                            f"""SELECT t.*, u.display_name AS patient_name, u.patient_code
                               FROM assigned_tasks t
                               JOIN users u ON t.patient_id = u.id
                               WHERE {owner_cond}
                               ORDER BY t.id DESC""",
                            (uid,),
                        ).fetchall()

                    rep_pid = query.get("report_patient_id", [""])[0]
                    rep_date = query.get("report_date", [""])[0].strip()
                    rep_sql = f"""SELECT r.*, t.exercise_name, t.unit, t.dosage_value, t.sets,
                                        u.display_name AS patient_name, u.patient_code
                                 FROM exercise_reports r
                                 JOIN assigned_tasks t ON r.task_id = t.id
                                 JOIN users u ON r.patient_id = u.id
                                 WHERE {owner_cond}"""
                    params = [uid]
                    if rep_pid.isdigit():
                        rep_sql += " AND r.patient_id = ?"
                        params.append(int(rep_pid))
                    if rep_date:
                        rep_sql += " AND r.report_date = ?"
                        params.append(rep_date)
                    rep_sql += " ORDER BY r.report_date DESC, r.updated_at DESC LIMIT 100"
                    reports = [dict(r) for r in conn.execute(rep_sql, params).fetchall()]

                    return self.send_json(
                        200,
                        {
                            "today": today,
                            "patients": patients,
                            "templates": templates,
                            "tasks": [dict(t) for t in tasks_rows],
                            "reports": reports,
                        },
                    )
                finally:
                    conn.close()

        if path.startswith("/uploads/"):
            return self.serve_upload_file(path[len("/uploads/"):])

        return self.serve_static(path)

    def do_POST(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path

        if path == "/api/upload":
            return self.handle_video_upload()

        data = self.read_json_body()

        if path == "/api/login":
            identifier = str(data.get("identifier", "")).strip()
            password = str(data.get("password", "")).strip()
            role = str(data.get("role", "")).strip()
            if not identifier or not password:
                return self.send_json(400, {"error": "請輸入帳號／病人代碼與密碼"})
            with DB_LOCK:
                conn = get_conn()
                try:
                    row = conn.execute(
                        """SELECT id, role, username, display_name, patient_code, password
                           FROM users
                           WHERE (UPPER(username) = UPPER(?) OR UPPER(patient_code) = UPPER(?))""",
                        (identifier, identifier),
                    ).fetchone()
                    if not row or row["password"] != password:
                        return self.send_json(401, {"error": "帳號／病人代碼或密碼錯誤"})
                    if role and row["role"] != role:
                        return self.send_json(403, {"error": "身分與選擇的登入入口不符"})
                    return self.send_json(
                        200,
                        {
                            "user": {
                                "id": row["id"],
                                "role": row["role"],
                                "username": row["username"],
                                "display_name": row["display_name"],
                                "patient_code": row["patient_code"],
                            }
                        },
                    )
                finally:
                    conn.close()

        if path == "/api/therapist/register":
            username = str(data.get("username", "")).strip()
            display_name = str(data.get("display_name", "")).strip()
            password = str(data.get("password", "")).strip()
            if not re.match(r"^[A-Za-z0-9_.-]{3,30}$", username):
                return self.send_json(400, {"error": "治療師帳號需為 3～30 碼英文字母、數字或底線"})
            if re.match(r"^[Pp]\d+$", username):
                return self.send_json(400, {"error": "帳號格式不可與病人代碼（P＋數字）重複"})
            if not display_name:
                return self.send_json(400, {"error": "請輸入治療師姓名或稱呼"})
            if len(password) < 4:
                return self.send_json(400, {"error": "密碼長度至少需 4 個字元"})
            with DB_LOCK:
                conn = get_conn()
                try:
                    exists = conn.execute(
                        "SELECT 1 FROM users WHERE UPPER(username) = UPPER(?) OR UPPER(patient_code) = UPPER(?)",
                        (username, username),
                    ).fetchone()
                    if exists:
                        return self.send_json(409, {"error": "此治療師帳號已被使用，請換一個帳號"})
                    cur = conn.execute(
                        "INSERT INTO users (role, username, password, display_name, patient_code, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
                        ("therapist", username, password, display_name, None, None, now_iso()),
                    )
                    conn.commit()
                    return self.send_json(
                        201,
                        {
                            "user": {
                                "id": cur.lastrowid,
                                "role": "therapist",
                                "username": username,
                                "display_name": display_name,
                                "patient_code": None,
                            }
                        },
                    )
                finally:
                    conn.close()

        uid = self.get_current_user_id()
        if not uid:
            return self.send_json(401, {"error": "登入狀態已失效，請重新登入"})

        if path.startswith("/api/therapist/"):
            return self.handle_therapist_post(path, uid, data)

        if path.startswith("/api/patient/"):
            return self.handle_patient_post(path, uid, data)

        return self.send_json(404, {"error": "找不到對應的 API 路徑"})

    def do_PUT(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        uid = self.get_current_user_id()
        if not uid:
            return self.send_json(401, {"error": "請先登入"})
        data = self.read_json_body()

        if path.startswith("/api/therapist/templates/"):
            tid_str = path.split("/")[-1]
            if not tid_str.isdigit():
                return self.send_json(400, {"error": "範本 ID 格式錯誤"})
            tid = int(tid_str)
            name = str(data.get("name", "")).strip()
            instructions = str(data.get("instructions", "")).strip()
            precautions = str(data.get("precautions", "")).strip()
            if not name or not instructions:
                return self.send_json(400, {"error": "請填寫運動名稱與動作說明"})
            with DB_LOCK:
                conn = get_conn()
                try:
                    u = conn.execute("SELECT role FROM users WHERE id = ?", (uid,)).fetchone()
                    if not u or u["role"] != "therapist":
                        return self.send_json(403, {"error": "權限不足"})
                    conn.execute(
                        "UPDATE exercise_templates SET name = ?, instructions = ?, precautions = ? WHERE id = ?",
                        (name, instructions, precautions, tid),
                    )
                    conn.commit()
                    return self.send_json(200, {"ok": True})
                finally:
                    conn.close()

        if path == "/api/patient/reminders":
            with DB_LOCK:
                conn = get_conn()
                try:
                    u = conn.execute("SELECT role FROM users WHERE id = ?", (uid,)).fetchone()
                    if not u or u["role"] != "patient":
                        return self.send_json(403, {"error": "權限不足"})
                    r_time = str(data.get("time", "19:30")).strip()
                    enabled = 1 if data.get("enabled", True) else 0
                    paused = 1 if data.get("paused", False) else 0
                    conn.execute(
                        "UPDATE patient_state SET reminder_time = ?, reminder_enabled = ?, reminder_paused = ? WHERE patient_id = ?",
                        (r_time, enabled, paused, uid),
                    )
                    conn.commit()
                    return self.send_json(200, {"ok": True, "dashboard": build_patient_dashboard(conn, uid)})
                finally:
                    conn.close()

        return self.send_json(404, {"error": "找不到對應的 API 路徑"})

    def do_DELETE(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        uid = self.get_current_user_id()
        if not uid:
            return self.send_json(401, {"error": "請先登入"})

        with DB_LOCK:
            conn = get_conn()
            try:
                u = conn.execute("SELECT role, username FROM users WHERE id = ?", (uid,)).fetchone()
                if not u or u["role"] != "therapist":
                    return self.send_json(403, {"error": "僅限治療師操作"})

                is_demo_t = u["username"] == "therapist"

                if path.startswith("/api/therapist/templates/"):
                    tid_str = path.split("/")[-1]
                    if tid_str.isdigit():
                        conn.execute("DELETE FROM exercise_templates WHERE id = ?", (int(tid_str),))
                        conn.commit()
                        return self.send_json(200, {"ok": True})

                if path.startswith("/api/therapist/tasks/"):
                    tid_str = path.split("/")[-1]
                    if tid_str.isdigit():
                        row = conn.execute(
                            """SELECT t.id, u.created_by
                               FROM assigned_tasks t
                               JOIN users u ON t.patient_id = u.id
                               WHERE t.id = ?""",
                            (int(tid_str),),
                        ).fetchone()
                        if not row:
                            return self.send_json(404, {"error": "找不到目標任務"})
                        if row["created_by"] != uid and not (is_demo_t and row["created_by"] is None):
                            return self.send_json(403, {"error": "無權刪除此任務"})
                        conn.execute("DELETE FROM assigned_tasks WHERE id = ?", (int(tid_str),))
                        conn.commit()
                        return self.send_json(200, {"ok": True})

                return self.send_json(404, {"error": "找不到目標資源"})
            finally:
                conn.close()

    def handle_therapist_post(self, path: str, uid: int, data: dict):
        with DB_LOCK:
            conn = get_conn()
            try:
                u = conn.execute("SELECT role, username FROM users WHERE id = ?", (uid,)).fetchone()
                if not u or u["role"] != "therapist":
                    return self.send_json(403, {"error": "僅限治療師帳號操作"})

                is_demo_t = u["username"] == "therapist"

                if path == "/api/therapist/patients":
                    display_name = str(data.get("display_name", "")).strip()
                    password = str(data.get("password", "")).strip() or "1234"
                    starter_dino_id = str(data.get("starter_dino_id", "D01")).strip()
                    if starter_dino_id not in DINO_BY_ID:
                        starter_dino_id = "D01"
                    if not display_name:
                        return self.send_json(400, {"error": "請輸入病人姓名或代號"})
                    code = generate_patient_code(conn)
                    now = now_iso()
                    cur = conn.execute(
                        "INSERT INTO users (role, username, password, display_name, patient_code, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
                        ("patient", code, password, display_name, code, uid, now),
                    )
                    new_pid = cur.lastrowid
                    dino_spec = DINO_BY_ID[starter_dino_id]
                    conn.execute(
                        "INSERT INTO patient_state (patient_id, xp, coins, dino_name, active_dino_id) VALUES (?, 0, 50, ?, ?)",
                        (new_pid, dino_spec["name"], starter_dino_id),
                    )
                    conn.execute(
                        "INSERT INTO patient_dinos (patient_id, dino_id, affection, collected_at) VALUES (?, ?, 25, ?)",
                        (new_pid, starter_dino_id, now),
                    )
                    conn.execute(
                        """INSERT INTO patient_eggs (patient_id, egg_type, incubation_progress, steps_required, hatched, source, created_at)
                           VALUES (?, 'common', 1, 1, 0, '新手見面禮', ?)""",
                        (new_pid, now),
                    )
                    conn.commit()
                    return self.send_json(
                        201,
                        {
                            "patient": {
                                "id": new_pid,
                                "display_name": display_name,
                                "patient_code": code,
                                "password": password,
                                "dino_name": dino_spec["name"],
                            }
                        },
                    )

                if path == "/api/therapist/templates":
                    name = str(data.get("name", "")).strip()
                    instructions = str(data.get("instructions", "")).strip()
                    precautions = str(data.get("precautions", "")).strip()
                    if not name or not instructions:
                        return self.send_json(400, {"error": "請填寫運動名稱與動作說明"})
                    cur = conn.execute(
                        "INSERT INTO exercise_templates (name, instructions, precautions, created_at) VALUES (?, ?, ?, ?)",
                        (name, instructions, precautions, now_iso()),
                    )
                    conn.commit()
                    return self.send_json(201, {"id": cur.lastrowid})

                if path == "/api/therapist/tasks":
                    patient_id = data.get("patient_id")
                    template_id = data.get("template_id")
                    is_custom = 1 if data.get("is_custom") else 0
                    exercise_name = str(data.get("exercise_name", "")).strip()
                    instructions = str(data.get("instructions", "")).strip()
                    precautions = str(data.get("precautions", "")).strip()
                    unit = str(data.get("unit", "reps")).strip()
                    dosage_value = int(data.get("dosage_value", 10) or 10)
                    sets = int(data.get("sets", 3) or 3)
                    daily_frequency = int(data.get("daily_frequency", 1) or 1)
                    start_date = str(data.get("start_date", "")).strip() or today_str()
                    end_date = str(data.get("end_date", "")).strip() or today_str()
                    custom_notes = str(data.get("custom_notes", "")).strip()

                    if not patient_id:
                        return self.send_json(400, {"error": "請選擇指派的病人"})
                    pat = conn.execute(
                        "SELECT id, created_by FROM users WHERE id = ? AND role = 'patient'",
                        (int(patient_id),),
                    ).fetchone()
                    if not pat or (pat["created_by"] != uid and not (is_demo_t and pat["created_by"] is None)):
                        return self.send_json(403, {"error": "只能為自己建立的病人指派任務"})
                    if unit not in ("reps", "seconds"):
                        return self.send_json(400, {"error": "運動單位必須為次數或秒數"})
                    if dosage_value <= 0 or sets <= 0 or daily_frequency <= 0:
                        return self.send_json(400, {"error": "次數／秒數、組數與頻率須大於 0"})

                    if not is_custom and template_id:
                        tpl = conn.execute("SELECT * FROM exercise_templates WHERE id = ?", (int(template_id),)).fetchone()
                        if not tpl:
                            return self.send_json(404, {"error": "找不到指定的運動範本"})
                        exercise_name = exercise_name or tpl["name"]
                        instructions = instructions or tpl["instructions"]
                        precautions = precautions or tpl["precautions"]
                    else:
                        template_id = None
                        is_custom = 1
                        if not exercise_name or not instructions:
                            return self.send_json(400, {"error": "自訂運動請填寫運動名稱與動作說明"})

                    cur = conn.execute(
                        """INSERT INTO assigned_tasks
                           (patient_id, template_id, exercise_name, instructions, precautions, unit, dosage_value, sets, daily_frequency, start_date, end_date, custom_notes, is_custom, created_at)
                           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                        (
                            int(patient_id),
                            int(template_id) if template_id else None,
                            exercise_name,
                            instructions,
                            precautions,
                            unit,
                            dosage_value,
                            sets,
                            daily_frequency,
                            start_date,
                            end_date,
                            custom_notes,
                            is_custom,
                            now_iso(),
                        ),
                    )
                    conn.commit()
                    return self.send_json(201, {"id": cur.lastrowid})

                if path == "/api/therapist/reports/confirm":
                    report_id = data.get("report_id")
                    if not report_id:
                        return self.send_json(400, {"error": "缺少回報 ID"})
                    rep = conn.execute(
                        """SELECT r.id, r.patient_id, u.created_by
                           FROM exercise_reports r
                           JOIN users u ON r.patient_id = u.id
                           WHERE r.id = ?""",
                        (int(report_id),),
                    ).fetchone()
                    if not rep:
                        return self.send_json(404, {"error": "找不到該筆回報"})
                    if rep["created_by"] != uid and not (is_demo_t and rep["created_by"] is None):
                        return self.send_json(403, {"error": "無權確認其他治療師病人的回報"})
                    conn.execute("UPDATE exercise_reports SET therapist_confirmed = 1, updated_at = ? WHERE id = ?", (now_iso(), int(report_id)))
                    st_row = conn.execute("SELECT active_dino_id FROM patient_state WHERE patient_id = ?", (rep["patient_id"],)).fetchone()
                    if st_row and st_row["active_dino_id"]:
                        adjust_dino_stats(conn, rep["patient_id"], st_row["active_dino_id"], d_vitality=10, d_health=12, d_mood=12)
                    conn.commit()
                    return self.send_json(200, {"ok": True})

                return self.send_json(404, {"error": "找不到對應的治療師 API"})
            finally:
                conn.close()

    def handle_patient_post(self, path: str, uid: int, data: dict):
        with DB_LOCK:
            conn = get_conn()
            try:
                u = conn.execute("SELECT role FROM users WHERE id = ?", (uid,)).fetchone()
                if not u or u["role"] != "patient":
                    return self.send_json(403, {"error": "僅限病人帳號操作"})

                ensure_patient_game_records(conn, uid)

                if path == "/api/patient/reports":
                    task_id = data.get("task_id")
                    if not task_id:
                        return self.send_json(400, {"error": "缺少任務編號"})
                    task = conn.execute(
                        "SELECT * FROM assigned_tasks WHERE id = ? AND patient_id = ?",
                        (int(task_id), uid),
                    ).fetchone()
                    if not task:
                        return self.send_json(404, {"error": "找不到屬於您的任務"})

                    status = str(data.get("status", "completed"))
                    if status not in ("completed", "partial", "missed"):
                        return self.send_json(400, {"error": "回報狀態無效"})

                    raw_sets = int(data.get("actual_sets", 0) or 0)
                    actual_sets = max(0, min(raw_sets, int(task["sets"])))
                    if status == "completed":
                        actual_sets = int(task["sets"])
                    elif status == "missed":
                        actual_sets = 0

                    pain_level = max(0, min(10, int(data.get("pain_level", 0) or 0)))
                    has_difficulty = 1 if data.get("has_difficulty") else 0
                    difficulty_note = str(data.get("difficulty_note", "")).strip()
                    notes = str(data.get("notes", "")).strip()
                    video_url = str(data.get("video_url", "")).strip()
                    today = today_str()
                    now = now_iso()

                    existing = conn.execute(
                        "SELECT * FROM exercise_reports WHERE task_id = ? AND patient_id = ? AND report_date = ?",
                        (int(task_id), uid, today),
                    ).fetchone()

                    state_row = conn.execute("SELECT * FROM patient_state WHERE patient_id = ?", (uid,)).fetchone()
                    old_xp = state_row["xp"]
                    old_level = compute_level(old_xp)["level"]

                    xp_gain = 0
                    coins_gain = 0
                    bonus_messages = []

                    if existing is None:
                        if status == "completed":
                            xp_gain += 40
                            coins_gain += 30
                        elif status == "partial":
                            ratio = actual_sets / max(1, int(task["sets"]))
                            xp_gain += max(15, round(30 * ratio))
                            coins_gain += 15
                        else:
                            xp_gain += 5
                            coins_gain += 5

                        if has_difficulty or pain_level >= 4:
                            xp_gain += 10
                            coins_gain += 10
                            bonus_messages.append("主動回報身體感受與困難，獲得誠實守護獎勵 +10 XP / +10 恐龍幣！")

                        conn.execute(
                            """INSERT INTO exercise_reports
                               (task_id, patient_id, report_date, status, actual_sets, pain_level, has_difficulty, difficulty_note, notes, video_url, xp_awarded, coins_awarded, created_at, updated_at)
                               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                            (int(task_id), uid, today, status, actual_sets, pain_level, has_difficulty, difficulty_note, notes, video_url, xp_gain, coins_gain, now, now),
                        )
                    else:
                        final_video = video_url or existing["video_url"]
                        conn.execute(
                            """UPDATE exercise_reports
                               SET status = ?, actual_sets = ?, pain_level = ?, has_difficulty = ?,
                                   difficulty_note = ?, notes = ?, video_url = ?, updated_at = ?
                               WHERE id = ?""",
                            (status, actual_sets, pain_level, has_difficulty, difficulty_note, notes, final_video, now, existing["id"]),
                        )

                    # Safe daily egg incubation (max +1 step per day regardless of volume)
                    incubated_count = 0
                    if status in ("completed", "partial"):
                        incubated_count = advance_daily_incubation(conn, uid, today)
                        if incubated_count > 0:
                            bonus_messages.append(f"今日完成復健，孵蛋箱中的 {incubated_count} 顆恐龍蛋孵化進度 +1！")

                    daily_dates = json.loads(state_row["daily_bonus_dates_json"])
                    if today not in daily_dates:
                        today_tasks = conn.execute(
                            "SELECT id FROM assigned_tasks WHERE patient_id = ? AND start_date <= ? AND end_date >= ?",
                            (uid, today, today),
                        ).fetchall()
                        if today_tasks:
                            done_cnt = conn.execute(
                                "SELECT COUNT(*) AS c FROM exercise_reports WHERE patient_id = ? AND report_date = ? AND status = 'completed'",
                                (uid, today),
                            ).fetchone()["c"]
                            if done_cnt >= len(today_tasks):
                                xp_gain += 30
                                coins_gain += 30
                                daily_dates.append(today)
                                bonus_messages.append("完成今日全部任務！額外獲得 +30 XP / +30 恐龍幣！")

                    iso_year, iso_week, _ = now_taipei().date().isocalendar()
                    week_key = f"{iso_year}-W{iso_week:02d}"
                    weekly_keys = json.loads(state_row["weekly_bonus_weeks_json"])
                    if week_key not in weekly_keys:
                        week_start = (now_taipei().date() - timedelta(days=now_taipei().date().weekday())).isoformat()
                        active_days_cnt = conn.execute(
                            """SELECT COUNT(DISTINCT report_date) AS c FROM exercise_reports
                               WHERE patient_id = ? AND report_date >= ? AND status IN ('completed', 'partial')""",
                            (uid, week_start),
                        ).fetchone()["c"]
                        if active_days_cnt >= 5:
                            xp_gain += 50
                            coins_gain += 50
                            weekly_keys.append(week_key)
                            conn.execute(
                                """INSERT INTO patient_eggs (patient_id, egg_type, incubation_progress, steps_required, hatched, source, created_at)
                                   VALUES (?, 'epic', 0, 2, 0, '一週運動達成獎勵', ?)""",
                                (uid, now),
                            )
                            bonus_messages.append("本週運動達 5 天！獲得 +50 XP、+50 恐龍幣與 1 顆史詩恐龍蛋！")

                    new_xp = old_xp + xp_gain
                    new_coins = state_row["coins"] + coins_gain
                    conn.execute(
                        """UPDATE patient_state
                           SET xp = ?, coins = ?, daily_bonus_dates_json = ?, weekly_bonus_weeks_json = ?
                           WHERE patient_id = ?""",
                        (new_xp, new_coins, json.dumps(daily_dates), json.dumps(weekly_keys), uid),
                    )
                    old_badges = set(json.loads(state_row["badges_json"]))
                    new_badges = evaluate_badges(conn, uid)
                    unlocked_new_badges = [b for b in new_badges if b not in old_badges]

                    active_dino_id = state_row["active_dino_id"] or "D01"
                    dino_lvl_res = {"dino_xp_gain": 0, "dino_leveled_up": False}
                    if status in ("completed", "partial") and existing is None:
                        dino_lvl_res = award_dino_xp(conn, uid, active_dino_id, 15)
                        adjust_dino_stats(conn, uid, active_dino_id, d_vitality=8, d_health=10, d_mood=12)
                        if dino_lvl_res["dino_leveled_up"]:
                            bonus_messages.append(
                                f"🎉 夥伴恐龍升級到 Lv.{dino_lvl_res['new_dino_level']}（{dino_lvl_res['dino_stage']}）！"
                            )

                    conn.commit()
                    new_lvl = compute_level(new_xp)
                    leveled_up = new_lvl["level"] > old_level

                    return self.send_json(
                        200,
                        {
                            "xp_gain": xp_gain,
                            "coins_gain": coins_gain,
                            "leveled_up": leveled_up,
                            "new_level": new_lvl if leveled_up else None,
                            "dino_level_result": dino_lvl_res,
                            "new_badges": unlocked_new_badges,
                            "bonus_messages": bonus_messages,
                            "dashboard": build_patient_dashboard(conn, uid),
                        },
                    )

                if path == "/api/patient/partner/select":
                    dino_id = str(data.get("dino_id", "")).strip()
                    owned = conn.execute(
                        "SELECT 1 FROM patient_dinos WHERE patient_id = ? AND dino_id = ?",
                        (uid, dino_id),
                    ).fetchone()
                    if not owned:
                        return self.send_json(400, {"error": "尚未收集到這隻恐龍喔！請先透過孵化恐龍蛋收集。"})
                    spec = DINO_BY_ID[dino_id]
                    conn.execute(
                        "UPDATE patient_state SET active_dino_id = ?, dino_name = ? WHERE patient_id = ?",
                        (dino_id, spec["name"], uid),
                    )
                    conn.commit()
                    return self.send_json(200, {"dashboard": build_patient_dashboard(conn, uid)})

                if path == "/api/patient/partner/interact":
                    action = str(data.get("action", "pet"))
                    state_row = conn.execute("SELECT * FROM patient_state WHERE patient_id = ?", (uid,)).fetchone()
                    active_id = state_row["active_dino_id"] or "D01"
                    target_dino_id = str(data.get("dino_id") or active_id).strip()
                    spec = DINO_BY_ID.get(target_dino_id, DINO_BY_ID.get(active_id, DINO_DEX[0]))
                    owned_row = conn.execute(
                        "SELECT personality_override FROM patient_dinos WHERE patient_id = ? AND dino_id = ?",
                        (uid, spec["id"]),
                    ).fetchone()
                    pers_id = (owned_row["personality_override"] if owned_row and owned_row["personality_override"] else spec["personality_id"])
                    pers = PERSONALITIES.get(pers_id, PERSONALITIES[spec["personality_id"]])
                    reaction_type = "click_interact"
                    custom_reply = ""
                    aff_gain = 1
                    d_vit, d_hlth, d_mood = 0, 0, 2
                    reward_dino_id = spec["id"] if owned_row else active_id

                    if action == "wake":
                        if not owned_row:
                            return self.send_json(400, {"error": "尚未擁有這隻恐龍喔！"})
                        aff_gain = 2
                        d_vit, d_mood = 6, 6
                        reaction_type = "wake_up"
                        custom_reply = pers["lines"].get("wake_up") or pers["lines"]["daily_greeting"]
                    elif action in ("sleep", "cuddle_plush"):
                        if not owned_row:
                            return self.send_json(400, {"error": "尚未擁有這隻恐龍喔！"})
                        aff_gain = 3
                        d_vit, d_hlth, d_mood = 14, 8, 10
                        reaction_type = "sleep_react" if action == "sleep" else "toy_react"
                        custom_reply = (
                            pers["lines"].get("sleep_react")
                            if action == "sleep"
                            else get_toy_reaction_line(pers_id, "toy_plush", spec["name"])
                        )
                    elif action == "feed":
                        raw_fid = str(data.get("food_id", "food_apple")).strip()
                        food_id = FOOD_LEGACY_MAP.get(raw_fid, raw_fid)
                        food = FOOD_BY_ID.get(food_id, FOOD_CATALOG[0])
                        inv_row = conn.execute(
                            "SELECT qty FROM patient_inventory WHERE patient_id = ? AND item_category = 'food' AND item_id = ?",
                            (uid, food["id"]),
                        ).fetchone()
                        inv_qty = int(inv_row["qty"]) if inv_row else 0
                        if inv_qty > 0:
                            conn.execute(
                                "UPDATE patient_inventory SET qty = qty - 1, updated_at = ? WHERE patient_id = ? AND item_category = 'food' AND item_id = ?",
                                (now_iso(), uid, food["id"]),
                            )
                        elif data.get("quick_buy"):
                            if state_row["coins"] < food["cost"]:
                                return self.send_json(400, {"error": f"恐龍幣不足！「{food['name']}」需要 {food['cost']} 恐龍幣喔！"})
                            conn.execute("UPDATE patient_state SET coins = coins - ? WHERE patient_id = ?", (food["cost"], uid))
                        else:
                            return self.send_json(400, {"error": f"背包內沒有「{food['name']}」了！請先前往恐龍商店購買！", "need_shop": True})
                        reaction_type = "feed_react"
                        is_fav = (food["name"] == spec["fav_food"]) or (food["id"] in pers.get("fav_foods", []))
                        is_disliked = (food["name"] == spec["disliked_food"]) or (food["id"] in pers.get("disliked_foods", []))
                        d_vit = food.get("vitality", 10)
                        d_hlth = food.get("health", 8)
                        d_mood = food.get("mood", 10) + (6 if is_fav else 0)
                        if is_fav:
                            aff_gain = food.get("affection", 4) + 5
                            tpl = pers["lines"].get("feed_fav") or f"哇啊！是我最愛的{{food}}！{pers['lines']['feed_react']}"
                            custom_reply = tpl.format(food=food["name"])
                        elif is_disliked:
                            aff_gain = 1
                            d_mood = max(1, d_mood - 6)
                            tpl = pers["lines"].get("feed_dislike") or "唔……其實我不太喜歡{food}，但還是謝謝你！"
                            custom_reply = tpl.format(food=food["name"])
                        else:
                            aff_gain = food.get("affection", 4)
                            custom_reply = pers["lines"]["feed_react"]
                    elif action == "pet":
                        aff_gain = 2
                        d_mood = 5
                        custom_reply = pers["lines"]["click_interact"]
                    elif action == "greet":
                        aff_gain = 0
                        d_mood = 2
                        reaction_type = "daily_greeting"
                        custom_reply = pers["lines"]["daily_greeting"]

                    adjust_dino_stats(conn, uid, reward_dino_id, d_vitality=d_vit, d_health=d_hlth, d_mood=d_mood, d_affection=aff_gain)
                    base_dxp = 14 if (action == "feed" and aff_gain >= 8) else 10 if action == "feed" else 8 if action in ("wake", "sleep") else 6 if action == "pet" else 0
                    dino_lvl_res = (
                        award_dino_xp(conn, uid, reward_dino_id, base_dxp)
                        if base_dxp > 0
                        else {"dino_xp_gain": 0, "dino_leveled_up": False}
                    )
                    conn.commit()
                    return self.send_json(
                        200,
                        {
                            "reply": custom_reply,
                            "dino_id": spec["id"],
                            "personality": pers,
                            "dino": spec,
                            "reaction_type": reaction_type,
                            "affection_gain": aff_gain,
                            "dino_level_result": dino_lvl_res,
                            "dashboard": build_patient_dashboard(conn, uid),
                        },
                    )

                if path == "/api/patient/mystery/claim":
                    today = today_str()
                    mystery = get_or_create_daily_mystery(conn, uid, today)
                    if mystery["claimed"]:
                        return self.send_json(400, {"error": "今日神秘任務獎勵已經領取過囉！"})
                    if not mystery["can_claim"]:
                        return self.send_json(400, {"error": "請先完成今日復健任務再來領取神秘獎勵！"})

                    m = mystery["mission"]
                    now = now_iso()
                    conn.execute(
                        "UPDATE daily_mystery_progress SET claimed = 1, claimed_at = ? WHERE patient_id = ? AND mission_date = ?",
                        (now, uid, today),
                    )
                    conn.execute(
                        """UPDATE patient_state
                           SET xp = xp + ?, coins = coins + ?, mystery_completed_count = mystery_completed_count + 1
                           WHERE patient_id = ?""",
                        (m["reward_xp"], m["reward_coins"], uid),
                    )
                    egg_meta = EGG_TYPES.get(m["reward_egg"], EGG_TYPES["common"])
                    conn.execute(
                        """INSERT INTO patient_eggs (patient_id, egg_type, incubation_progress, steps_required, hatched, source, created_at)
                           VALUES (?, ?, ?, ?, 0, ?, ?)""",
                        (uid, egg_meta["id"], 1, egg_meta["steps_required"], f"神秘任務：{m['title']}", now),
                    )
                    evaluate_badges(conn, uid)
                    conn.commit()
                    return self.send_json(
                        200,
                        {
                            "mission": m,
                            "egg_meta": egg_meta,
                            "dashboard": build_patient_dashboard(conn, uid),
                        },
                    )

                if path == "/api/patient/eggs/hatch":
                    egg_id = data.get("egg_id")
                    if not egg_id:
                        return self.send_json(400, {"error": "缺少恐龍蛋編號"})
                    egg = conn.execute(
                        "SELECT * FROM patient_eggs WHERE id = ? AND patient_id = ?",
                        (int(egg_id), uid),
                    ).fetchone()
                    if not egg:
                        return self.send_json(404, {"error": "找不到該顆恐龍蛋"})
                    if egg["hatched"]:
                        return self.send_json(400, {"error": "這顆恐龍蛋已經孵化過囉！"})
                    if egg["incubation_progress"] < egg["steps_required"]:
                        return self.send_json(400, {"error": "孵化進度尚未滿喔！完成每日復健即可穩步推進孵化！"})

                    owned_ids = {
                        r["dino_id"]
                        for r in conn.execute("SELECT dino_id FROM patient_dinos WHERE patient_id = ?", (uid,)).fetchall()
                    }
                    rarity = egg["egg_type"]
                    # Prefer uncollected dino matching egg rarity -> uncollected any -> random of rarity
                    candidates = [d for d in DINO_DEX if d["rarity"] == rarity and d["id"] not in owned_ids]
                    if not candidates:
                        candidates = [d for d in DINO_DEX if d["id"] not in owned_ids]
                    if not candidates:
                        candidates = [d for d in DINO_DEX if d["rarity"] == rarity] or DINO_DEX

                    chosen = candidates[secrets.randbelow(len(candidates))]
                    is_new = chosen["id"] not in owned_ids
                    now = now_iso()

                    if is_new:
                        hatched_pers_id = secrets.choice(list(PERSONALITIES.keys()))
                        conn.execute(
                            "INSERT INTO patient_dinos (patient_id, dino_id, affection, collected_at, personality_override) VALUES (?, ?, 30, ?, ?)",
                            (uid, chosen["id"], now, hatched_pers_id),
                        )
                    else:
                        conn.execute(
                            "UPDATE patient_dinos SET affection = affection + 15 WHERE patient_id = ? AND dino_id = ?",
                            (uid, chosen["id"]),
                        )

                    conn.execute(
                        "UPDATE patient_eggs SET hatched = 1, hatched_dino_id = ? WHERE id = ?",
                        (chosen["id"], int(egg_id)),
                    )
                    conn.execute(
                        "UPDATE patient_state SET eggs_hatched_count = eggs_hatched_count + 1 WHERE patient_id = ?",
                        (uid,),
                    )
                    evaluate_badges(conn, uid)
                    conn.commit()
                    return self.send_json(
                        200,
                        {
                            "dino": chosen,
                            "personality": PERSONALITIES[chosen["personality_id"]],
                            "egg_meta": EGG_TYPES.get(egg["egg_type"], EGG_TYPES["common"]),
                            "is_new": is_new,
                            "dashboard": build_patient_dashboard(conn, uid),
                        },
                    )

                if path == "/api/patient/island/buy":
                    item_id = str(data.get("item_id", "")).strip()
                    item = next((i for i in ISLAND_CATALOG if i["id"] == item_id), None)
                    if not item:
                        return self.send_json(404, {"error": "找不到該島嶼設施"})
                    state_row = conn.execute("SELECT * FROM patient_state WHERE patient_id = ?", (uid,)).fetchone()
                    unlocked = json.loads(state_row["unlocked_items_json"] or "[]")
                    if item_id in unlocked:
                        return self.send_json(400, {"error": "這個島嶼設施已經建造好囉！"})
                    if state_row["coins"] < item["cost"]:
                        return self.send_json(400, {"error": f"恐龍幣不足（需要 {item['cost']} 枚）"})
                    unlocked.append(item_id)
                    conn.execute(
                        "UPDATE patient_state SET coins = coins - ?, unlocked_items_json = ? WHERE patient_id = ?",
                        (item["cost"], json.dumps(unlocked), uid),
                    )
                    conn.commit()
                    return self.send_json(200, {"item": item, "dashboard": build_patient_dashboard(conn, uid)})

                if path == "/api/patient/island/layout":
                    state_row = conn.execute("SELECT * FROM patient_state WHERE patient_id = ?", (uid,)).fetchone()
                    if data.get("reset"):
                        layout = {}
                    else:
                        item_id = str(data.get("item_id", "")).strip()
                        valid_ids = {i["id"] for i in ISLAND_CATALOG}
                        if item_id not in valid_ids:
                            return self.send_json(400, {"error": "無效的島嶼裝飾品項"})
                        layout = json.loads(state_row["island_layout_json"] or "{}") if state_row else {}
                        cur_entry = layout.get(item_id) or {}
                        if "hidden" in data:
                            cur_entry["hidden"] = bool(data["hidden"])
                        if "x" in data and "y" in data:
                            cur_entry["x"] = max(75, min(645, round(float(data["x"]), 1)))
                            cur_entry["y"] = max(105, min(365, round(float(data["y"]), 1)))
                            cur_entry["hidden"] = False
                        layout[item_id] = cur_entry
                    conn.execute(
                        "UPDATE patient_state SET island_layout_json = ? WHERE patient_id = ?",
                        (json.dumps(layout), uid),
                    )
                    conn.commit()
                    return self.send_json(200, {"island_layout": layout, "dashboard": build_patient_dashboard(conn, uid)})

                if path == "/api/patient/toys/buy":
                    toy_id = str(data.get("toy_id", "")).strip()
                    toy = TOY_BY_ID.get(toy_id)
                    if not toy:
                        return self.send_json(404, {"error": "找不到該玩具"})
                    state_row = conn.execute("SELECT * FROM patient_state WHERE patient_id = ?", (uid,)).fetchone()
                    unlocked_toys = json.loads(state_row["unlocked_toys_json"] or '["toy_ball"]')
                    if toy_id in unlocked_toys:
                        return self.send_json(400, {"error": "已經擁有這個玩具囉！"})
                    if state_row["coins"] < toy["cost"]:
                        return self.send_json(400, {"error": f"恐龍幣不足（需要 {toy['cost']} 枚）"})
                    unlocked_toys.append(toy_id)
                    conn.execute(
                        "UPDATE patient_state SET coins = coins - ?, unlocked_toys_json = ? WHERE patient_id = ?",
                        (toy["cost"], json.dumps(unlocked_toys), uid),
                    )
                    conn.execute(
                        "INSERT INTO patient_inventory (patient_id, item_category, item_id, qty, updated_at) VALUES (?, 'toy', ?, 1, ?) ON CONFLICT(patient_id, item_category, item_id) DO UPDATE SET qty = 1, updated_at = excluded.updated_at",
                        (uid, toy_id, now_iso()),
                    )
                    conn.commit()
                    return self.send_json(200, {"toy": toy, "dashboard": build_patient_dashboard(conn, uid)})

                if path == "/api/patient/toys/play":
                    toy_id = str(data.get("toy_id", "")).strip()
                    toy = TOY_BY_ID.get(toy_id)
                    if not toy:
                        return self.send_json(404, {"error": "找不到該玩具"})
                    state_row = conn.execute("SELECT * FROM patient_state WHERE patient_id = ?", (uid,)).fetchone()
                    unlocked_toys = json.loads(state_row["unlocked_toys_json"] or '["toy_ball"]')
                    if toy_id not in unlocked_toys:
                        return self.send_json(400, {"error": "尚未購買此玩具，請先到恐龍商店購買！"})
                    active_id = state_row["active_dino_id"] or "D01"
                    spec = DINO_BY_ID.get(active_id, DINO_DEX[0])
                    owned_r = conn.execute(
                        "SELECT personality_override FROM patient_dinos WHERE patient_id = ? AND dino_id = ?",
                        (uid, active_id),
                    ).fetchone()
                    pers_id = (owned_r["personality_override"] if owned_r and owned_r["personality_override"] else spec["personality_id"])
                    pers = PERSONALITIES.get(pers_id, PERSONALITIES[spec["personality_id"]])
                    is_fav_toy = (toy["name"] == spec.get("fav_toy")) or (toy["id"] in pers.get("fav_toys", []))

                    aff_gain = toy["affection"] + (3 if is_fav_toy else 0)
                    mood_gain = toy.get("mood", 10) + (5 if is_fav_toy else 0)
                    vit_delta = -1
                    golden_pops = max(0, min(3, int(data.get("golden_pops", 0) or 0)))
                    if golden_pops > 0:
                        conn.execute("UPDATE patient_state SET coins = coins + ? WHERE patient_id = ?", (golden_pops, uid))
                    adjust_dino_stats(conn, uid, active_id, d_vitality=vit_delta, d_health=2, d_mood=mood_gain, d_affection=aff_gain)
                    dino_lvl_res = award_dino_xp(conn, uid, active_id, toy["affection"] * 2 + golden_pops * 2)
                    conn.commit()
                    custom_reply = get_toy_reaction_line(
                        pers_id,
                        toy_id,
                        spec["name"],
                        last_line=str(data.get("last_reply") or ""),
                    )
                    return self.send_json(
                        200,
                        {
                            "toy": toy,
                            "affection_gain": aff_gain,
                            "mood_gain": mood_gain,
                            "golden_coins": golden_pops,
                            "dino_level_result": dino_lvl_res,
                            "reply": custom_reply,
                            "dashboard": build_patient_dashboard(conn, uid),
                        },
                    )

                if path == "/api/patient/shop/buy":
                    category = str(data.get("category", "")).strip()
                    item_id = str(data.get("item_id", "")).strip()
                    qty = max(1, min(20, int(data.get("qty", 1) or 1)))
                    state_row = conn.execute("SELECT * FROM patient_state WHERE patient_id = ?", (uid,)).fetchone()
                    now = now_iso()

                    if category == "food":
                        item = FOOD_BY_ID.get(FOOD_LEGACY_MAP.get(item_id, item_id))
                        if not item:
                            return self.send_json(404, {"error": "找不到該食物商品"})
                        total_cost = item["cost"] * qty
                        if state_row["coins"] < total_cost:
                            return self.send_json(400, {"error": f"恐龍幣不足！需要 {total_cost} 枚恐龍幣，再做些復健或神秘任務賺取吧！"})
                        conn.execute("UPDATE patient_state SET coins = coins - ? WHERE patient_id = ?", (total_cost, uid))
                        conn.execute(
                            "INSERT INTO patient_inventory (patient_id, item_category, item_id, qty, updated_at) VALUES (?, 'food', ?, ?, ?) ON CONFLICT(patient_id, item_category, item_id) DO UPDATE SET qty = qty + ?, updated_at = excluded.updated_at",
                            (uid, item["id"], qty, now, qty),
                        )
                        conn.commit()
                        return self.send_json(200, {"item": item, "category": "food", "qty": qty, "dashboard": build_patient_dashboard(conn, uid)})

                    if category == "care":
                        item = CARE_BY_ID.get(item_id)
                        if not item:
                            return self.send_json(404, {"error": "找不到該照護道具"})
                        total_cost = item["cost"] * qty
                        if state_row["coins"] < total_cost:
                            return self.send_json(400, {"error": f"恐龍幣不足！需要 {total_cost} 枚恐龍幣"})
                        conn.execute("UPDATE patient_state SET coins = coins - ? WHERE patient_id = ?", (total_cost, uid))
                        conn.execute(
                            "INSERT INTO patient_inventory (patient_id, item_category, item_id, qty, updated_at) VALUES (?, 'care', ?, ?, ?) ON CONFLICT(patient_id, item_category, item_id) DO UPDATE SET qty = qty + ?, updated_at = excluded.updated_at",
                            (uid, item["id"], qty, now, qty),
                        )
                        conn.commit()
                        return self.send_json(200, {"item": item, "category": "care", "qty": qty, "dashboard": build_patient_dashboard(conn, uid)})

                    if category == "toy":
                        item = TOY_BY_ID.get(item_id)
                        if not item:
                            return self.send_json(404, {"error": "找不到該玩具"})
                        unlocked_toys = json.loads(state_row["unlocked_toys_json"] or '["toy_ball"]')
                        if item_id in unlocked_toys:
                            return self.send_json(400, {"error": "已經購買過這個玩具囉，直接去遊戲室玩吧！"})
                        if state_row["coins"] < item["cost"]:
                            return self.send_json(400, {"error": f"恐龍幣不足！需要 {item['cost']} 枚恐龍幣"})
                        unlocked_toys.append(item_id)
                        conn.execute(
                            "UPDATE patient_state SET coins = coins - ?, unlocked_toys_json = ? WHERE patient_id = ?",
                            (item["cost"], json.dumps(unlocked_toys), uid),
                        )
                        conn.execute(
                            "INSERT INTO patient_inventory (patient_id, item_category, item_id, qty, updated_at) VALUES (?, 'toy', ?, 1, ?) ON CONFLICT(patient_id, item_category, item_id) DO UPDATE SET qty = 1, updated_at = excluded.updated_at",
                            (uid, item_id, now),
                        )
                        conn.commit()
                        return self.send_json(200, {"item": item, "category": "toy", "qty": 1, "dashboard": build_patient_dashboard(conn, uid)})

                    if category == "furniture":
                        item = FURNITURE_BY_ID.get(item_id)
                        if not item:
                            return self.send_json(404, {"error": "找不到該家具"})
                        existing_f = conn.execute(
                            "SELECT qty FROM patient_inventory WHERE patient_id = ? AND item_category = 'furniture' AND item_id = ?",
                            (uid, item_id),
                        ).fetchone()
                        if existing_f and existing_f["qty"] > 0:
                            return self.send_json(400, {"error": "已經擁有這件家具囉，快去「家具裝潢」擺放吧！"})
                        if state_row["coins"] < item["cost"]:
                            return self.send_json(400, {"error": f"恐龍幣不足！需要 {item['cost']} 枚恐龍幣"})
                        conn.execute("UPDATE patient_state SET coins = coins - ? WHERE patient_id = ?", (item["cost"], uid))
                        conn.execute(
                            "INSERT INTO patient_inventory (patient_id, item_category, item_id, qty, updated_at) VALUES (?, 'furniture', ?, 1, ?) ON CONFLICT(patient_id, item_category, item_id) DO UPDATE SET qty = 1, updated_at = excluded.updated_at",
                            (uid, item_id, now),
                        )
                        conn.commit()
                        return self.send_json(200, {"item": item, "category": "furniture", "qty": 1, "dashboard": build_patient_dashboard(conn, uid)})

                    return self.send_json(400, {"error": "未知的商品分類"})

                if path == "/api/patient/decor/save":
                    state_row = conn.execute("SELECT active_dino_id FROM patient_state WHERE patient_id = ?", (uid,)).fetchone()
                    dino_id = str(data.get("dino_id") or state_row["active_dino_id"] or "D01").strip()
                    owned_d = conn.execute(
                        "SELECT 1 FROM patient_dinos WHERE patient_id = ? AND dino_id = ?",
                        (uid, dino_id),
                    ).fetchone()
                    if not owned_d:
                        return self.send_json(400, {"error": "尚未擁有這隻恐龍喔！"})
                    bed_id = str(data.get("bed_id", "bed_classic"))
                    rug_id = str(data.get("rug_id", "rug_pastel"))
                    wall_id = str(data.get("wall_id", "wall_warm"))
                    curtain_id = str(data.get("curtain_id", "curtain_cream"))
                    decor_id = str(data.get("decor_id", "decor_lamp"))
                    placed_toys = [tid for tid in (data.get("placed_toys") or []) if tid in VALID_TOY_IDS] or ["toy_ball"]

                    owned_furn = {
                        r["item_id"]
                        for r in conn.execute(
                            "SELECT item_id FROM patient_inventory WHERE patient_id = ? AND item_category = 'furniture' AND qty > 0",
                            (uid,),
                        ).fetchall()
                    }
                    for fid in (bed_id, rug_id, wall_id, curtain_id, decor_id):
                        if fid not in FURNITURE_BY_ID or (not FURNITURE_BY_ID[fid].get("starter") and fid not in owned_furn):
                            return self.send_json(400, {"error": f"尚未購買或無此家具：{fid}"})

                    conn.execute(
                        """INSERT INTO dino_room_layouts (patient_id, dino_id, bed_id, rug_id, wall_id, curtain_id, decor_id, placed_toys_json, updated_at)
                           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                           ON CONFLICT(patient_id, dino_id) DO UPDATE SET
                             bed_id = excluded.bed_id,
                             rug_id = excluded.rug_id,
                             wall_id = excluded.wall_id,
                             curtain_id = excluded.curtain_id,
                             decor_id = excluded.decor_id,
                             placed_toys_json = excluded.placed_toys_json,
                             updated_at = excluded.updated_at""",
                        (uid, dino_id, bed_id, rug_id, wall_id, curtain_id, decor_id, json.dumps(placed_toys[:4]), now_iso()),
                    )
                    adjust_dino_stats(conn, uid, dino_id, d_mood=8, d_affection=3)
                    conn.commit()
                    return self.send_json(200, {"ok": True, "dashboard": build_patient_dashboard(conn, uid)})

                if path == "/api/patient/health/use":
                    mode = str(data.get("mode", "free_rest")).strip()
                    state_row = conn.execute("SELECT * FROM patient_state WHERE patient_id = ?", (uid,)).fetchone()
                    dino_id = str(data.get("dino_id") or state_row["active_dino_id"] or "D01").strip()
                    owned_d = conn.execute(
                        "SELECT last_free_rest_date FROM patient_dinos WHERE patient_id = ? AND dino_id = ?",
                        (uid, dino_id),
                    ).fetchone()
                    if not owned_d:
                        return self.send_json(400, {"error": "尚未擁有該恐龍喔！"})
                    today = today_str()

                    if mode == "free_rest":
                        if (owned_d["last_free_rest_date"] or "") == today:
                            return self.send_json(400, {"error": "今天已經在休息病房做過免費深度休息囉，也可到臥室或餐廳免費照護！"})
                        conn.execute(
                            "UPDATE patient_dinos SET last_free_rest_date = ? WHERE patient_id = ? AND dino_id = ?",
                            (today, uid, dino_id),
                        )
                        stats = adjust_dino_stats(conn, uid, dino_id, d_vitality=18, d_health=15, d_mood=15, d_affection=3)
                        conn.commit()
                        return self.send_json(200, {"message": "在溫暖休息病房好好睡了一覺，活力、健康與心情都恢復囉！", "stats": stats, "dashboard": build_patient_dashboard(conn, uid)})

                    if mode == "daily_care":
                        if (state_row["daily_care_date"] or "") == today:
                            return self.send_json(400, {"error": "今天的免費日常照護互動已完成過囉！"})
                        conn.execute("UPDATE patient_state SET daily_care_date = ? WHERE patient_id = ?", (today, uid))
                        stats = adjust_dino_stats(conn, uid, dino_id, d_vitality=15, d_health=15, d_mood=15, d_affection=4)
                        conn.commit()
                        return self.send_json(200, {"message": "完成今日免費梳毛按摩照護，恐龍感到超安心！", "stats": stats, "dashboard": build_patient_dashboard(conn, uid)})

                    if mode == "care_item":
                        care_id = str(data.get("care_id", "")).strip()
                        item = CARE_BY_ID.get(care_id)
                        if not item:
                            return self.send_json(404, {"error": "找不到該照護道具"})
                        inv_row = conn.execute(
                            "SELECT qty FROM patient_inventory WHERE patient_id = ? AND item_category = 'care' AND item_id = ?",
                            (uid, care_id),
                        ).fetchone()
                        if not inv_row or inv_row["qty"] <= 0:
                            return self.send_json(400, {"error": f"背包內沒有「{item['name']}」，請先在道具櫃台購買！"})
                        conn.execute(
                            "UPDATE patient_inventory SET qty = qty - 1, updated_at = ? WHERE patient_id = ? AND item_category = 'care' AND item_id = ?",
                            (now_iso(), uid, care_id),
                        )
                        stats = adjust_dino_stats(
                            conn, uid, dino_id,
                            d_vitality=item["vitality"], d_health=item["health"], d_mood=item["mood"], d_affection=3,
                        )
                        conn.commit()
                        return self.send_json(200, {"message": f"使用了「{item['name']}」，恐龍元氣大幅恢復！", "stats": stats, "dashboard": build_patient_dashboard(conn, uid)})

                    return self.send_json(400, {"error": "不支援的照護方式"})

                if path == "/api/patient/health/pause":
                    paused = 1 if data.get("paused", True) else 0
                    conn.execute("UPDATE patient_state SET rehab_paused_care = ? WHERE patient_id = ?", (paused, uid))
                    conn.commit()
                    return self.send_json(200, {"rehab_paused_care": bool(paused), "dashboard": build_patient_dashboard(conn, uid)})

                if path == "/api/patient/bubble-mode":
                    mode_id = str(data.get("mode", "free")).strip()
                    valid_ids = {m["id"] for m in BUBBLE_REHAB_MODES}
                    if mode_id not in valid_ids:
                        mode_id = "free"
                    conn.execute("UPDATE patient_state SET bubble_rehab_mode = ? WHERE patient_id = ?", (mode_id, uid))
                    conn.commit()
                    return self.send_json(200, {"bubble_rehab_mode": mode_id, "dashboard": build_patient_dashboard(conn, uid)})

                return self.send_json(404, {"error": "找不到對應的病人 API"})
            finally:
                conn.close()

    def handle_tts(self, query: dict):
        text = query.get("text", [""])[0].strip()
        pers_id = query.get("personality", ["gentle"])[0].strip()
        if not text or len(text) > 300:
            return self.send_json(400, {"error": "語音文字長度無效"})

        pers = PERSONALITIES.get(pers_id, PERSONALITIES["gentle"])
        vcfg = pers.get("voice", {})
        voice_name = vcfg.get("neural", "zh-TW-HsiaoChenNeural")
        rate = vcfg.get("tts_rate", "+0%")
        pitch = vcfg.get("tts_pitch", "+0Hz")

        key = hashlib.sha256(f"{voice_name}|{rate}|{pitch}|{text}".encode("utf-8")).hexdigest()
        os.makedirs(TTS_CACHE_DIR, exist_ok=True)
        cache_mp3 = os.path.join(TTS_CACHE_DIR, f"{key}.mp3")
        cache_m4a = os.path.join(TTS_CACHE_DIR, f"{key}.m4a")

        if not os.path.isfile(cache_mp3) and not os.path.isfile(cache_m4a):
            generated = False
            if edge_tts is not None:
                attempts = [
                    (voice_name, rate, pitch),
                    ("zh-TW-HsiaoChenNeural", "+0%", "+0Hz"),
                ]
                for vn, rt, pt in attempts:
                    tmp_path = cache_mp3 + ".tmp"
                    try:
                        async def _gen(v_n=vn, r_t=rt, p_t=pt):
                            comm = edge_tts.Communicate(text, v_n, rate=r_t, pitch=p_t)
                            await comm.save(tmp_path)
                        asyncio.run(_gen())
                        if os.path.isfile(tmp_path) and os.path.getsize(tmp_path) > 0:
                            os.replace(tmp_path, cache_mp3)
                            generated = True
                            break
                    except Exception:
                        if os.path.exists(tmp_path):
                            os.remove(tmp_path)

            if not generated and shutil.which("say"):
                tmp_m4a = cache_m4a + ".tmp"
                try:
                    subprocess.run(
                        ["say", "-v", "Meijia", "-o", tmp_m4a, "--data-format=aac", text],
                        check=True,
                        timeout=15,
                    )
                    if os.path.isfile(tmp_m4a) and os.path.getsize(tmp_m4a) > 0:
                        os.replace(tmp_m4a, cache_m4a)
                        generated = True
                except Exception:
                    if os.path.exists(tmp_m4a):
                        os.remove(tmp_m4a)

            if not generated:
                return self.send_json(503, {"error": "中文語音合成暫時不可用"})

        target_path = cache_mp3 if os.path.isfile(cache_mp3) else cache_m4a
        ctype = "audio/mpeg" if target_path.endswith(".mp3") else "audio/mp4"
        with open(target_path, "rb") as f:
            audio_bytes = f.read()
        self.send_response(HTTPStatus.OK)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(audio_bytes)))
        self.send_header("Cache-Control", "public, max-age=86400")
        self.end_headers()
        self.wfile.write(audio_bytes)

    def handle_video_upload(self):
        uid = self.get_current_user_id()
        if not uid:
            return self.send_json(401, {"error": "請先登入再上傳影片"})
        length = int(self.headers.get("Content-Length", "0"))
        if length <= 0:
            return self.send_json(400, {"error": "未收到影片內容"})
        if length > MAX_UPLOAD_BYTES:
            return self.send_json(413, {"error": "影片檔案過大，請控制在 50MB 以內"})

        orig_name = urllib.parse.unquote(self.headers.get("X-Filename", "exercise.mp4"))
        ext = os.path.splitext(orig_name)[1].lower()
        if ext not in (".mp4", ".webm", ".mov", ".m4v", ".ogg"):
            ctype = self.headers.get("Content-Type", "").lower()
            if "webm" in ctype:
                ext = ".webm"
            elif "quicktime" in ctype:
                ext = ".mov"
            else:
                ext = ".mp4"

        safe_name = f"u{uid}_{int(time.time())}_{secrets.token_hex(4)}{ext}"
        os.makedirs(UPLOAD_DIR, exist_ok=True)
        dest_path = os.path.join(UPLOAD_DIR, safe_name)

        remaining = length
        with open(dest_path, "wb") as f:
            while remaining > 0:
                chunk = self.rfile.read(min(65536, remaining))
                if not chunk:
                    break
                f.write(chunk)
                remaining -= len(chunk)

        return self.send_json(201, {"video_url": f"/uploads/{safe_name}", "filename": safe_name})

    def serve_upload_file(self, rel_name: str):
        safe_name = os.path.basename(rel_name)
        if not re.match(r"^[A-Za-z0-9._-]+$", safe_name):
            self.send_error(HTTPStatus.BAD_REQUEST)
            return
        file_path = os.path.join(UPLOAD_DIR, safe_name)
        if not os.path.isfile(file_path):
            self.send_error(HTTPStatus.NOT_FOUND)
            return

        file_size = os.path.getsize(file_path)
        ctype, _ = mimetypes.guess_type(file_path)
        if not ctype:
            ctype = "video/mp4"

        range_header = self.headers.get("Range")
        if range_header:
            m = re.match(r"bytes=(\d+)-(\d*)", range_header)
            if m:
                start = int(m.group(1))
                end = int(m.group(2)) if m.group(2) else file_size - 1
                end = min(end, file_size - 1)
                if start <= end and start < file_size:
                    length = end - start + 1
                    self.send_response(HTTPStatus.PARTIAL_CONTENT)
                    self.send_header("Content-Type", ctype)
                    self.send_header("Accept-Ranges", "bytes")
                    self.send_header("Content-Range", f"bytes {start}-{end}/{file_size}")
                    self.send_header("Content-Length", str(length))
                    self.end_headers()
                    with open(file_path, "rb") as f:
                        f.seek(start)
                        self.wfile.write(f.read(length))
                    return

        self.send_response(HTTPStatus.OK)
        self.send_header("Content-Type", ctype)
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Content-Length", str(file_size))
        self.end_headers()
        with open(file_path, "rb") as f:
            while True:
                buf = f.read(65536)
                if not buf:
                    break
                self.wfile.write(buf)

    def serve_static(self, path: str):
        if path == "/" or path == "":
            path = "/index.html"
        rel = os.path.normpath(path.lstrip("/"))
        if rel.startswith(".."):
            self.send_error(HTTPStatus.FORBIDDEN)
            return
        target = os.path.join(PUBLIC_DIR, rel)
        if not os.path.isfile(target):
            target = os.path.join(PUBLIC_DIR, "index.html")
        ctype, _ = mimetypes.guess_type(target)
        if not ctype:
            ctype = "application/octet-stream"
        if ctype.startswith("text/") or ctype in ("application/javascript", "application/json"):
            ctype = f"{ctype}; charset=utf-8"

        with open(target, "rb") as f:
            content = f.read()
        self.send_response(HTTPStatus.OK)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(content)))
        self.send_header("Cache-Control", "no-cache")
        self.end_headers()
        self.wfile.write(content)


def main():
    init_db()
    seed_demo_data()
    port = int(os.environ.get("PORT", 8080))
    host = "0.0.0.0"
    server = ThreadingHTTPServer((host, port), RehabHandler)
    print(f"DINOWORLD 4.0 server listening on http://{host}:{port} (DATA_DIR={DATA_DIR})", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down server...", flush=True)
        server.server_close()


if __name__ == "__main__":
    main()
