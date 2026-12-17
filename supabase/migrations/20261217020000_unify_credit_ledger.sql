-- =====================================================================
-- Kredi ekonomisi: tek defter (credit_transactions)
--
-- Önceden: bakiye = sum(credit_transactions) olarak gösteriliyordu, ancak
-- unlock_story harcamayı users.credit_count üzerinden yapıyordu (oy/reklam
-- ödülleri bu alanı artırmıyordu). Gösterilen bakiye ile harcanabilir bakiye
-- farklıydı.
--
-- Şimdi:
--   * Bakiye = sum(credit_transactions.earned_credit) (get_my_total_credits değişmedi)
--   * Hikaye kilidi açmak negatif bir 'story_unlock' kaydı yazar.
--   * Sıralamalar harcamaları saymaz (yalnızca kazanılan krediler).
--   * users.credit_count artık kullanılmıyor (eski alan, geriye uyumluluk için duruyor).
-- =====================================================================

-- 1) story_unlock işlem tipine izin ver (her zaman negatif tutar)
alter table public.credit_transactions
  drop constraint credit_transactions_transaction_type_credit_check;

alter table public.credit_transactions
  add constraint credit_transactions_transaction_type_credit_check check (
    (
      transaction_type = any (array[
        'story_vote_reward', 'story_unlocked_and_vote_reward', 'ad_reward',
        'referral_reward', 'referral_vote_bonus'
      ])
      and earned_credit > 0
    )
    or (transaction_type = 'admin_adjustment' and earned_credit <> 0)
    or (transaction_type = 'story_unlock' and earned_credit < 0)
  );

comment on column public.users.credit_count is
  'KULLANILMIYOR. Bakiye credit_transactions toplamıdır (get_my_total_credits).';

-- 2) unlock_story: bakiye ve harcama credit_transactions üzerinden
create or replace function public.unlock_story(p_story_id uuid)
returns json
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_user_id uuid := auth.uid();
  v_credit_cost int;
  v_balance int;
  v_user_role text;
begin
  if v_user_id is null then
    raise exception 'AUTH_REQUIRED';
  end if;

  select credit_cost into v_credit_cost
  from public.stories
  where id = p_story_id
    and status in ('published', 'closing');

  if v_credit_cost is null then
    raise exception 'STORY_NOT_FOUND';
  end if;

  -- Aynı kullanıcının eşzamanlı isteklerinde çift harcamayı önlemek için kullanıcı satırını kilitle.
  select role into v_user_role
  from public.users
  where id = v_user_id and status = 'active'
  for update;

  if v_user_role is null then
    raise exception 'USER_NOT_FOUND';
  end if;

  select coalesce(sum(earned_credit), 0)::int into v_balance
  from public.credit_transactions
  where user_id = v_user_id;

  if exists (
    select 1 from public.user_unlocked_stories
    where user_id = v_user_id and story_id = p_story_id
  ) then
    return json_build_object(
      'success', true,
      'already_unlocked', true,
      'credits_spent', 0,
      'remaining_credit', v_balance
    );
  end if;

  -- Admin ve ücretsiz hikayeler: kayıt açılır, kredi harcanmaz.
  if v_user_role = 'admin' or v_credit_cost <= 0 then
    insert into public.user_unlocked_stories (user_id, story_id, credits_spent)
    values (v_user_id, p_story_id, 0);

    return json_build_object(
      'success', true,
      'already_unlocked', false,
      'credits_spent', 0,
      'remaining_credit', v_balance
    );
  end if;

  if v_balance < v_credit_cost then
    raise exception 'INSUFFICIENT_CREDIT';
  end if;

  insert into public.credit_transactions (user_id, story_id, earned_credit, transaction_type, earned_date)
  values (v_user_id, p_story_id, -v_credit_cost, 'story_unlock', now());

  insert into public.user_unlocked_stories (user_id, story_id, credits_spent)
  values (v_user_id, p_story_id, v_credit_cost);

  return json_build_object(
    'success', true,
    'already_unlocked', false,
    'credits_spent', v_credit_cost,
    'remaining_credit', v_balance - v_credit_cost
  );
end;
$function$;

