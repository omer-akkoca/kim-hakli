-- Silinmiş (soft delete, users.status = 'deleted') hesaplar, ellerinde hâlâ geçerli bir
-- oturum token'ı olsa bile oy veremez, reklam kredisi alamaz ve push token kaydedemez.
-- unlock_story, complete_profile, apply_referral_code ve grant_ssv_ad_reward zaten
-- status = 'active' kontrolü yapıyor; sıralama RPC'leri silinmiş hesapları dışarıda bırakıyor.

-- ---------------------------------------------------------------------
-- vote_story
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
  if v_user_id is null then raise exception 'AUTH_REQUIRED'; end if;
  if exists (select 1 from public.users where id = v_user_id and status = 'deleted') then
    raise exception 'ACCOUNT_DELETED';
  end if;
  select status into v_story_status from public.stories where id = p_story_id;
  if v_story_status is null then raise exception 'STORY_NOT_FOUND'; end if;
  if v_story_status not in ('published', 'closing') then raise exception 'VOTING_CLOSED'; end if;
  select vote_prize into v_vote_reward_credit from public.app_config;
  if v_vote_reward_credit is null then raise exception 'Vote prize configuration not found'; end if;
  if not exists (select 1 from public.user_unlocked_stories where user_id = v_user_id and story_id = p_story_id) then
    raise exception 'STORY_NOT_UNLOCKED';
  end if;
  if exists (select 1 from public.story_votes where user_id = v_user_id and story_id = p_story_id) then
    raise exception 'ALREADY_VOTED';
  end if;
  if not exists (select 1 from public.story_sides where id = p_side_id and story_id = p_story_id) then
    raise exception 'INVALID_SIDE';
  end if;
  insert into public.story_votes (user_id, story_id, side_id) values (v_user_id, p_story_id, p_side_id);
  insert into public.credit_transactions (user_id, story_id, earned_credit, transaction_type, earned_date)
  values (v_user_id, p_story_id, v_vote_reward_credit, 'story_unlocked_and_vote_reward', now());
  return json_build_object('success', true, 'earned_credit', v_vote_reward_credit);
end;
$function$;

-- ---------------------------------------------------------------------
-- claim_ad_reward (SSV kapalıyken kullanılan eski yol)
-- ---------------------------------------------------------------------
create or replace function public.claim_ad_reward()
 returns jsonb
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  v_today_ad_count integer;
  v_ad_reward integer;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized';
  end if;

  select ad_prize into v_ad_reward from public.app_config;

  if v_ad_reward is null then
    raise exception 'Ad prize configuration not found';
  end if;

  -- Eşzamanlı isteklerde günlük limit için kullanıcı satırını kilitler;
  -- silinmiş hesaplar ödül alamaz.
  perform 1 from public.users where id = auth.uid() and status = 'active' for update;
  if not found then
    raise exception 'ACCOUNT_DELETED';
  end if;

  select count(*)
  into v_today_ad_count
  from public.credit_transactions
  where user_id = auth.uid()
    and transaction_type = 'ad_reward'
    and (earned_date at time zone 'Europe/Istanbul')::date =
        (now() at time zone 'Europe/Istanbul')::date;

  if v_today_ad_count >= 10 then
    return jsonb_build_object('success', false, 'remaining_ads', 0, 'earned_credit', 0);
  end if;

  insert into public.credit_transactions (user_id, story_id, earned_credit, transaction_type, earned_date)
  values (auth.uid(), null, v_ad_reward, 'ad_reward', now());

  return jsonb_build_object(
    'success', true,
    'remaining_ads', 9 - v_today_ad_count,
    'earned_credit', v_ad_reward
  );
end;
$function$;

-- ---------------------------------------------------------------------
-- save_push_token: silinmiş hesap cihaz token'ını yeniden etkinleştiremez
-- ---------------------------------------------------------------------
create or replace function public.save_push_token(p_token text, p_platform text)
 returns void
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare v_user_id uuid := auth.uid();
begin
  if v_user_id is null then raise exception 'AUTH_REQUIRED'; end if;
  if exists (select 1 from public.users where id = v_user_id and status = 'deleted') then
    raise exception 'ACCOUNT_DELETED';
  end if;
  if p_token is null or length(trim(p_token)) = 0 then raise exception 'INVALID_TOKEN'; end if;
  if p_platform not in ('android', 'ios') then raise exception 'INVALID_PLATFORM'; end if;
  insert into public.push_tokens (user_id, token, platform, is_active, last_seen_at, updated_at)
  values (v_user_id, trim(p_token), p_platform, true, now(), now())
  on conflict (token) do update set user_id = v_user_id, platform = excluded.platform, is_active = true, last_seen_at = now(), updated_at = now();
end;
$function$;

-- create or replace mevcut yetkileri korur; yine de açıkça yeniden tanımla.
revoke execute on function public.vote_story(uuid, uuid) from public, anon;
revoke execute on function public.claim_ad_reward() from public, anon;
revoke execute on function public.save_push_token(text, text) from public, anon;
grant execute on function public.vote_story(uuid, uuid) to authenticated, service_role;
grant execute on function public.claim_ad_reward() to authenticated, service_role;
grant execute on function public.save_push_token(text, text) to authenticated, service_role;
