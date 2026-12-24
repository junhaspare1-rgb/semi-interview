import json
import shutil
import sys
from datetime import date, datetime, timezone
from email.utils import format_datetime
from html import escape
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))

from build_question_bundles import compute_free_keys, make_question_teaser  # noqa: E402

SITE_URL = "https://xn--e42b13ak0f.kr"
LASTMOD = date.today().isoformat()
RSS_PUBDATE = format_datetime(datetime.now(timezone.utc))
ASSET_VERSION = "20260519-monetization-v2"

SEO_CONFIG_PATH = ROOT / "data" / "seo-pages.json"
QUESTION_SOURCES = {
    "process": ROOT / "functions" / "_data" / "source" / "process-questions.json",
    "package-test": ROOT / "functions" / "_data" / "source" / "package-test-questions.json",
    "device": ROOT / "functions" / "_data" / "source" / "device-questions.json",
    "personality": ROOT / "functions" / "_data" / "source" / "personality-questions.json",
}

APP_URLS = [
    ("/", "1.0"),
    ("/questions", "0.9"),
    ("/mock-interview", "0.8"),
    ("/about.html", "0.6"),
    ("/contact", "0.5"),
    ("/privacy.html", "0.4"),
    ("/terms.html", "0.4"),
    ("/disclaimer.html", "0.4"),
]

LEGACY_SLUGS = [
    "sk-hynix-yangsang-technology-interview",
]

ROLE_LABELS = {
    "process": "공정기술/양산기술",
    "package-test": "Package & Test",
    "device": "소자",
    "personality": "인성 면접",
}

DIFFICULTY_RANK = {
    "실전": 0,
    "기본": 1,
    "입문": 1,
    "심화": 2,
}


def clean_text(value):
    return " ".join(str(value or "").split())


def html_escape(value):
    return escape(str(value or ""), quote=True)


def safe_cdata(value):
    return str(value or "").replace("]]>", "]]]]><![CDATA[>")


def absolute_url(path):
    if path == "/":
        return f"{SITE_URL}/"
    return f"{SITE_URL}{path}"


def write_text(path, content):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(content, encoding="utf-8", newline="\n")


def load_json(path):
    return json.loads(path.read_text(encoding="utf-8"))


def load_questions():
    free_keys = compute_free_keys()
    questions = []
    for role_id, path in QUESTION_SOURCES.items():
        if not path.exists():
            continue
        for index, record in enumerate(load_json(path)):
            if record.get("active") is False:
                continue
            if clean_text(record.get("difficulty")) == "지엽":
                continue
            question = clean_text(record.get("question"))
            if not question:
                continue
            key = f"{role_id}:{record.get('id')}"
            questions.append(
                {
                    **record,
                    "roleId": role_id,
                    "roleLabel": ROLE_LABELS.get(role_id, clean_text(record.get("jobRole")) or role_id),
                    "sourceIndex": index,
                    "question": question,
                    "answer": clean_text(record.get("answer") or record.get("recommendedAnswer")),
                    "shortAnswer": clean_text(record.get("shortAnswer")),
                    "recommendedAnswer": clean_text(record.get("recommendedAnswer")),
                    "avoidAnswer": clean_text(record.get("avoidAnswer")),
                    "category": clean_text(record.get("category")),
                    "difficulty": clean_text(record.get("difficulty")),
                    "keywords": [clean_text(keyword) for keyword in record.get("keywords", []) if clean_text(keyword)],
                    "isFree": key in free_keys,
                }
            )
    return questions


def rotate_list(items, offset):
    if not items:
        return []
    shift = int(offset or 0) % len(items)
    if shift == 0:
        return list(items)
    return list(items[shift:]) + list(items[:shift])


def round_robin_buckets(order, buckets, limit=None):
    selected = []
    seen = set()
    pointers = {key: 0 for key in order}
    while limit is None or len(selected) < limit:
        progressed = False
        for key in order:
            bucket = buckets.get(key) or []
            ptr = pointers[key]
            while ptr < len(bucket):
                candidate = bucket[ptr]
                ptr += 1
                item_key = (candidate["roleId"], str(candidate.get("id")))
                if item_key in seen:
                    continue
                selected.append(candidate)
                seen.add(item_key)
                progressed = True
                break
            pointers[key] = ptr
            if limit is not None and len(selected) >= limit:
                break
        if not progressed:
            break
    return selected


