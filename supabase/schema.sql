create extension if not exists pgcrypto;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles
  for select
  using (auth.uid() = id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles
  for insert
  with check (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles
  for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row
  execute function public.set_updated_at();

create table if not exists public.question_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role_id text not null,
  question_id text not null,
  bookmarked boolean not null default false,
  status text check (status in ('known', 'confused') or status is null),
  updated_at timestamptz not null default now(),
  unique (user_id, role_id, question_id)
);

create index if not exists question_progress_user_role_idx
  on public.question_progress (user_id, role_id, updated_at desc);

alter table public.question_progress enable row level security;

drop policy if exists "question_progress_select_own" on public.question_progress;
create policy "question_progress_select_own"
  on public.question_progress
  for select
  using (auth.uid() = user_id);

drop policy if exists "question_progress_insert_own" on public.question_progress;
create policy "question_progress_insert_own"
  on public.question_progress
  for insert
  with check (auth.uid() = user_id);

drop policy if exists "question_progress_update_own" on public.question_progress;
create policy "question_progress_update_own"
  on public.question_progress
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "question_progress_delete_own" on public.question_progress;
create policy "question_progress_delete_own"
  on public.question_progress
  for delete
  using (auth.uid() = user_id);

create table if not exists public.behavior_answers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  question_id text not null,
  title text,
  answer_text text not null default '',
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists behavior_answers_user_question_idx
  on public.behavior_answers (user_id, question_id, updated_at desc);

alter table public.behavior_answers enable row level security;

drop policy if exists "behavior_answers_select_own" on public.behavior_answers;
create policy "behavior_answers_select_own"
  on public.behavior_answers
  for select
  using (auth.uid() = user_id);

drop policy if exists "behavior_answers_insert_own" on public.behavior_answers;
create policy "behavior_answers_insert_own"
  on public.behavior_answers
  for insert
  with check (auth.uid() = user_id);

drop policy if exists "behavior_answers_update_own" on public.behavior_answers;
create policy "behavior_answers_update_own"
  on public.behavior_answers
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "behavior_answers_delete_own" on public.behavior_answers;
create policy "behavior_answers_delete_own"
  on public.behavior_answers
  for delete
  using (auth.uid() = user_id);

drop trigger if exists behavior_answers_set_updated_at on public.behavior_answers;
create trigger behavior_answers_set_updated_at
  before update on public.behavior_answers
  for each row
  execute function public.set_updated_at();

grant usage on schema public to anon, authenticated;

grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.question_progress to authenticated;
grant select, insert, update, delete on public.behavior_answers to authenticated;

create table if not exists public.my_interview_sets (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  name text not null,
  subtitle text not null default '',
  items jsonb not null default '[]'::jsonb,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id),
  check (jsonb_typeof(items) = 'array')
);

create index if not exists my_interview_sets_user_order_idx
  on public.my_interview_sets (user_id, sort_order, updated_at desc);

alter table public.my_interview_sets enable row level security;

drop policy if exists "my_interview_sets_select_own" on public.my_interview_sets;
create policy "my_interview_sets_select_own"
  on public.my_interview_sets
  for select
  using (auth.uid() = user_id);

drop policy if exists "my_interview_sets_insert_own" on public.my_interview_sets;
create policy "my_interview_sets_insert_own"
  on public.my_interview_sets
  for insert
  with check (auth.uid() = user_id);

drop policy if exists "my_interview_sets_update_own" on public.my_interview_sets;
create policy "my_interview_sets_update_own"
  on public.my_interview_sets
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "my_interview_sets_delete_own" on public.my_interview_sets;
create policy "my_interview_sets_delete_own"
  on public.my_interview_sets
  for delete
  using (auth.uid() = user_id);

grant select, insert, update, delete on public.my_interview_sets to authenticated;

