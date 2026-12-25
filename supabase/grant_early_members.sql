-- ============================================================================
-- 반면뿌 정식 멤버십 릴리즈 직전 1회 실행용 SQL
-- 기존 가입자 전원에게:
--   1) 전 직무 449문항 · 2분 Script · MY면접 무제한 · PDF 출력 평생 무료 (plan='pass', +100년)
--   2) 프리미엄 AI 면접 1회 무료 체험권 (ai_credits 최소 1회 보장)
--   3) 초기 멤버 플래그 (is_early_member = true → 최초 로그인 시 감사 안내 팝업 1회 표시)
--
-- 실행 방법: Supabase Dashboard → SQL Editor → New query → 전체 붙여넣기 → Run
-- 여러 번 실행해도 안전(멱등)합니다.
-- ============================================================================

alter table public.user_entitlements
  add column if not exists is_early_member boolean not null default false;

insert into public.user_entitlements (user_id, plan, pass_expires_at, ai_credits, is_early_member)
select
  u.id,
  'pass',
  now() + interval '100 years',
  1,
  true
from auth.users u
on conflict (user_id) do update
set
  plan = 'pass',
  pass_expires_at = greatest(
    coalesce(public.user_entitlements.pass_expires_at, now() + interval '100 years'),
    now() + interval '100 years'
  ),
  ai_credits = greatest(coalesce(public.user_entitlements.ai_credits, 0), 1),
  is_early_member = true,
  updated_at = now();

select count(*) as early_members_granted
from public.user_entitlements
where is_early_member = true;