def select_questions(questions, page):
    source_roles_order = list(page.get("sourceRoles") or [])
    source_roles = set(source_roles_order)
    category_order = list(page.get("categoryIncludes") or [])
    category_includes = set(category_order)
    keyword_terms = [term.lower() for term in page.get("targetKeywords", [])]
    limit = int(page.get("questionLimit") or 20)
    offset = int(page.get("questionOffset") or 0)

    candidates = []
    for question in questions:
        if source_roles and question["roleId"] not in source_roles:
            continue
        if category_includes and question.get("category") not in category_includes:
            continue
        candidates.append(question)

    if not candidates:
        candidates = [
            question
            for question in questions
            if not source_roles or question["roleId"] in source_roles
        ]

    def score(question):
        searchable = " ".join(
            [
                question.get("question", ""),
                question.get("category", ""),
                question.get("answer", ""),
                " ".join(question.get("keywords", [])),
            ]
        ).lower()
        keyword_score = sum(1 for term in keyword_terms if term and term in searchable)
        category_rank = 0 if question.get("category") in category_includes else 1
        difficulty_rank = DIFFICULTY_RANK.get(question.get("difficulty"), 9)
        role_rank = 0 if question["roleId"] == "process" else 1
        return (-keyword_score, category_rank, role_rank, difficulty_rank, question["sourceIndex"])

    def order_within_role(items):
        if len(category_order) >= 2:
            active_cats = [
                cat for cat in category_order if any(q.get("category") == cat for q in items)
            ]
            if len(active_cats) >= 2:
                cat_buckets = {
                    cat: rotate_list(
                        sorted([q for q in items if q.get("category") == cat], key=score),
                        offset,
                    )
                    for cat in active_cats
                }
                return round_robin_buckets(active_cats, cat_buckets)
        return rotate_list(sorted(items, key=score), offset)

    if len(source_roles_order) >= 2:
        role_buckets = {
            role_id: order_within_role([q for q in candidates if q["roleId"] == role_id])
            for role_id in source_roles_order
        }
        ordered = round_robin_buckets(source_roles_order, role_buckets)
    else:
        ordered = order_within_role(candidates)

    # Deduplicate while preserving order, then ensure up to 8 free sample answers lead the page.
    deduped = []
    seen = set()
    for question in ordered:
        key = (question["roleId"], str(question.get("id")))
        if key in seen:
            continue
        deduped.append(question)
        seen.add(key)

    free_items = [q for q in deduped if q.get("isFree")]
    locked_items = [q for q in deduped if not q.get("isFree")]
    target_free = min(8, len(free_items), limit)
    picked_free = free_items[:target_free]
    picked_locked = locked_items[: limit - len(picked_free)]
    remainder = [q for q in deduped if q not in picked_free and q not in picked_locked]
    combined = (picked_free + picked_locked + remainder)[:limit]
    return [q for q in combined if q.get("isFree")] + [q for q in combined if not q.get("isFree")]


def path_for_slug(slug):
    return f"/{slug}/"


def app_practice_href(question):
    return f"/practice?role={question['roleId']}&id={question['id']}"


def answer_preview(question):
    if question.get("shortAnswer"):
        return question["shortAnswer"]
    if question.get("recommendedAnswer"):
        return question["recommendedAnswer"]
    return question.get("answer", "")


def paragraphs(text, max_count=4):
    text = clean_text(text)
    if not text:
        return []
    chunks = []
    current = []
    length = 0
    for sentence in text.replace(". ", ".\n").replace("? ", "?\n").splitlines():
        sentence = clean_text(sentence)
        if not sentence:
            continue
        current.append(sentence)
        length += len(sentence)
        if length >= 180:
            chunks.append(" ".join(current))
            current = []
            length = 0
    if current:
        chunks.append(" ".join(current))
    return chunks[:max_count]


