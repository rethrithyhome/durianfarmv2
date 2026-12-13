-- Stamped ("ទូទាត់រួច / PAID") receipts kept in the app, so when a depot
-- asks to be paid again the stamped copy can be looked up.
--
-- * paid_stamps: one row per batch (date, depot, invoice/note, photo paths).
-- * Private bucket "paid-stamps": <farm_id>/<batch id>/<nn>.jpg
-- * Owner, general manager and finance manager can view and add;
--   only the owner can delete.

create table if not exists public.paid_stamps (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete cascade,
  stamp_date date not null,
  vendor_id uuid references public.vendors(id) on delete set null,
  vendor_name text,                       -- copy, kept if the depot is deleted
  invoice_no text,
  note text,
  photos text[] not null default '{}',    -- storage paths in "paid-stamps"
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists idx_paid_stamps_farm_date on public.paid_stamps (farm_id, stamp_date desc);
create index if not exists idx_paid_stamps_vendor on public.paid_stamps (vendor_id);

alter table public.paid_stamps enable row level security;

drop policy if exists "paid_stamps: select" on public.paid_stamps;
create policy "paid_stamps: select" on public.paid_stamps for select to authenticated
  using (farm_id = (select public.current_farm_id())
         and (select public.current_user_role()) in ('owner', 'general_manager', 'finance_manager'));
drop policy if exists "paid_stamps: insert" on public.paid_stamps;
create policy "paid_stamps: insert" on public.paid_stamps for insert to authenticated
  with check (farm_id = (select public.current_farm_id())
              and (select public.current_user_role()) in ('owner', 'general_manager', 'finance_manager'));
drop policy if exists "paid_stamps: delete" on public.paid_stamps;
create policy "paid_stamps: delete" on public.paid_stamps for delete to authenticated
  using (farm_id = (select public.current_farm_id())
         and (select public.current_user_role()) = 'owner');

grant select, insert, delete on public.paid_stamps to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('paid-stamps', 'paid-stamps', false, 5242880, array['image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "paid-stamps: read" on storage.objects;
create policy "paid-stamps: read" on storage.objects for select to authenticated
  using (bucket_id = 'paid-stamps'
         and (storage.foldername(name))[1] = (select public.current_farm_id())::text
         and (select public.current_user_role()) in ('owner', 'general_manager', 'finance_manager'));
drop policy if exists "paid-stamps: upload" on storage.objects;
create policy "paid-stamps: upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'paid-stamps'
              and (storage.foldername(name))[1] = (select public.current_farm_id())::text
              and (select public.current_user_role()) in ('owner', 'general_manager', 'finance_manager'));
drop policy if exists "paid-stamps: delete" on storage.objects;
create policy "paid-stamps: delete" on storage.objects for delete to authenticated
  using (bucket_id = 'paid-stamps'
         and (storage.foldername(name))[1] = (select public.current_farm_id())::text
         and (select public.current_user_role()) = 'owner');
-- Uploads use upsert (a retried save rewrites the same file), which needs update too.
drop policy if exists "paid-stamps: overwrite" on storage.objects;
create policy "paid-stamps: overwrite" on storage.objects for update to authenticated
  using (bucket_id = 'paid-stamps'
         and (storage.foldername(name))[1] = (select public.current_farm_id())::text
         and (select public.current_user_role()) in ('owner', 'general_manager', 'finance_manager'));
