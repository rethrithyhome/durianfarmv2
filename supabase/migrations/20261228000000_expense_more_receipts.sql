-- An invoice can have several pages. The first stays in receipt_url /
-- receipt_name; the others go here as [{"url": ..., "name": ...}].
-- Additive only: existing expenses keep their photo as it is.
alter table public.expenses
  add column if not exists more_receipts jsonb not null default '[]'::jsonb;