def question_card(question):
    is_free = bool(question.get("isFree"))
    kw_limit = 5 if is_free else 3
    keywords = "".join(
        f"<span>{html_escape(keyword)}</span>"
        for keyword in question.get("keywords", [])[:kw_limit]
    )
    if question["roleId"] == "personality":
        answer_heading = "권장 답변"
        href = "/questions?type=personality"
    else:
        answer_heading = "답변 예시"
        href = app_practice_href(question) if is_free else f"/questions?role={question['roleId']}" if question["roleId"] != "process" else "/questions"

    if is_free:
        heading_html = html_escape(question.get("question"))
        answer = answer_preview(question)
        answer_block = "".join(f"<p>{html_escape(item)}</p>" for item in paragraphs(answer, 2))
        preview_html = f"""<div class="seo-answer-preview">
      <strong>{answer_heading}</strong>
      {answer_block}
    </div>"""
        cta_label = "연습하기"
    else:
        teaser = make_question_teaser(question.get("question"))
        heading_html = (
            f'<span class="seo-question-teaser">{html_escape(teaser)}</span> '
            f'<span class="question-blur-tail" aria-hidden="true">패스 이용권으로 전체 질문과 핵심 답변을 확인하세요</span>'
        )
        preview_html = """<div class="seo-answer-preview seo-answer-locked">
      <strong>패스 이용권 전용 질문 · 답안</strong>
      <p>전체 질문과 40초·2분 모범 답안은 반면뿌 패스 이용권으로 확인할 수 있습니다.</p>
    </div>"""
        cta_label = "답안 확인하기"

    badge_html = "" if is_free else '\n      <span class="bank-lock-badge">패스</span>'
    return f"""<article class="seo-question-card seo-target-question{" locked-question-card" if not is_free else ""}">
  <div>
    <p class="seo-card-meta">
      <span>{html_escape(question["roleLabel"])}</span>
      <span>{html_escape(question.get("difficulty") or "면접")}</span>
      <span>{html_escape(question.get("category"))}</span>{badge_html}
    </p>
    <h3>{heading_html}</h3>
    <div class="seo-keywords">{keywords}</div>
    {preview_html}
  </div>
  <a class="seo-card-cta" href="{html_escape(href)}">{cta_label}</a>
</article>"""


def base_head(page):
    path = path_for_slug(page["slug"])
    canonical = absolute_url(path)
    structured_data = structured_data_for_page(page)
    return f"""<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="robots" content="index, follow, max-image-preview:large" />
  <title>{html_escape(page["title"])}</title>
  <meta name="description" content="{html_escape(page["description"])}" />
  <link rel="canonical" href="{html_escape(canonical)}" />
  <link rel="alternate" type="application/rss+xml" title="반도체 면접 뿌수기 RSS" href="{SITE_URL}/rss.xml" />
  <link rel="icon" href="/favicon.ico?v=20261224" sizes="any" />
  <link rel="icon" type="image/svg+xml" href="/favicon.svg?v=20261224" />
  <link rel="icon" type="image/png" sizes="180x180" href="/favicon.png?v=20261224" />
  <link rel="apple-touch-icon" href="/favicon.png?v=20261224" />
  <meta property="og:type" content="website" />
  <meta property="og:locale" content="ko_KR" />
  <meta property="og:site_name" content="반면뿌" />
  <meta property="og:title" content="{html_escape(page["title"])}" />
  <meta property="og:description" content="{html_escape(page["description"])}" />
  <meta property="og:url" content="{html_escape(canonical)}" />
  <meta property="og:image" content="{SITE_URL}/og-image-20260505.png" />
  <meta property="og:image:secure_url" content="{SITE_URL}/og-image-20260505.png" />
  <meta property="og:image:type" content="image/png" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:image:alt" content="{html_escape(page["h1"])}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="{html_escape(page["title"])}" />
  <meta name="twitter:description" content="{html_escape(page["description"])}" />
  <meta name="twitter:image" content="{SITE_URL}/og-image-20260505.png" />
  <link rel="stylesheet" crossorigin href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard/dist/web/static/pretendard.css" />
  <link rel="stylesheet" href="/styles.css?v={ASSET_VERSION}" />
  <!-- Google tag (gtag.js) -->
  <script async src="https://www.googletagmanager.com/gtag/js?id=G-V8PWYYDSJC"></script>
  <script>
    window.dataLayer = window.dataLayer || [];
    function gtag(){{dataLayer.push(arguments);}}
    gtag('js', new Date());
    gtag('config', 'G-V8PWYYDSJC');
  </script>
  <!-- Microsoft Clarity -->
  <script type="text/javascript">
    (function(c,l,a,r,i,t,y){{
        c[a]=c[a]||function(){{(c[a].q=c[a].q||[]).push(arguments)}};
        t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
        y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
    }})(window, document, "clarity", "script", "whfabvxf3v");
  </script>
  <script type="application/ld+json">{json.dumps(structured_data, ensure_ascii=False, separators=(",", ":"))}</script>
</head>"""


