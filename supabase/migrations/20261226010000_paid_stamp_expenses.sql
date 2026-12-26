-- Which expense each stamped photo came from. Same order as `photos`; an
-- entry is null when that photo was added by hand. Additive only.
alter table public.paid_stamps
  add column if not exists expense_ids uuid[] not null default '{}';
