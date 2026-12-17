-- =====================================================================
-- Güvenlik sıkılaştırma + mantık düzeltmeleri (2026-12-17)
-- Geriye uyumlu: RPC imzaları korunur, eski parametreler yok sayılır.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1) users: kolon bazlı yazma yetkisi (role / credit_count / status
--    istemciden değiştirilemesin)
-- ---------------------------------------------------------------------
revoke insert, update, delete, truncate on public.users from anon, authenticated;
grant insert (id, email, full_name, avatar_url, provider, updated_at, platform)
  on public.users to authenticated;
grant update (referral_source, updated_at, platform)
  on public.users to authenticated;

drop policy if exists "Users can update their own profile" on public.users;

-- ---------------------------------------------------------------------
-- 2) user_unlocked_stories: kullanıcı kendi kaydını ekleyemesin
--    (kilit sadece unlock_story RPC ile açılır)
-- ---------------------------------------------------------------------
drop policy if exists "Users insert own unlocked stories, admins insert all"
  on public.user_unlocked_stories;
create policy "Admins can insert unlocked stories"
  on public.user_unlocked_stories
  for insert to authenticated
  with check (
    exists (
      select 1 from public.users
      where users.id = auth.uid()
        and users.role = 'admin'
        and users.status = 'active'
    )
  );
revoke all on public.user_unlocked_stories from anon;

-- ---------------------------------------------------------------------
-- 3) story_votes: oy sadece vote_story RPC ile
-- ---------------------------------------------------------------------
drop policy if exists "Users can vote only on published stories" on public.story_votes;
revoke insert, update, delete, truncate on public.story_votes from anon, authenticated;
revoke all on public.story_votes from anon;

-- ---------------------------------------------------------------------
-- 4) anon tablo yetkileri temizliği
-- ---------------------------------------------------------------------
revoke all on public.credit_transactions from anon;
revoke all on public.user_referrals from anon;
revoke all on public.push_tokens from anon;
revoke all on public.users from anon;
revoke truncate on public.credit_transactions, public.user_referrals, public.push_tokens,
  public.user_unlocked_stories from authenticated;

-- ---------------------------------------------------------------------
-- 5) Kullanıcıya özel RPC'ler: p_user_id yok sayılır, auth.uid() kullanılır
-- ---------------------------------------------------------------------
create or replace function public.get_user_unlocked_stories(p_user_id uuid)
returns table(
  story_id uuid, title text, description text, art_style text, credit_cost integer,
  status text, is_featured boolean, cover_image_path text,
  story_created_at timestamptz, story_updated_at timestamptz,
  credits_spent integer, unlocked_at timestamptz
)
language sql
stable
security definer
set search_path to 'public'
as $function$
  select
    s.id as story_id,
    s.title,
    s.description,
    s.art_style,
    s.credit_cost,
    s.status,
    s.is_featured,
    s.cover_image_path,
    s.created_at as story_created_at,
    s.updated_at as story_updated_at,
    uus.credits_spent,
    uus.unlocked_at
  from public.user_unlocked_stories uus
  join public.stories s on s.id = uus.story_id
  where uus.user_id = auth.uid()
    and s.status in ('published', 'closing', 'completed')
  order by uus.unlocked_at desc;
$function$;

create or replace function public.get_user_vote_history(p_user_id uuid)
returns table(
  story_id uuid, story_title text, story_description text, cover_image_path text,
  side_id uuid, side_title text, voted_at timestamptz,
  same_vote_count bigint, total_vote_count bigint, same_vote_percentage numeric
)
language sql
stable
security definer
set search_path to 'public'
as $function$
  select
    sv.story_id,
    s.title as story_title,
    s.description as story_description,
    s.cover_image_path,
    sv.side_id,
    ss.title as side_title,
    sv.created_at as voted_at,
    count(all_votes.story_id) filter (where all_votes.side_id = sv.side_id) as same_vote_count,
    count(all_votes.story_id) as total_vote_count,
    case
      when count(all_votes.story_id) = 0 then 0
      else round(
        (count(all_votes.story_id) filter (where all_votes.side_id = sv.side_id))::numeric
        / count(all_votes.story_id)::numeric * 100,
        1
      )
    end as same_vote_percentage
  from public.story_votes sv
  join public.stories s on s.id = sv.story_id
  join public.story_sides ss on ss.id = sv.side_id
  left join public.story_votes all_votes on all_votes.story_id = sv.story_id
  where sv.user_id = auth.uid()
  group by sv.story_id, s.title, s.description, s.cover_image_path,
           sv.side_id, ss.title, sv.created_at
  order by sv.created_at desc;
$function$;

create or replace function public.get_closing_story(p_user_id uuid default null)
returns table(
  id uuid, title text, description text, art_style text, cover_image_path text,
  credit_cost integer, status text, is_featured boolean, closed_at timestamptz,
  created_at timestamptz, updated_at timestamptz, vote_count bigint
)
language sql
stable
security definer
set search_path to 'public'
as $function$
  select
    s.id, s.title, s.description, s.art_style, s.cover_image_path, s.credit_cost,
    s.status, s.is_featured, s.closed_at, s.created_at, s.updated_at,
    (select count(*) from public.story_votes sv where sv.story_id = s.id) as vote_count
  from public.stories s
  where s.status = 'closing'
    and (
      auth.uid() is null
      or not exists (
        select 1 from public.story_votes v
        where v.story_id = s.id and v.user_id = auth.uid()
      )
    )
  order by s.created_at desc
  limit 1;
$function$;

-- ---------------------------------------------------------------------
-- 6) vote_story: kapanmış/tamamlanmış hikayeye oy verilemesin
-- ---------------------------------------------------------------------
create or replace function public.vote_story(p_story_id uuid, p_side_id uuid)
returns json
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_user_id uuid := auth.uid();
  v_vote_reward_credit integer;
  v_story_status text;