def structured_data_for_page(page):
    path = path_for_slug(page["slug"])
    return {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "WebPage",
                "name": page["h1"],
                "url": absolute_url(path),
                "description": page["description"],
                "isPartOf": {
                    "@type": "WebSite",
                    "name": "반면뿌",
                    "url": absolute_url("/"),
                },
            },
            {
                "@type": "BreadcrumbList",
                "itemListElement": [
                    {
                        "@type": "ListItem",
                        "position": 1,
                        "name": "반면뿌",
                        "item": absolute_url("/"),
                    },
                    {
                        "@type": "ListItem",
                        "position": 2,
                        "name": page["h1"],
                        "item": absolute_url(path),
                    },
                ],
            },
        ],
    }


def faq_structured_data(selected_questions):
    entities = []
    for question in selected_questions:
        if not question.get("isFree"):
            continue
        answer = answer_preview(question)
        if not answer:
            continue
        entities.append(
            {
                "@type": "Question",
                "name": question["question"],
                "acceptedAnswer": {
                    "@type": "Answer",
                    "text": answer,
                },
            }
        )
        if len(entities) >= 8:
            break
    if not entities:
        return None
    return {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        "mainEntity": entities,
    }


def render_related_guides(page, pages_by_slug, all_pages):
    related = []
    seen = {page["slug"]}
    for slug in page.get("relatedSlugs") or []:
        target = pages_by_slug.get(slug)
        if not target or slug in seen:
            continue
        related.append(target)
        seen.add(slug)
        if len(related) >= 6:
            break
    if len(related) < 6:
        for candidate in all_pages:
            slug = candidate["slug"]
            if slug in seen:
                continue
            related.append(candidate)
            seen.add(slug)
            if len(related) >= 6:
                break
    if not related:
        return ""

    cards = "\n".join(
        f"""<a class="seo-taxonomy-card" href="{html_escape(path_for_slug(target['slug']))}">
  <span>{html_escape(target.get('group') or '면접 가이드')}</span>
  <strong>{html_escape(target['h1'])}</strong>
  <p>{html_escape(target['description'])}</p>
</a>"""
        for target in related
    )
    return f"""<section class="seo-section seo-related-guides">
  <div class="seo-section-head">
    <h2>함께 보면 좋은 반도체 면접 가이드</h2>
    <p>기업별·직무별·공정별 예상 질문과 답변 예시를 이어서 확인해보세요.</p>
  </div>
  <div class="seo-taxonomy-grid">
    {cards}
  </div>
</section>"""


def header():
    return """<header class="top-nav seo-target-nav">
  <a class="brand" href="/"><img class="brand-mark" src="/favicon.svg?v=20261224" alt="" width="30" height="30" aria-hidden="true" /><span class="brand-wordmark"><span>반</span>도체 <span>면</span>접 <span>뿌</span>수기</span></a>
  <nav class="main-nav" aria-label="주요 메뉴">
    <a href="/questions">질문 모음</a>
    <a href="/my-interview">MY 면접</a>
    <a href="/mock-interview">모의 면접</a>
    <a href="/contact">Contact</a>
  </nav>
  <a class="seo-nav-cta" href="/questions">질문 보기</a>
</header>"""


def footer():
    return """<footer class="site-footer">
  <strong>반도체 면접 뿌수기</strong>
  <nav aria-label="법적 안내">
    <a href="/about.html">서비스 소개</a>
    <a href="/privacy.html">개인정보처리방침</a>
    <a href="/terms.html">이용약관</a>
    <a href="/disclaimer.html">면책 고지</a>
    <a href="/rss.xml">RSS</a>
  </nav>
</footer>"""


