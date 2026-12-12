-- Daily attendance sheet (replaces the paper book).
--
-- * workers.team               — the crew / farm a daily worker belongs to
-- * workers.default_day_amount — a full day's pay (✓ on paper), e.g. 25,000
--   or 30,000. Seeded from wage_rate where that was already set.
-- * crew_workers() now also returns those two, so team leads can take
--   attendance for everyone.
-- * A day already paid out (work_logs.payment_id set) can't have its
--   amount changed by a later save: the update keeps the old values. This
--   matters for whole-day bulk saves and for offline saves that sync late.

alter table public.workers
  add column if not exists team text,
  add column if not exists default_day_amount numeric;

alter table public.workers drop constraint if exists workers_default_day_amount_check;
alter table public.workers add constraint workers_default_day_amount_check check (default_day_amount is null or default_day_amount >= 0);

update public.workers
   set default_day_amount = wage_rate
 where default_day_amount is null and daily_rate_mode = 'daily' and wage_rate > 0;

create index if not exists idx_work_logs_farm_date on public.work_logs (farm_id, date);

drop function if exists public.crew_workers();
create function public.crew_workers()
returns table(id uuid, name text, "position" text, specialty text, plot text, status text, photo_url text,
              wage_type text, daily_rate_mode text, created_at timestamptz, team text, default_day_amount numeric)
language sql stable security definer set search_path to 'public' as $$
  select w.id, w.name, w.position, w.specialty, w.plot, w.status::text, w.photo_url, w.wage_type::text,
         w.daily_rate_mode::text, w.created_at, w.team, w.default_day_amount
  from workers w
  where w.farm_id = current_farm_id()
    and current_user_role() in ('team_lead', 'skilled_worker')
  order by w.created_at desc
$$;
revoke all on function public.crew_workers() from public, anon;
grant execute on function public.crew_workers() to authenticated, service_role;

create or replace function public.work_logs_keep_paid()
returns trigger language plpgsql set search_path = '' as $$
begin
  if old.payment_id is not null and new.payment_id is not distinct from old.payment_id then
    new.day_amount := old.day_amount;
    new.hours := old.hours;
    new.worked := old.worked;
  end if;
  return new;
end $$;

drop trigger if exists work_logs_keep_paid on public.work_logs;
create trigger work_logs_keep_paid before update on public.work_logs
  for each row execute function public.work_logs_keep_paid();
