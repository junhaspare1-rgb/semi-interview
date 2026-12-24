import json
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE_DIR = ROOT / "functions" / "_data" / "source"
PUBLIC_DATA_DIR = ROOT / "data"
PREMIUM_MODULE_PATH = ROOT / "functions" / "_data" / "premium-answers.js"

ROLE_FILES = {
    "process": {
        "source": SOURCE_DIR / "process-questions.json",
        "public_js": PUBLIC_DATA_DIR / "process-questions.js",
        "window_var": "BANMYEONPPU_PROCESS_QUESTIONS",
        "target_free_ratio": 0.35,
    },
    "package-test": {
        "source": SOURCE_DIR / "package-test-questions.json",
        "public_js": PUBLIC_DATA_DIR / "package-test-questions.js",
        "window_var": "BANMYEONPPU_PACKAGE_TEST_QUESTIONS",
        "target_free_ratio": 0.35,
    },
    "device": {
        "source": SOURCE_DIR / "device-questions.json",
        "public_js": PUBLIC_DATA_DIR / "semiconductor-element-questions.js",
        "window_var": "BANMYEONPPU_DEVICE_QUESTIONS",
        "target_free_ratio": 0.35,
    },
    "personality": {
        "source": SOURCE_DIR / "personality-questions.json",
        "public_js": PUBLIC_DATA_DIR / "personality-questions.js",
        "window_var": "BANMYEONPPU_PERSONALITY_QUESTIONS",
        "target_free_ratio": 0.35,
    },
}

DIFFICULTY_PRIORITY = {"기본": 0, "입문": 0, "실전": 1, "심화": 2}


def is_active_record(record):
    return (
        record.get("active", True) is not False
        and str(record.get("difficulty") or "").strip() != "지엽"
        and bool(str(record.get("question") or "").strip())
    )