def render_page(page, questions, pages_by_slug, all_pages):
    selected_questions = select_questions(questions, page)
    keyword_chips = "".join(
        f"<span>{html_escape(keyword)}</span>"
        for keyword in page.get("targetKeywords", [])
    )
    guide_items = "".join(
        f"<li>{html_escape(item)}</li>"
        for item in page.get("guideBody", [])
    )
    notice = ""
    if page.get("notice"):
        notice = f"""<aside class="seo-notice">
  {html_escape(page["notice"])}
</aside>"""

    question_cards = "\n".join(question_card(question) for question in selected_questions)
    item_list = {
        "@context": "https://schema.org",
        "@type": "ItemList",
        "itemListElement": [
            {
                "@type": "ListItem",
                "position": index + 1,
                "name": question["question"] if question.get("isFree") else make_question_teaser(question["question"]),
                "url": absolute_url(
                    "/questions?type=personality"
                    if question["roleId"] == "personality"
                    else app_practice_href(question)
                ),
            }
            for index, question in enumerate(selected_questions)
        ],
    }
    faq_data = faq_structured_data(selected_questions)
    faq_script = (
        f'\n  <script type="application/ld+json">{json.dumps(faq_data, ensure_ascii=False, separators=(",", ":"))}</script>'
        if faq_data
        else ""
    )
    related_section = render_related_guides(page, pages_by_slug, all_pages)
    path = path_for_slug(page["slug"])
    html = f"""<!doctype html>
<html lang="ko">
{base_head(page)}
<body class="seo-page seo-target-page">
{header()}
<main class="seo-main">
  <section class="seo-hero seo-target-hero">
    <p class="module-label">{html_escape(page["eyebrow"])}</p>
    <h1>{html_escape(page["h1"])}</h1>
    <p>{html_escape(page["intro"])}</p>
    <div class="seo-keywords seo-target-keywords">{keyword_chips}</div>
    <div class="seo-actions">
      <a class="black-button" href="{html_escape(page["primaryCtaHref"])}">{html_escape(page["primaryCtaLabel"])}</a>
      <a class="outline-button" href="{html_escape(page["secondaryCtaHref"])}">{html_escape(page["secondaryCtaLabel"])}</a>
    </div>
  </section>
  {notice}
  <section class="seo-section seo-target-guide">
    <div class="seo-section-head">
      <h2>{html_escape(page["guideTitle"])}</h2>
      <p>검색으로 들어온 사용자가 바로 이해할 수 있도록 핵심 준비 방향을 먼저 정리했습니다.</p>
    </div>
    <ol class="seo-guide-list">{guide_items}</ol>
  </section>
  <section class="seo-section">
    <div class="seo-section-head">
      <h2>자주 확인하는 면접 질문</h2>
      <p>일부 질문과 답변 예시를 먼저 확인한 뒤, 전체 질문 모음에서 이어서 연습할 수 있습니다.</p>
    </div>
    <div class="seo-question-list">{question_cards}</div>
  </section>
  {related_section}
  <section class="seo-section seo-final-cta">
    <h2>읽는 것에서 끝내지 말고 직접 말해보세요.</h2>
    <p>반면뿌에서는 질문을 누르고 바로 답변 연습을 시작할 수 있습니다. 북마크와 학습 진도도 계정에 동기화됩니다.</p>
    <a class="black-button" href="/questions">질문 모음으로 이동</a>
  </section>
  <script type="application/ld+json">{json.dumps(item_list, ensure_ascii=False, separators=(",", ":"))}</script>{faq_script}
</main>
{footer()}
</body>
</html>
"""
    write_text(ROOT / page["slug"] / "index.html", html)
    return path, selected_questions


