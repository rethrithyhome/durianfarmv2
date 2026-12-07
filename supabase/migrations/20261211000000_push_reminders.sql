-- Daily phone reminders.
--
-- * VAPID keys for Web Push live in Supabase Vault (encrypted), created by
--   the send-push function on first use — nobody has to copy keys around.
-- * pg_cron calls the daily-reminders Edge Function every morning at
--   07:05 Cambodia time (00:05 UTC). The call carries a random secret that
--   is also kept in Vault, so nobody else can trigger the reminders.
-- Only the service role may call the helper functions below.

create extension if not exists pg_cron;

create or replace function public.push_vapid_keys()
returns jsonb language sql security definer set search_path = '' as $$
  select decrypted_secret::jsonb from vault.decrypted_secrets where name = 'push_vapid_keys' limit 1;
$$;

create or replace function public.push_save_vapid_keys(keys jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare existing jsonb;
begin
  select decrypted_secret::jsonb into existing from vault.decrypted_secrets where name = 'push_vapid_keys' limit 1;
  if existing is not null then return existing; end if;   -- first writer wins
  perform vault.create_secret(keys::text, 'push_vapid_keys', 'Web Push VAPID key pair');
  return keys;
end $$;

create or replace function public.push_check_cron_secret(secret text)
returns boolean language sql security definer set search_path = '' as $$
  -- $1, not "secret": vault.decrypted_secrets has its own column named secret.
  select exists (select 1 from vault.decrypted_secrets d where d.name = 'reminder_cron_secret' and d.decrypted_secret = $1);
$$;

revoke all on function public.push_vapid_keys() from public, anon, authenticated;
revoke all on function public.push_save_vapid_keys(jsonb) from public, anon, authenticated;
revoke all on function public.push_check_cron_secret(text) from public, anon, authenticated;
grant execute on function public.push_vapid_keys() to service_role;
grant execute on function public.push_save_vapid_keys(jsonb) to service_role;
grant execute on function public.push_check_cron_secret(text) to service_role;

-- Random shared secret for the cron call (generated here, never shown).
do $$
begin
  if not exists (select 1 from vault.secrets where name = 'reminder_cron_secret') then
    perform vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'reminder_cron_secret', 'Authorizes the daily-reminders cron call');
  end if;
end $$;

-- 07:05 Asia/Phnom_Penh every day.
select cron.unschedule('daily-reminders') where exists (select 1 from cron.job where jobname = 'daily-reminders');
select cron.schedule(
  'daily-reminders',
  '5 0 * * *',
  $job$
    select net.http_post(
      url := 'https://wvjfixngudwgmqyevglq.supabase.co/functions/v1/daily-reminders',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'reminder_cron_secret')
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 30000
    );
  $job$
);