begin
  if v_user_id is null then
    raise exception 'AUTH_REQUIRED';
  end if;

  select status into v_story_status
  from public.stories
  where id = p_story_id;

  if v_story_status is null then
    raise exception 'STORY_NOT_FOUND';
  end if;

  if v_story_status not in ('published', 'closing') then
    raise exception 'VOTING_CLOSED';
  end if;

  select vote_prize into v_vote_reward_credit from public.app_config;

  if v_vote_reward_credit is null then
    raise exception 'Vote prize configuration not found';
  end if;

  if not exists (
    select 1 from public.user_unlocked_stories
    where user_id = v_user_id and story_id = p_story_id
  ) then
    raise exception 'STORY_NOT_UNLOCKED';
  end if;

  if exists (
    select 1 from public.story_votes
    where user_id = v_user_id and story_id = p_story_id
  ) then
    raise exception 'ALREADY_VOTED';
  end if;

  if not exists (
    select 1 from public.story_sides
    where id = p_side_id and story_id = p_story_id
  ) then
    raise exception 'INVALID_SIDE';
  end if;

  insert into public.story_votes (user_id, story_id, side_id)
  values (v_user_id, p_story_id, p_side_id);

  insert into public.credit_transactions (
    user_id, story_id, earned_credit, transaction_type, earned_date
  )
  values (
    v_user_id, p_story_id, v_vote_reward_credit, 'story_unlocked_and_vote_reward', now()
  );

  return json_build_object('success', true, 'earned_credit', v_vote_reward_credit);
end;
$function$;

-- ---------------------------------------------------------------------
-- 7) Push token RPC'leri
-- ---------------------------------------------------------------------
create or replace function public.save_push_token(p_token text, p_platform text)
returns void
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'AUTH_REQUIRED';
  end if;

  if p_token is null or length(trim(p_token)) = 0 then
    raise exception 'INVALID_TOKEN';
  end if;

  if p_platform not in ('android', 'ios') then
    raise exception 'INVALID_PLATFORM';
  end if;

  insert into public.push_tokens (user_id, token, platform, is_active, last_seen_at, updated_at)
  values (v_user_id, trim(p_token), p_platform, true, now(), now())
  on conflict (token) do update set
    user_id = v_user_id,
    platform = excluded.platform,
    is_active = true,
    last_seen_at = now(),
    updated_at = now();
end;
$function$;

create or replace function public.deactivate_push_token(p_token text)
returns void
language sql
security definer
set search_path to 'public'
as $function$
  update public.push_tokens
  set is_active = false, updated_at = now()
  where token = p_token
    and user_id = auth.uid();
$function$;

-- ---------------------------------------------------------------------
-- 8) Fonksiyon EXECUTE yetkileri
-- ---------------------------------------------------------------------
-- Önce herkesten al
revoke execute on function
  public.apply_referral_code(text),
  public.can_apply_referral_code(),
  public.claim_ad_reward(),
  public.complete_profile(text, text, text, boolean, text),
  public.generate_referral_code(),
  public.get_all_time_leaderboard(),
  public.get_closing_story(uuid),
  public.get_home_stories(),
  public.get_leaderboard(integer),
  public.get_monthly_leaderboard(),
  public.get_most_voted_stories(),
  public.get_my_story_vote_side_id(uuid),
  public.get_my_total_credits(),
  public.get_story_access(uuid),
  public.get_story_vote_results(uuid),
  public.get_user_story_stats(),
  public.get_user_unlocked_stories(uuid),
  public.get_user_vote_history(uuid),
  public.invoke_story_push_webhook(),
  public.is_admin(),
  public.notify_admins_on_new_user(),
  public.notify_custom_broadcast(),
  public.notify_new_story_published(),
  public.notify_story_closing(),
  public.notify_story_completed(),
  public.register_push_token(text, text),
  public.reward_referrer_after_referral_insert(),
  public.set_user_referral_code(),
  public.unlock_story(uuid),
  public.vote_story(uuid, uuid),
  public.save_push_token(text, text),
  public.deactivate_push_token(text)
from public, anon, authenticated;

-- Misafir + üye
grant execute on function
  public.get_home_stories(),
  public.get_closing_story(uuid),
  public.get_story_vote_results(uuid),
  public.get_most_voted_stories()
to anon, authenticated;

-- Sadece üye
grant execute on function
  public.can_apply_referral_code(),
  public.claim_ad_reward(),
  public.complete_profile(text, text, text, boolean, text),
  public.get_all_time_leaderboard(),
  public.get_monthly_leaderboard(),
  public.get_my_story_vote_side_id(uuid),
  public.get_my_total_credits(),
  public.get_story_access(uuid),
  public.get_user_story_stats(),
  public.get_user_unlocked_stories(uuid),
  public.get_user_vote_history(uuid),
  public.is_admin(),
  public.unlock_story(uuid),
  public.vote_story(uuid, uuid),
  public.save_push_token(text, text),
  public.deactivate_push_token(text)
to authenticated;

-- service_role her şeyi çağırabilsin (edge function / admin panel)
grant execute on all functions in schema public to service_role;

-- ---------------------------------------------------------------------
-- 9) Düzeltme: story_categories (anon) politikası users tablosuna alt sorgu
--    yapıyor. Tablo yetkisi olmadan politika "permission denied" veriyor ve
--    misafirlerde Keşfet + kategori listesi boş kalıyordu. users'ta anon için
--    SELECT politikası olmadığından RLS hiçbir satır döndürmez.
-- ---------------------------------------------------------------------
grant select on public.users to anon;