def render_rss_item_html(page, selected_questions):
    guide_items = "".join(f"<li>{html_escape(item)}</li>" for item in page.get("guideBody", []))
    notice_html = f"<p><strong>안내:</strong> {html_escape(page['notice'])}</p>" if page.get("notice") else ""
    qa_items = []
    for index, question in enumerate(selected_questions, 1):
        is_free = bool(question.get("isFree"))
        kw_limit = 5 if is_free else 3
        keywords = ", ".join(question.get("keywords", [])[:kw_limit])
        keyword_html = f"<p><strong>핵심 키워드:</strong> {html_escape(keywords)}</p>" if keywords else ""
        if is_free:
            q_title = question["question"]
            answer = answer_preview(question)
            answer_html = f"<p>{html_escape(answer)}</p>"
        else:
            q_title = make_question_teaser(question["question"])
            answer_html = "<p><em>패스 이용권 전용 질문 · 답안입니다. 전체 질문과 모범 답안은 패스 등록 후 확인할 수 있습니다.</em></p>"
        qa_items.append(
            f"<article>"
            f"<h3>{index}. {html_escape(q_title)}</h3>"
            f"<p><em>[{html_escape(question['roleLabel'])} / {html_escape(question.get('category'))} / {html_escape(question.get('difficulty') or '면접')}]</em></p>"
            f"{answer_html}"
            f"{keyword_html}"
            f"</article>"
        )
    return (
        f"<p>{html_escape(page['intro'])}</p>"
        f"{notice_html}"
        f"<h2>{html_escape(page['guideTitle'])}</h2>"
        f"<ol>{guide_items}</ol>"
        f"<h2>자주 확인하는 면접 질문 및 답변 예시</h2>"
        f"{''.join(qa_items)}"
        f"<p><a href=\"{html_escape(absolute_url(path_for_slug(page['slug'])))}\">전체 가이드 보기</a></p>"
    )


def render_rss(pages, selected_by_slug):
    items_xml = []
    for page in pages:
        slug = page["slug"]
        link = absolute_url(path_for_slug(slug))
        body_html = render_rss_item_html(page, selected_by_slug.get(slug, []))
        items_xml.append(
            f"""    <item>
      <title>{html_escape(page["title"])}</title>
      <link>{html_escape(link)}</link>
      <guid isPermaLink="true">{html_escape(link)}</guid>
      <pubDate>{RSS_PUBDATE}</pubDate>
      <category>{html_escape(page.get("group") or "반도체 면접")}</category>
      <description>{html_escape(page["description"])}</description>
      <content:encoded><![CDATA[{safe_cdata(body_html)}]]></content:encoded>
    </item>"""
        )
    rss = f"""<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>반도체 면접 뿌수기 (반면뿌)</title>
    <link>{SITE_URL}/</link>
    <atom:link href="{SITE_URL}/rss.xml" rel="self" type="application/rss+xml" />
    <description>반도체 공정기술·양산기술, Package &amp; Test, 소자, 인성 면접 예상 질문과 답변 가이드 RSS 피드입니다.</description>
    <language>ko</language>
    <lastBuildDate>{RSS_PUBDATE}</lastBuildDate>
{chr(10).join(items_xml)}
  </channel>
</rss>
"""
    write_text(ROOT / "rss.xml", rss)


def sitemap_url(path, priority):
    return f"""  <url>
    <loc>{html_escape(absolute_url(path))}</loc>
    <lastmod>{LASTMOD}</lastmod>
    <priority>{priority}</priority>
  </url>"""


def render_sitemap(pages):
    urls = [sitemap_url(path, priority) for path, priority in APP_URLS]
    urls.extend(sitemap_url(path_for_slug(page["slug"]), "0.85") for page in pages)
    write_text(
        ROOT / "sitemap.xml",
        f"""<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
{chr(10).join(urls)}
</urlset>
""",
    )


def cleanup_previous_outputs(pages):
    slugs = set(LEGACY_SLUGS) | {page["slug"] for page in pages}
    for slug in slugs:
        target = ROOT / slug
        if target.exists() and target.is_dir():
            shutil.rmtree(target)


def main():
    pages = load_json(SEO_CONFIG_PATH)
    pages_by_slug = {page["slug"]: page for page in pages}
    questions = load_questions()
    cleanup_previous_outputs(pages)

    generated = []
    selected_by_slug = {}
    for page in pages:
        path, selected_questions = render_page(page, questions, pages_by_slug, pages)
        selected_by_slug[page["slug"]] = selected_questions
        generated.append((path, len(selected_questions)))

    render_sitemap(pages)
    render_rss(pages, selected_by_slug)

    print(f"SEO target pages generated: {len(generated)}")
    for path, question_count in generated:
        print(f"- {path} ({question_count} questions)")
    print("sitemap.xml and rss.xml updated.")


if __name__ == "__main__":
    main()