-- 3) Davet ödülü artık users.credit_count'a yazmaz (yalnızca defter)
create or replace function public.reward_referrer_after_referral_insert()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_reward_amount integer := 100;
begin
  if not exists (
    select 1 from public.users where id = new.referrer_user_id and status = 'active'
  ) then
    raise exception 'Davet eden kullanıcı bulunamadı veya aktif değil.';
  end if;

  insert into public.credit_transactions (user_id, story_id, earned_credit, transaction_type, earned_date)
  values (new.referrer_user_id, null, v_reward_amount, 'referral_reward', now());

  return new;
end;
$function$;

-- 4) Sıralamalar: harcamalar sayılmaz; iki sıralama da yalnızca 'user' rolündeki aktif hesapları içerir
create or replace function public.get_all_time_leaderboard()
returns jsonb
language sql
stable
security definer
set search_path to 'public'
as $function$
  with ranked_users as (
    select
      u.id,
      u.full_name,
      u.avatar_path,
      u.avatar_url,
      coalesce(sum(ct.earned_credit), 0) as total_earned_credit,
      row_number() over (
        order by coalesce(sum(ct.earned_credit), 0) desc, u.created_at asc, u.id asc
      ) as "order"
    from public.users u
    left join public.credit_transactions ct
      on ct.user_id = u.id
      and ct.transaction_type <> 'story_unlock'
    where u.role = 'user'
      and u.status = 'active'
    group by u.id, u.full_name, u.avatar_path, u.avatar_url, u.created_at
  ),
  leaderboard as (
    select id, full_name, avatar_path, avatar_url, total_earned_credit, "order"
    from ranked_users
    where "order" <= 10
  ),
  current_user_data as (
    select id, full_name, avatar_path, avatar_url, total_earned_credit, "order"
    from ranked_users
    where id = auth.uid() and "order" > 10
  )
  select jsonb_build_object(
    'leaderboard',
    coalesce((select jsonb_agg(to_jsonb(l) order by l."order") from leaderboard l), '[]'::jsonb),
    'current_user',
    (select to_jsonb(c) from current_user_data c)
  );
$function$;

create or replace function public.get_monthly_leaderboard()
returns jsonb
language sql
stable
security definer
set search_path to 'public'
as $function$
  with month_bounds as (
    select
      (date_trunc('month', now() at time zone 'Europe/Istanbul') at time zone 'Europe/Istanbul')
        as month_start,
      ((date_trunc('month', now() at time zone 'Europe/Istanbul') + interval '1 month')
        at time zone 'Europe/Istanbul') as next_month_start
  ),
  ranked_users as (
    select
      u.id,
      u.full_name,
      u.avatar_path,
      u.avatar_url,
      coalesce(sum(ct.earned_credit), 0) as total_earned_credit,
      row_number() over (
        order by coalesce(sum(ct.earned_credit), 0) desc, u.created_at asc, u.id asc
      ) as "order"
    from public.users u
    cross join month_bounds mb
    left join public.credit_transactions ct
      on ct.user_id = u.id
      and ct.transaction_type <> 'story_unlock'
      and ct.earned_date >= mb.month_start
      and ct.earned_date < mb.next_month_start
    where u.role = 'user'
      and u.status = 'active'
    group by u.id, u.full_name, u.avatar_path, u.avatar_url, u.created_at
  ),
  leaderboard as (
    select id, full_name, avatar_path, avatar_url, total_earned_credit, "order"
    from ranked_users
    where "order" <= 10
  ),
  current_user_data as (
    select id, full_name, avatar_path, avatar_url, total_earned_credit, "order"
    from ranked_users
    where id = auth.uid() and "order" > 10
  )
  select jsonb_build_object(
    'leaderboard',
    coalesce((select jsonb_agg(to_jsonb(l) order by l."order") from leaderboard l), '[]'::jsonb),
    'current_user',
    (select to_jsonb(c) from current_user_data c)
  );
$function$;

-- create or replace mevcut yetkileri korur; yine de açıkça belirt.
revoke execute on function public.unlock_story(uuid) from public, anon;
grant execute on function public.unlock_story(uuid) to authenticated;
revoke execute on function public.get_all_time_leaderboard(), public.get_monthly_leaderboard()
  from public, anon;
grant execute on function public.get_all_time_leaderboard(), public.get_monthly_leaderboard()
  to authenticated;
revoke execute on function public.reward_referrer_after_referral_insert()
  from public, anon, authenticated;
