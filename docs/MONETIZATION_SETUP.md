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

## 5. 질문 데이터 수정 후 반영 흐름

원본 질문 JSON은 이제 공개 폴더가 아닌 `functions/_data/source/`에 보관됩니다.
질문을 수정한 뒤에는 아래 2개 명령어를 순서대로 실행하세요.

```powershell
python -B scripts\build_question_bundles.py
python -B scripts\build_seo_pages.py
```

- `build_question_bundles.py`: 무료(~35%)·유료 공개 JS 번들과 서버 전용 프리미엄 답안 파일(`functions/_data/premium-answers.js`) 생성
- `build_seo_pages.py`: 13개 SEO 가이드 HTML, `sitemap.xml`, `rss.xml` 재생성
