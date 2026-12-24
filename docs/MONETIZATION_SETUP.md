# 반면뿌 수익화(이용권·쿠폰) 설정 가이드

이 문서는 **쿠폰 코드 기반 30일 패스 / AI 크레딧**과 **무료·유료 콘텐츠 분리**를 실제 운영 사이트에 켜는 5분 체크리스트입니다.

---

## 1. Supabase 테이블 · 쿠폰 함수 생성 (1회)

1. Supabase 대시보드 → 왼쪽 메뉴 **SQL Editor** 열기
2. [supabase/schema.sql](../supabase/schema.sql) 파일 내용 전체를 복사해 붙여넣고 **Run** 클릭
3. 아래 테이블과 함수가 생기면 완료입니다.
   - `user_entitlements` (사용자별 패스 만료일 · AI 크레딧)
   - `coupons` (쿠폰 코드 목록)
   - `coupon_redemptions` (중복 사용 방지 기록)
   - `redeem_coupon_for_user` (쿠폰 원자적 처리 함수)

---

## 2. Cloudflare Pages 환경변수 추가 (1회)

1. Cloudflare 대시보드 → **Workers & Pages** → 반면뿌 프로젝트 → **Settings** → **Variables and Secrets**
2. 아래 값을 **Secret**으로 추가합니다. *(절대 GitHub나 프론트 코드에 넣지 마세요!)*
   - `SUPABASE_SERVICE_ROLE_KEY` : Supabase → `Project Settings` → `API` → `service_role` 키
3. 저장 후 새 배포가 반영되면 서버 API가 활성화됩니다.

---

## 3. 쿠폰 코드 발급 방법

터미널에서 아래 명령어를 실행합니다.

```powershell
python -B scripts\create_coupons.py --count 5 --days 30 --credits 5 --prefix PASS30
# 7일 벼락치기 쿠폰 예시
python -B scripts\create_coupons.py --count 5 --days 7 --credits 0 --prefix PASS7 --label "반면뿌 7일 벼락치기"
```

- 환경변수 없이 실행하면 **쿠폰 코드 목록**과 **Supabase SQL Editor용 `INSERT` 문**이 출력됩니다.
- 출력된 SQL을 Supabase **SQL Editor**에 붙여넣고 **Run**하면 바로 등록됩니다.
- 크몽·스마트스토어·오픈채팅에서 결제한 구매자에게 코드 1개씩 전달하면 됩니다.

---

## 4. 동작 테스트 순서

1. 사이트에 로그인 후 우상단 프로필 메뉴 → **이용권 / 쿠폰 등록** 클릭
2. 발급한 쿠폰 코드 입력 후 **등록하기** 클릭
3. 확인 포인트:
   - 상태가 **패스 이용 중 (만료일 표시)** 으로 바뀌는지
   - 잠겨 있던 질문과 **2분 Script**가 즉시 열리는지
   - `MY 면접` 세트 2개 이상 생성 / 10문항 초과 추가 / **PDF 내보내기**가 열리는지

---

## 5. 질문 데이터 수정 후 반영 흐름 (구글 시트 마스터)

원본 질문·답변은 이제 **비공개 구글 시트**(`반면뿌 질문·답변 마스터 (원본)`)에서 관리합니다.
*(시트 공유 설정은 반드시 **`나만 보기(비공개)`**로 유지하세요!)*

- 설정 파일: [scripts/gsheets_config.json](../scripts/gsheets_config.json)
- 동기화 스크립트: [scripts/sync_from_gsheets.py](../scripts/sync_from_gsheets.py)
- 시트 수정 후 한 번에 반영:

```powershell
python -B scripts\sync_from_gsheets.py
```

- `isFree` 컬럼 옵션:
  - `AUTO` (기본): 카테고리별 ~35% 자동 무료 배정
  - `TRUE`: 무조건 무료 공개
  - `FALSE`: 무조건 유료(패스 전용)
- `sync_from_gsheets.py`는 아래 작업을 자동으로 순서대로 실행합니다.
  1. 구글 시트 4개 탭(`공정기술`, `패키지테스트`, `소자`, `인성면접`) → `functions/_data/source/*.json` 갱신
  2. `build_question_bundles.py`: 공개용 번들(`data/*.js`) + 서버 전용 답안(`functions/_data/premium-answers.js`) 생성
  3. `build_seo_pages.py`: 13개 SEO 가이드 HTML, `sitemap.xml`, `rss.xml` 재생성

*(로컬 JSON만 수정한 경우 기존처럼 `build_question_bundles.py` → `build_seo_pages.py`만 실행해도 됩니다.)*

---

## 6. 결제 링크(크몽·스마트스토어·오픈채팅) 연결 방법

[data/pricing-config.js](../data/pricing-config.js) 파일에서 각 상품의 `checkoutUrl` 한 줄에 판매 링크만 붙여넣고 배포하면 `[구매하기]` 버튼이 즉시 해당 결제 페이지로 연결됩니다.

```js
{
  id: "pass-30",
  name: "30일 패스",
  ...
  checkoutUrl: "https://kmong.com/gig/여기에-상품주소",
}
```

- `checkoutUrl`이 비어 있으면 버튼 클릭 시 **얼리버드 구매 알림 이메일 접수 폼**이 자동으로 펼쳐집니다. *(기존 `/api/waitlist` 저장소 활용)*
- 구매 완료 후 쿠폰 코드를 전달하면 사용자가 하단 `이미 쿠폰 코드가 있으신가요?`를 열어 바로 등록할 수 있습니다.

---

## 7. AI 모의면접 정식화 (2단계) 추가 체크리스트

1. **Supabase SQL Editor**에서 [supabase/schema.sql](../supabase/schema.sql) 하단의 **Step 2** 블록(또는 전체 SQL)을 실행합니다.
   - `ai_evaluation_reports` (AI 채점 결과 저장 테이블)
   - `consume_ai_credit_for_user` (원자적 크레딧 1회 차감)
   - `refund_ai_credit_for_user` (오류 시 자동 1회 복구)
   - 신규 가입 기본 AI 체험 크레딧: **2회**
2. **Cloudflare Pages** → `Settings` → `Variables and Secrets`에 아래 값이 **Production**에 등록되어 있는지 확인합니다.
   - `OPENAI_API_KEY` (필수)
   - `SUPABASE_SERVICE_ROLE_KEY` (필수)
   - `AI_SCORE_MODEL` (선택, 기본값 `gpt-5-mini`)
3. 참고: 숨겨진 `/#stt-test` 페이지(`/api/stt-test`)는 기존처럼 `AI_ADMIN_KEY` 관리자 키로 보호됩니다.
