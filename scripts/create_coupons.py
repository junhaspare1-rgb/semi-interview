import argparse
import json
import os
import secrets
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import Request, urlopen

ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"


def random_chunk(length=4):
    return "".join(secrets.choice(ALPHABET) for _ in range(length))


def generate_code(prefix):
    clean_prefix = "".join(ch for ch in prefix.upper() if ch.isalnum()) or "PASS"
    return f"{clean_prefix}-{random_chunk(4)}-{random_chunk(4)}"


def sql_escape(text):
    return str(text).replace("'", "''")


def build_insert_sql(rows):
    values = []
    for row in rows:
        values.append(
            f"('{sql_escape(row['code'])}', '{sql_escape(row['label'])}', "
            f"{row['pass_days']}, {row['ai_credits']}, {row['max_uses']}, true)"
        )
    return (
        "insert into public.coupons (code, label, pass_days, ai_credits, max_uses, active)\n"
        "values\n  " + ",\n  ".join(values) + "\n"
        "on conflict (code) do nothing;"
    )


def upload_coupons(base_url, service_key, rows):
    url = f"{base_url.rstrip('/')}/rest/v1/coupons"
    payload = json.dumps(rows, ensure_ascii=False).encode("utf-8")
    request = Request(
        url,
        data=payload,
        method="POST",
        headers={
            "apikey": service_key,
            "Authorization": f"Bearer {service_key}",
            "Content-Type": "application/json",
            "Prefer": "resolution=ignore-duplicates",
        },
    )
    try:
        with urlopen(request, timeout=30) as response:
            print(f"Uploaded {len(rows)} coupons to Supabase (HTTP {response.status}).")
    except HTTPError as error:
        detail = error.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"Coupon upload failed: HTTP {error.code} {detail}") from error


PRESETS = {
    "family": {
        "days": 36500,
        "credits": 5,
        "prefix": "FAMILY",
        "label": "반면뿌 패밀리 (평생 이용 + AI 면접 5회)",
    },
    "ai5": {
        "days": 0,
        "credits": 5,
        "prefix": "AI5",
        "label": "AI 면접 응시권 5회 충전",
    },
}


def main():
    parser = argparse.ArgumentParser(description="Generate redeemable coupon codes for 반면뿌.")
    parser.add_argument(
        "--preset",
        choices=sorted(PRESETS.keys()),
        default="family",
        help="Coupon preset: family (4,900원 평생+AI 5회) or ai5 (2,900원 AI 5회 충전)",
    )
    parser.add_argument("--count", type=int, default=5, help="Number of coupon codes to generate")
    parser.add_argument("--days", type=int, default=None, help="Override pass duration in days")
    parser.add_argument("--credits", type=int, default=None, help="Override AI interview credits granted")
    parser.add_argument("--max-uses", type=int, default=1, help="Max redemptions per code")
    parser.add_argument("--prefix", default=None, help="Override prefix for generated codes")
    parser.add_argument("--label", default=None, help="Override display label stored with coupon")
    parser.add_argument("--dry-run", action="store_true", help="Print codes and SQL without uploading")
    args = parser.parse_args()

    preset = PRESETS[args.preset]
    days = preset["days"] if args.days is None else args.days
    credits = preset["credits"] if args.credits is None else args.credits
    prefix = preset["prefix"] if args.prefix is None else args.prefix
    label = (
        args.label.strip()
        if args.label is not None and args.label.strip()
        else preset["label"]
        if args.days is None and args.credits is None
        else f"반면뿌 {'평생 이용' if days >= 18250 else f'{days}일 패스'} + AI 면접 {credits}회"
        if days > 0
        else f"AI 면접 응시권 {credits}회 충전"
    )
    codes = set()
    rows = []
    while len(rows) < max(1, args.count):
        code = generate_code(prefix)
        if code in codes:
            continue
        codes.add(code)
        rows.append(
            {
                "code": code,
                "label": label,
                "pass_days": max(0, days),
                "ai_credits": max(0, credits),
                "max_uses": max(1, args.max_uses),
                "active": True,
            }
        )

    print("=== Generated Coupon Codes ===")
    for row in rows:
        print(f"- {row['code']} ({row['label']}, max_uses={row['max_uses']})")

    print("\n=== Supabase SQL Editor INSERT ===")
    print(build_insert_sql(rows))

    base_url = os.environ.get("SUPABASE_URL", "").strip()
    service_key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "").strip()
    if args.dry_run or not base_url or not service_key:
        if not args.dry_run:
            print("\n(SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY 미설정으로 SQL만 출력했습니다.)")
        return

    upload_coupons(base_url, service_key, rows)


if __name__ == "__main__":
    main()