create table if not exists public.question_roles (
  id text primary key,
  label text not null,
  short_label text not null,
  description text not null default '',
  enabled boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.question_roles enable row level security;

drop trigger if exists question_roles_set_updated_at on public.question_roles;
create trigger question_roles_set_updated_at
  before update on public.question_roles
  for each row
  execute function public.set_updated_at();

create table if not exists public.question_categories (
  id text primary key,
  role_id text not null references public.question_roles(id) on delete cascade,
  name text not null,
  slug text not null,
  is_main boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (role_id, name),
  unique (role_id, slug)
);

create index if not exists question_categories_role_idx
  on public.question_categories (role_id, sort_order, name);

alter table public.question_categories enable row level security;

drop trigger if exists question_categories_set_updated_at on public.question_categories;
create trigger question_categories_set_updated_at
  before update on public.question_categories
  for each row
  execute function public.set_updated_at();

create table if not exists public.questions (
  id text primary key,
  role_id text not null references public.question_roles(id) on delete cascade,
  source_question_id text not null,
  category_id text references public.question_categories(id) on delete set null,
  category_name text not null,
  difficulty text not null check (difficulty in ('기본', '실전', '심화', '지엽')),
  question_text text not null,
  answer_full text not null default '',
  answer_short text not null default '',
  keywords jsonb not null default '[]'::jsonb,
  active boolean not null default true,
  is_free boolean not null default true,
  seo_published boolean not null default false,
  sort_order integer not null default 0,
  estimated_answer_minutes numeric,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (role_id, source_question_id)
);

create index if not exists questions_role_active_idx
  on public.questions (role_id, active, sort_order);

create index if not exists questions_category_idx
  on public.questions (category_id, difficulty, sort_order);

alter table public.questions enable row level security;

drop trigger if exists questions_set_updated_at on public.questions;
create trigger questions_set_updated_at
  before update on public.questions
  for each row
  execute function public.set_updated_at();

grant select, insert, update, delete on public.question_roles to service_role;
grant select, insert, update, delete on public.question_categories to service_role;
grant select, insert, update, delete on public.questions to service_role;

-- ============================================================================
-- Monetization: User Entitlements & Coupons
-- ============================================================================

create table if not exists public.user_entitlements (
  user_id uuid primary key references auth.users(id) on delete cascade,
  plan text not null default 'free' check (plan in ('free', 'pass')),
  pass_expires_at timestamptz,
  ai_credits integer not null default 1 check (ai_credits >= 0),
  is_early_member boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.user_entitlements
  add column if not exists is_early_member boolean not null default false;

alter table public.user_entitlements enable row level security;

drop policy if exists "user_entitlements_select_own" on public.user_entitlements;
create policy "user_entitlements_select_own"
  on public.user_entitlements
  for select
  using (auth.uid() = user_id);

drop trigger if exists user_entitlements_set_updated_at on public.user_entitlements;
create trigger user_entitlements_set_updated_at
  before update on public.user_entitlements
  for each row
  execute function public.set_updated_at();

grant select on public.user_entitlements to authenticated;
grant select, insert, update, delete on public.user_entitlements to service_role;

create table if not exists public.coupons (
  code text primary key,
  label text not null default '',
  pass_days integer not null default 30 check (pass_days >= 0),
  ai_credits integer not null default 0 check (ai_credits >= 0),
  max_uses integer not null default 1 check (max_uses >= 1),
  used_count integer not null default 0 check (used_count >= 0),
  active boolean not null default true,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.coupons enable row level security;

drop trigger if exists coupons_set_updated_at on public.coupons;
create trigger coupons_set_updated_at
  before update on public.coupons
  for each row
  execute function public.set_updated_at();

grant select, insert, update, delete on public.coupons to service_role;

create table if not exists public.coupon_redemptions (
  id uuid primary key default gen_random_uuid(),
  coupon_code text not null references public.coupons(code) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  pass_days_granted integer not null default 0,
  ai_credits_granted integer not null default 0,
  redeemed_at timestamptz not null default now(),
  unique (coupon_code, user_id)
);

create index if not exists coupon_redemptions_user_idx
  on public.coupon_redemptions (user_id, redeemed_at desc);

alter table public.coupon_redemptions enable row level security;

drop policy if exists "coupon_redemptions_select_own" on public.coupon_redemptions;
create policy "coupon_redemptions_select_own"
  on public.coupon_redemptions
  for select
  using (auth.uid() = user_id);

grant select on public.coupon_redemptions to authenticated;
grant select, insert, update, delete on public.coupon_redemptions to service_role;

create or replace function public.redeem_coupon_for_user(
  p_user_id uuid,
  p_code text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code text := upper(regexp_replace(coalesce(p_code, ''), '\s+', '', 'g'));
  v_coupon public.coupons%rowtype;
  v_entitlement public.user_entitlements%rowtype;
  v_base_expiry timestamptz;
  v_new_expiry timestamptz;
  v_new_plan text;
  v_new_credits integer;
begin
  if p_user_id is null then
    return jsonb_build_object('ok', false, 'message', '로그인이 필요합니다.');
  end if;

  if v_code = '' then
    return jsonb_build_object('ok', false, 'message', '쿠폰 코드를 입력해주세요.');
  end if;

  select * into v_coupon
  from public.coupons
  where code = v_code
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'message', '존재하지 않는 쿠폰 코드입니다.');
  end if;

  if not v_coupon.active then
    return jsonb_build_object('ok', false, 'message', '비활성화된 쿠폰입니다.');
  end if;

  if v_coupon.expires_at is not null and v_coupon.expires_at <= now() then
    return jsonb_build_object('ok', false, 'message', '유효기간이 만료된 쿠폰입니다.');
  end if;

  if v_coupon.used_count >= v_coupon.max_uses then
    return jsonb_build_object('ok', false, 'message', '이미 사용이 완료된 쿠폰입니다.');
  end if;

  if exists (
    select 1
    from public.coupon_redemptions
    where coupon_code = v_code and user_id = p_user_id
  ) then
    return jsonb_build_object('ok', false, 'message', '이미 등록한 쿠폰입니다.');
  end if;

  insert into public.user_entitlements (user_id, plan, pass_expires_at, ai_credits)
  values (p_user_id, 'free', null, 1)
  on conflict (user_id) do nothing;

  select * into v_entitlement
  from public.user_entitlements
  where user_id = p_user_id
  for update;

  if v_coupon.pass_days > 0 then
    v_base_expiry := greatest(coalesce(v_entitlement.pass_expires_at, now()), now());
    v_new_expiry := v_base_expiry + make_interval(days => v_coupon.pass_days);
    v_new_plan := 'pass';
  else
    v_new_expiry := v_entitlement.pass_expires_at;
    v_new_plan := case
      when v_entitlement.plan = 'pass' and coalesce(v_entitlement.pass_expires_at, now()) > now() then 'pass'
      else 'free'
    end;
  end if;

  v_new_credits := coalesce(v_entitlement.ai_credits, 0) + coalesce(v_coupon.ai_credits, 0);

  update public.user_entitlements
  set
    plan = v_new_plan,
    pass_expires_at = v_new_expiry,
    ai_credits = v_new_credits,
    updated_at = now()
  where user_id = p_user_id;

  update public.coupons
  set
    used_count = used_count + 1,
    updated_at = now()
  where code = v_code;

  insert into public.coupon_redemptions (coupon_code, user_id, pass_days_granted, ai_credits_granted)
  values (v_code, p_user_id, v_coupon.pass_days, v_coupon.ai_credits);

  return jsonb_build_object(
    'ok', true,
    'label', v_coupon.label,
    'pass_days_granted', v_coupon.pass_days,
    'ai_credits_granted', v_coupon.ai_credits,
    'plan', v_new_plan,
    'pass_expires_at', v_new_expiry,
    'ai_credits', v_new_credits,
    'message', '쿠폰이 등록되었습니다. 전체 질문과 혜택이 활성화됩니다.'
  );
end;
$$;

revoke all on function public.redeem_coupon_for_user(uuid, text) from public, anon, authenticated;
grant execute on function public.redeem_coupon_for_user(uuid, text) to service_role;

-- ============================================================================
-- Step 2: AI Mock Interview Credits & Evaluation Report History
-- ============================================================================

create table if not exists public.ai_evaluation_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role_id text not null default 'process',
  question_id text not null default '',
  category text not null default '',
  difficulty text not null default '',
  question_text text not null,
  transcript text not null default '',
  total_score integer not null default 0,
  evaluation_json jsonb not null default '{}'::jsonb,
  model_stt text not null default '',
  model_scoring text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists ai_evaluation_reports_user_created_idx
  on public.ai_evaluation_reports (user_id, created_at desc);

alter table public.ai_evaluation_reports enable row level security;

drop policy if exists "ai_evaluation_reports_select_own" on public.ai_evaluation_reports;
create policy "ai_evaluation_reports_select_own"
  on public.ai_evaluation_reports
  for select
  using (auth.uid() = user_id);

drop policy if exists "ai_evaluation_reports_delete_own" on public.ai_evaluation_reports;
create policy "ai_evaluation_reports_delete_own"
  on public.ai_evaluation_reports
  for delete
  using (auth.uid() = user_id);

grant select, delete on public.ai_evaluation_reports to authenticated;
grant select, insert, update, delete on public.ai_evaluation_reports to service_role;

create or replace function public.consume_ai_credit_for_user(
  p_user_id uuid,
  p_amount integer default 1
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_amount integer := greatest(1, coalesce(p_amount, 1));
  v_current integer;
  v_new integer;
begin
  if p_user_id is null then
    return jsonb_build_object('ok', false, 'remaining_credits', 0, 'message', '로그인이 필요합니다.');
  end if;

  insert into public.user_entitlements (user_id, plan, pass_expires_at, ai_credits)
  values (p_user_id, 'free', null, 1)
  on conflict (user_id) do nothing;

  select coalesce(ai_credits, 0) into v_current
  from public.user_entitlements
  where user_id = p_user_id
  for update;

  if v_current < v_amount then
    return jsonb_build_object(
      'ok', false,
      'remaining_credits', v_current,
      'message', '남은 AI 크레딧이 부족합니다.'
    );
  end if;

  v_new := v_current - v_amount;

  update public.user_entitlements
  set
    ai_credits = v_new,
    updated_at = now()
  where user_id = p_user_id;

  return jsonb_build_object(
    'ok', true,
    'remaining_credits', v_new
  );
end;
$$;

create or replace function public.refund_ai_credit_for_user(
  p_user_id uuid,
  p_amount integer default 1
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_amount integer := greatest(1, coalesce(p_amount, 1));
  v_new integer;
begin
  if p_user_id is null then
    return jsonb_build_object('ok', false, 'remaining_credits', 0, 'message', '로그인이 필요합니다.');
  end if;

  insert into public.user_entitlements (user_id, plan, pass_expires_at, ai_credits)
  values (p_user_id, 'free', null, 1)
  on conflict (user_id) do nothing;

  select coalesce(ai_credits, 0) + v_amount into v_new
  from public.user_entitlements
  where user_id = p_user_id
  for update;

  update public.user_entitlements
  set
    ai_credits = v_new,
    updated_at = now()
  where user_id = p_user_id;

  return jsonb_build_object(
    'ok', true,
    'remaining_credits', v_new
  );
end;
$$;

revoke all on function public.consume_ai_credit_for_user(uuid, integer) from public, anon, authenticated;
grant execute on function public.consume_ai_credit_for_user(uuid, integer) to service_role;

revoke all on function public.refund_ai_credit_for_user(uuid, integer) from public, anon, authenticated;
grant execute on function public.refund_ai_credit_for_user(uuid, integer) to service_role;
