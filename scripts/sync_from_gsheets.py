import argparse
import json
import os
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CONFIG_PATH = ROOT / "scripts" / "gsheets_config.json"
SOURCE_DIR = ROOT / "functions" / "_data" / "source"
DIFFICULTY_ALIASES = {"실무": "실전", "입문": "기본"}


def parse_bool(value, default=True):
    if value is None:
        return default
    if isinstance(value, bool):
        return value
    s = str(value).strip().upper()
    if s in ("",):
        return default
    if s in ("FALSE", "0", "N", "NO", "숨김", "비활성"):
        return False
    if s in ("TRUE", "1", "Y", "YES", "노출", "활성"):
        return True
    raise ValueError(f"Invalid boolean value: {value!r} (expected TRUE/FALSE)")


def parse_is_free_override(value):
    if value is None:
        return None
    if isinstance(value, bool):
        return value
    s = str(value).strip().upper()
    if s in ("", "AUTO", "자동"):
        return None
    if s in ("TRUE", "1", "Y", "YES", "FREE", "무료"):
        return True
    if s in ("FALSE", "0", "N", "NO", "PAID", "LOCK", "유료"):
        return False
    raise ValueError(f"Invalid isFree value: {value!r} (expected AUTO/TRUE/FALSE)")


def parse_id(raw_id, tab_type):
    s = str(raw_id if raw_id is not None else "").strip()
    if not s:
        return ""
    if tab_type == "technical" and s.isdigit():
        return int(s)
    return s


def parse_minutes(val):
    if val is None:
        return None
    s = str(val).strip()
    if not s:
        return None
    try:
        f = float(s)
        return int(f) if f.is_integer() else f
    except ValueError:
        return None


def parse_keywords(val):
    if val is None:
        return []
    if isinstance(val, list):
        return [str(k).strip() for k in val if str(k).strip()]
    return [part.strip() for part in str(val).split(",") if part.strip()]


def extract_rows_from_payload(payload):
    if isinstance(payload, list):
        return payload
    if isinstance(payload, dict):
        for key in ("values", "rows", "data"):
            if isinstance(payload.get(key), list):
                return payload[key]
    raise ValueError(f"Unexpected JSON structure from gsheets read: {type(payload).__name__}")


def read_tab_rows(spreadsheet_id, sheet_name, role_id, from_json_dir=None):
    if from_json_dir is not None:
        json_path = Path(from_json_dir) / f"{role_id}.json"
        if not json_path.exists():
            raise FileNotFoundError(f"Missing exported sheet JSON: {json_path}")
        raw_text = json_path.read_text(encoding="utf-8-sig")
        payload = json.loads(raw_text)
        return extract_rows_from_payload(payload)

    rng = f"{sheet_name}!A1:K1000"
    proc = subprocess.run(
        ["gsheets", "readonly", "read", spreadsheet_id, rng, "--json"],
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
    )
    if proc.returncode != 0:
        raise RuntimeError(
            f"gsheets read failed for tab '{sheet_name}' (rc={proc.returncode}):\n"
            f"{proc.stderr.strip() or proc.stdout.strip()}"
        )
    payload = json.loads(proc.stdout)
    return extract_rows_from_payload(payload)


