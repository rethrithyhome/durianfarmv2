-- Weekly automatic backups (the Free plan has no database backups).
--
-- * Private bucket "backups": one gzip'd JSON copy of every farm table per
--   week, at <farm_id>/<YYYY-MM-DD>.json.gz. Written only by the
--   weekly-backup Edge Function (service role); only the farm's owner can
--   read (download) them.
-- * pg_cron runs weekly-backup every Sunday at 02:00 Cambodia time
--   (Saturday 19:00 UTC), authorized with the same Vault secret as the
--   daily reminders.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('backups', 'backups', false, 52428800, array['application/gzip'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "backups: owner reads own farm" on storage.objects;
create policy "backups: owner reads own farm" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'backups'
    and (storage.foldername(name))[1] = (select public.current_farm_id())::text
    and (select public.current_user_role()) = 'owner'
  );

select cron.unschedule('weekly-backup') where exists (select 1 from cron.job where jobname = 'weekly-backup');
select cron.schedule(
  'weekly-backup',
  '0 19 * * 6',
  $job$
    select net.http_post(
      url := 'https://wvjfixngudwgmqyevglq.supabase.co/functions/v1/weekly-backup',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'reminder_cron_secret')
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 120000
    );
  $job$
);
