-- Guard against recording the same spending twice. Additive only.
--
-- * period_start / period_end : set when one expense sums up several days
--   (a weekly total), so daily entries inside that range can be spotted.
-- * dup_ok : ids of other expenses a person has compared with this one and
--   confirmed to be different, so the pair is not reported again.
alter table public.expenses
  add column if not exists period_start date,
  add column if not exists period_end date,
  add column if not exists dup_ok uuid[] not null default '{}';

alter table public.expenses drop constraint if exists expenses_period_check;
alter table public.expenses add constraint expenses_period_check check (
  (period_start is null and period_end is null)
  or (period_start is not null and period_end is not null and period_start <= period_end)
);