def rows_to_records(role_id, tab_cfg, rows):
    if not rows or len(rows) < 2:
        raise ValueError(f"[{role_id}] Tab '{tab_cfg['sheetName']}' has no data rows (aborting to protect source JSON).")

    headers = [str(h or "").strip() for h in rows[0]]
    required = {"id", "question"}
    missing = required - set(headers)
    if missing:
        raise ValueError(f"[{role_id}] Missing required header columns: {sorted(missing)} (found: {headers})")

    tab_type = tab_cfg.get("type", "technical")
    job_role = tab_cfg.get("jobRole", role_id)
    records = []
    seen_ids = set()

    for row_idx, raw_row in enumerate(rows[1:], start=2):
        # Skip fully empty rows
        if not raw_row or all(str(c if c is not None else "").strip() == "" for c in raw_row):
            continue

        row_map = {}
        for col_idx, header in enumerate(headers):
            if not header:
                continue
            row_map[header] = raw_row[col_idx] if col_idx < len(raw_row) else ""

        qid = parse_id(row_map.get("id"), tab_type)
        question = str(row_map.get("question") or "").strip()
        if qid == "" or not question:
            raise ValueError(f"[{role_id}] Row {row_idx} is missing required 'id' or 'question'.")
        if str(qid) in seen_ids:
            raise ValueError(f"[{role_id}] Duplicate id '{qid}' found at row {row_idx}.")
        seen_ids.add(str(qid))

        active = parse_bool(row_map.get("active"), default=True)
        is_free_override = parse_is_free_override(row_map.get("isFree"))
        difficulty = str(row_map.get("difficulty") or "").strip()
        difficulty = DIFFICULTY_ALIASES.get(difficulty, difficulty)
        category = str(row_map.get("category") or "").strip()
        keywords = parse_keywords(row_map.get("keywords"))
        short_answer = str(row_map.get("shortAnswer") or "").strip()
        group = str(row_map.get("group") or "other").strip() or "other"
        est_minutes = parse_minutes(row_map.get("estimatedAnswerMinutes"))

        if tab_type == "personality":
            recommended = str(row_map.get("recommendedAnswer") or row_map.get("answer") or "").strip()
            avoid = str(row_map.get("avoidAnswer") or "").strip()
            record = {
                "active": active,
                "answer": recommended,
                "avoidAnswer": avoid,
                "category": category,
                "difficulty": difficulty,
                "estimatedAnswerMinutes": est_minutes,
                "group": group,
                "id": str(qid),
                "jobRole": job_role,
                "keywords": keywords,
                "question": question,
                "questionType": "personality",
                "recommendedAnswer": recommended,
                "shortAnswer": short_answer,
            }
        else:
            full_answer = str(row_map.get("answer") or "").strip()
            record = {
                "active": active,
                "answer": full_answer,
                "category": category,
                "difficulty": difficulty,
                "estimatedAnswerMinutes": est_minutes,
                "group": group,
                "id": qid,
                "jobRole": job_role,
                "keywords": keywords,
                "question": question,
                "shortAnswer": short_answer,
            }

        if is_free_override is not None:
            record["isFreeOverride"] = is_free_override

        records.append(record)

    if not records:
        raise ValueError(f"[{role_id}] No valid rows parsed from tab '{tab_cfg['sheetName']}'.")

    return records


def run_downstream_builds():
    for script_name in ("build_question_bundles.py", "build_seo_pages.py"):
        script_path = ROOT / "scripts" / script_name
        print(f"\n==> Running {script_name} ...")
        proc = subprocess.run([sys.executable, "-B", str(script_path)], cwd=str(ROOT))
        if proc.returncode != 0:
            raise RuntimeError(f"{script_name} failed with exit code {proc.returncode}")


def main():
    parser = argparse.ArgumentParser(description="Sync 반면뿌 Q&A source JSONs from Google Sheets master.")
    parser.add_argument("--spreadsheet-id", default=None, help="Override spreadsheet ID from scripts/gsheets_config.json")
    parser.add_argument("--from-json-dir", default=None, help="Read pre-exported <role_id>.json files instead of invoking gsheets CLI")
    parser.add_argument("--dry-run", action="store_true", help="Validate and print summary without writing any files")
    parser.add_argument("--source-only", action="store_true", help="Write functions/_data/source/*.json only (skip bundle & SEO builds)")
    args = parser.parse_args()

    config = json.loads(CONFIG_PATH.read_text(encoding="utf-8"))
    spreadsheet_id = args.spreadsheet_id or os.environ.get("BANMYEONPPU_GSHEET_ID") or config["spreadsheetId"]
    tabs = config["tabs"]

    parsed_by_role = {}
    print(f"Spreadsheet ID: {spreadsheet_id}")
    if args.from_json_dir:
        print(f"Mode: reading pre-exported JSONs from {args.from_json_dir}")

    for role_id, tab_cfg in tabs.items():
        rows = read_tab_rows(spreadsheet_id, tab_cfg["sheetName"], role_id, from_json_dir=args.from_json_dir)
        records = rows_to_records(role_id, tab_cfg, rows)
        parsed_by_role[role_id] = (tab_cfg, records)
        active_count = sum(1 for r in records if r.get("active", True) and r.get("difficulty") != "지엽")
        forced_free = sum(1 for r in records if r.get("isFreeOverride") is True)
        forced_paid = sum(1 for r in records if r.get("isFreeOverride") is False)
        print(
            f"  [OK] {role_id:<12} ({tab_cfg['sheetName']}): total={len(records)}, "
            f"active={active_count}, free_override={forced_free}, paid_override={forced_paid}"
        )

    if args.dry_run:
        print("\nDry run complete. No files were modified.")
        return

    SOURCE_DIR.mkdir(parents=True, exist_ok=True)
    for role_id, (tab_cfg, records) in parsed_by_role.items():
        out_path = SOURCE_DIR / tab_cfg["sourceFile"]
        out_path.write_text(
            json.dumps(records, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
            newline="\n",
        )
        print(f"Wrote {out_path.relative_to(ROOT)} ({len(records)} records)")

    if not args.source_only:
        run_downstream_builds()

    print("\nGoogle Sheets sync complete.")


if __name__ == "__main__":
    main()