def make_question_teaser(text, max_chars=16):
    normalized = " ".join(str(text or "").split()).strip()
    if not normalized:
        return ""
    if len(normalized) <= max_chars + 4:
        cut = max(6, len(normalized) // 2)
        if cut >= len(normalized):
            cut = max(1, len(normalized) - 1)
        return normalized[:cut].rstrip(" ,.;:/!?()[]{}") + "..."

    # Prefer cutting at a clean word boundary near max_chars.
    window_start = max(1, max_chars - 5)
    window_end = min(len(normalized), max_chars + 2)
    space_idx = normalized.rfind(" ", window_start, window_end)
    cut = space_idx if space_idx >= window_start else max_chars
    teaser = normalized[:cut].rstrip(" ,.;:/!?()[]{}")
    if not teaser:
        teaser = normalized[:max_chars].strip()
    return teaser + "..."


def pick_free_keys_for_role(role_id, records, target_ratio=0.35):
    active = [(idx, r) for idx, r in enumerate(records) if is_active_record(r)]
    target_count = max(1, round(len(active) * target_ratio)) if active else 0

    forced_free = set()
    forced_locked = set()
    auto_items = []
    cat_order = []
    buckets = defaultdict(list)

    for idx, r in active:
        key = f"{role_id}:{r.get('id')}"
        override = r.get("isFreeOverride")
        if override is True:
            forced_free.add(key)
            continue
        if override is False:
            forced_locked.add(key)
            continue
        auto_items.append((idx, r))

    for idx, r in auto_items:
        cat = str(r.get("category") or "기타").strip()
        if cat not in buckets:
            cat_order.append(cat)
        diff_rank = DIFFICULTY_PRIORITY.get(str(r.get("difficulty") or "").strip(), 9)
        buckets[cat].append((diff_rank, idx, f"{role_id}:{r.get('id')}"))

    for cat in cat_order:
        buckets[cat].sort()

    selected = set(forced_free)
    pointers = {cat: 0 for cat in cat_order}
    while len(selected) < target_count:
        progressed = False
        for cat in cat_order:
            ptr = pointers[cat]
            bucket = buckets[cat]
            if ptr < len(bucket):
                selected.add(bucket[ptr][2])
                pointers[cat] = ptr + 1
                progressed = True
                if len(selected) >= target_count:
                    break
        if not progressed:
            break

    return selected, len(active)


def compute_free_keys():
    free_keys = set()
    for role_id, cfg in ROLE_FILES.items():
        if not cfg["source"].exists():
            continue
        records = json.loads(cfg["source"].read_text(encoding="utf-8"))
        role_free, _ = pick_free_keys_for_role(role_id, records, cfg["target_free_ratio"])
        free_keys.update(role_free)
    return free_keys


def build_bundles():
    premium_answers = {}
    summary = []

    for role_id, cfg in ROLE_FILES.items():
        records = json.loads(cfg["source"].read_text(encoding="utf-8"))
        free_keys, active_count = pick_free_keys_for_role(
            role_id, records, cfg["target_free_ratio"]
        )
        public_records = []
        free_emitted = 0

        for record in records:
            key = f"{role_id}:{record.get('id')}"
            active = is_active_record(record)
            is_free = active and (key in free_keys)

            full_question = " ".join(str(record.get("question") or "").split()).strip()
            full_keywords = [
                str(kw).strip()
                for kw in (record.get("keywords") or [])
                if str(kw).strip()
            ]
            full_answer = str(record.get("answer") or "").strip()
            short_answer = str(record.get("shortAnswer") or "").strip()
            recommended_answer = str(record.get("recommendedAnswer") or "").strip()
            avoid_answer = str(record.get("avoidAnswer") or "").strip()

            if active:
                entry = {
                    "question": full_question,
                    "keywords": full_keywords,
                    "shortAnswer": short_answer,
                    "answer": full_answer,
                }
                if role_id == "personality":
                    entry["recommendedAnswer"] = recommended_answer or full_answer
                    entry["avoidAnswer"] = avoid_answer
                premium_answers[key] = entry

            pub = dict(record)
            pub.pop("isFreeOverride", None)
            pub["isFree"] = bool(is_free)
            pub["hasFullAnswer"] = bool(full_answer)

            if is_free:
                free_emitted += 1
                pub["questionMasked"] = False
                if role_id == "personality":
                    pub["answer"] = ""
                    pub["recommendedAnswer"] = recommended_answer or full_answer
                    pub["avoidAnswer"] = avoid_answer
                else:
                    pub["answer"] = ""
                    pub["shortAnswer"] = short_answer
            else:
                pub["questionMasked"] = bool(active)
                if active:
                    pub["question"] = make_question_teaser(full_question)
                    pub["keywords"] = full_keywords[:2]
                else:
                    pub["question"] = ""
                    pub["keywords"] = []
                pub["answer"] = ""
                pub["shortAnswer"] = ""
                if role_id == "personality":
                    pub["recommendedAnswer"] = ""
                    pub["avoidAnswer"] = ""

            public_records.append(pub)

        js_body = f"window.{cfg['window_var']} = " + json.dumps(public_records, ensure_ascii=False, indent=2) + ";\n"
        cfg["public_js"].write_text(js_body, encoding="utf-8", newline="\n")
        ratio = (free_emitted / active_count * 100) if active_count else 0.0
        summary.append((role_id, free_emitted, active_count, ratio, len(records)))

    PREMIUM_MODULE_PATH.parent.mkdir(parents=True, exist_ok=True)
    premium_js = "export const PREMIUM_ANSWERS = " + json.dumps(premium_answers, ensure_ascii=False, separators=(",", ":")) + ";\n"
    PREMIUM_MODULE_PATH.write_text(premium_js, encoding="utf-8", newline="\n")

    for role_id, free_emitted, active_count, ratio, total_count in summary:
        print(f"- {role_id}: free {free_emitted}/{active_count} ({ratio:.1f}%), total records={total_count}")
    print(f"Premium answers written: {len(premium_answers)} entries -> {PREMIUM_MODULE_PATH} ({len(premium_js.encode('utf-8')) // 1024} KB)")


if __name__ == "__main__":
    build_bundles()
