import argparse
import json
import re
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen


ROOT = Path(__file__).resolve().parents[1]
HOST = "xn--e42b13ak0f.kr"
SITE_URL = f"https://{HOST}"
INDEXNOW_KEY = "b4e9c7a12f6d48e3a91c5d7e8b204f61"
KEY_LOCATION = f"{SITE_URL}/{INDEXNOW_KEY}.txt"
SITEMAP_PATH = ROOT / "sitemap.xml"

ENDPOINTS = {
    "indexnow": "https://api.indexnow.org/indexnow",
    "naver": "https://searchadvisor.naver.com/indexnow",
}


def load_sitemap_urls():
    xml = SITEMAP_PATH.read_text(encoding="utf-8")
    return re.findall(r"<loc>(.*?)</loc>", xml)


def build_payload(urls):
    return {
        "host": HOST,
        "key": INDEXNOW_KEY,
        "keyLocation": KEY_LOCATION,
        "urlList": urls,
    }


def submit_to_endpoint(name, endpoint, payload):
    data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    request = Request(
        endpoint,
        data=data,
        method="POST",
        headers={"Content-Type": "application/json; charset=utf-8"},
    )
    try:
        with urlopen(request, timeout=30) as response:
            print(f"[{name}] HTTP {response.status} ({endpoint})")
    except HTTPError as error:
        detail = error.read().decode("utf-8", errors="replace").strip()
        print(f"[{name}] HTTP {error.code} ({endpoint}) {detail}")
    except URLError as error:
        print(f"[{name}] ERROR ({endpoint}): {error.reason}")


def main():
    parser = argparse.ArgumentParser(description="Submit sitemap URLs via IndexNow (IndexNow API & Naver).")
    parser.add_argument("--dry-run", action="store_true", help="Print payload without sending requests.")
    parser.add_argument("--naver-only", action="store_true", help="Submit only to Naver Search Advisor IndexNow.")
    args = parser.parse_args()

    urls = load_sitemap_urls()
    payload = build_payload(urls)

    if args.dry_run:
        print(json.dumps(payload, ensure_ascii=False, indent=2))
        print(f"Dry run complete: {len(urls)} URLs prepared.")
        return

    targets = {"naver": ENDPOINTS["naver"]} if args.naver_only else ENDPOINTS
    for name, endpoint in targets.items():
        submit_to_endpoint(name, endpoint, payload)


if __name__ == "__main__":
    main()
