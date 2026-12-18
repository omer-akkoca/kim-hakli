-- =====================================================================
-- AdMob ödüllü reklam Server-Side Verification (SSV)
-- Akış: AdMob → admob-ssv edge function (imza doğrulama) →
--       grant_ssv_ad_reward (service_role) → credit_transactions.
-- İstemci, reklamı gösterirken custom_data olarak bir nonce gönderir ve
-- sonucu get_ad_reward_status(nonce) ile sorgular.
-- app_config.ad_ssv_enabled = true yapılana kadar istemci eski
-- claim_ad_reward akışını kullanır (güvenli geçiş).
-- =====================================================================

alter table public.app_config
  add column if not exists ad_ssv_enabled boolean not null default false;

create table if not exists public.ad_reward_events (
  transaction_id text primary key,
  user_id uuid not null references public.users (id) on delete cascade,
  nonce text,
  ad_unit text,
  ad_network text,
  status text not null check (status in ('credited', 'limit_reached', 'invalid_user')),
  earned_credit integer not null default 0,
  remaining_ads integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists ad_reward_events_user_nonce_idx
  on public.ad_reward_events (user_id, nonce);

alter table public.ad_reward_events enable row level security;
revoke all on public.ad_reward_events from anon, authenticated;

-- ---------------------------------------------------------------------
-- Kredi verme (yalnızca edge function / service_role çağırır)
-- ---------------------------------------------------------------------
create or replace function public.grant_ssv_ad_reward(
  p_transaction_id text,
  p_user_id uuid,
  p_nonce text default null,
  p_ad_unit text default null,
  p_ad_network text default null
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_existing public.ad_reward_events%rowtype;
  v_ad_reward integer;
  v_today_ad_count integer;
  v_daily_limit constant integer := 10;
begin
  if p_transaction_id is null or length(p_transaction_id) = 0 then
    raise exception 'INVALID_TRANSACTION';
  end if;

  -- Aynı transaction tekrar gelirse (AdMob yeniden deneme) önceki sonuç döner.
  select * into v_existing from public.ad_reward_events where transaction_id = p_transaction_id;
  if found then
    return jsonb_build_object(
      'status', v_existing.status,
      'earned_credit', v_existing.earned_credit,
      'remaining_ads', v_existing.remaining_ads,
      'duplicate', true
    );
  end if;

  -- Kullanıcı satırını kilitle (eşzamanlı callback'lerde günlük limit güvenli kalsın).
  perform 1 from public.users where id = p_user_id and status = 'active' for update;
  if not found then
    insert into public.ad_reward_events (transaction_id, user_id, nonce, ad_unit, ad_network, status)
    select p_transaction_id, p_user_id, p_nonce, p_ad_unit, p_ad_network, 'invalid_user'
    where exists (select 1 from public.users where id = p_user_id)
    on conflict (transaction_id) do nothing;
    return jsonb_build_object('status', 'invalid_user', 'earned_credit', 0, 'remaining_ads', 0);
  end if;

  select ad_prize into v_ad_reward from public.app_config;
  if v_ad_reward is null then
    raise exception 'Ad prize configuration not found';
  end if;

  -- claim_ad_reward ile aynı kural: İstanbul saatine göre günde en fazla 10 ödül.
  select count(*) into v_today_ad_count
  from public.credit_transactions
  where user_id = p_user_id
    and transaction_type = 'ad_reward'
    and (earned_date at time zone 'Europe/Istanbul')::date = (now() at time zone 'Europe/Istanbul')::date;

  if v_today_ad_count >= v_daily_limit then
    insert into public.ad_reward_events (transaction_id, user_id, nonce, ad_unit, ad_network, status)
    values (p_transaction_id, p_user_id, p_nonce, p_ad_unit, p_ad_network, 'limit_reached')
    on conflict (transaction_id) do nothing;
    return jsonb_build_object('status', 'limit_reached', 'earned_credit', 0, 'remaining_ads', 0);
  end if;

  insert into public.credit_transactions (user_id, story_id, earned_credit, transaction_type, earned_date)
  values (p_user_id, null, v_ad_reward, 'ad_reward', now());

  insert into public.ad_reward_events (
    transaction_id, user_id, nonce, ad_unit, ad_network, status, earned_credit, remaining_ads
  )
  values (
    p_transaction_id, p_user_id, p_nonce, p_ad_unit, p_ad_network, 'credited',
    v_ad_reward, v_daily_limit - 1 - v_today_ad_count
  );

  return jsonb_build_object(
    'status', 'credited',
    'earned_credit', v_ad_reward,
    'remaining_ads', v_daily_limit - 1 - v_today_ad_count
  );
end;
$function$;

-- ---------------------------------------------------------------------
-- İstemcinin reklam sonucunu sorgulaması (yalnızca kendi kayıtları)
-- ---------------------------------------------------------------------
create or replace function public.get_ad_reward_status(p_nonce text)
returns jsonb
language sql
stable
security definer
set search_path to 'public'
as $function$
  select coalesce(
    (
      select jsonb_build_object(
        'status', e.status,
        'earned_credit', e.earned_credit,
        'remaining_ads', e.remaining_ads
      )
      from public.ad_reward_events e
      where e.user_id = auth.uid()
        and e.nonce = p_nonce
      order by e.created_at desc
      limit 1
    ),
    jsonb_build_object('status', 'pending')
  );
$function$;

revoke execute on function public.grant_ssv_ad_reward(text, uuid, text, text, text)
  from public, anon, authenticated;
grant execute on function public.grant_ssv_ad_reward(text, uuid, text, text, text) to service_role;

revoke execute on function public.get_ad_reward_status(text) from public, anon;
grant execute on function public.get_ad_reward_status(text) to authenticated, service_role;
