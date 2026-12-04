-- Vendors/depots (who expenses are bought from / owed to), editable
-- expense categories, and an invoice number on each expense.
-- Additive only: the legacy free-text expenses.vendor column is kept.

create table if not exists public.vendors (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete cascade,
  name text not null,
  phone text,
  address text,
  notes text,
  created_at timestamptz not null default now()
);
create unique index if not exists vendors_farm_name_uq on public.vendors (farm_id, lower(name));

create table if not exists public.expense_categories (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete cascade,
  key text not null,
  name text not null,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  unique (farm_id, key)
);

alter table public.expenses
  add column if not exists invoice_no text,
  add column if not exists vendor_id uuid references public.vendors(id) on delete set null;
create index if not exists expenses_vendor_id_idx on public.expenses (vendor_id);

-- Default categories (same keys the app used before, so history keeps its labels).
create or replace function public.seed_expense_categories(fid uuid)
returns void language sql security definer set search_path = public as $$
  insert into expense_categories (farm_id, key, name, sort_order)
  select fid, v.key, v.name, v.ord from (values
    ('seedling','ដើមកូន/សម្ភារៈដាំដុះ',1), ('fertilizer','ជី',2), ('pesticide','ថ្នាំបាញ់',3),
    ('labor','ប្រាក់ខែកម្មករ',4), ('equipment','ឧបករណ៍',5), ('transport','ដឹកជញ្ជូន',6),
    ('packaging','វេចខ្ចប់',7), ('salesCost','ចំណាយផ្នែកលក់',8), ('food','ម្ហូបអាហារ',9),
    ('fuel','ប្រេង/ម៉ាស៊ូត',10), ('services','សេវាកម្ម',11), ('other','ផ្សេងៗ',12)
  ) as v(key, name, ord)
  on conflict (farm_id, key) do nothing;
$$;
revoke execute on function public.seed_expense_categories(uuid) from public, anon, authenticated;
select public.seed_expense_categories(id) from public.farms;

create or replace function public.seed_expense_categories_trg()
returns trigger language plpgsql security definer set search_path = public as $$
begin perform seed_expense_categories(NEW.id); return NEW; end $$;
drop trigger if exists farms_seed_expense_categories on public.farms;
create trigger farms_seed_expense_categories after insert on public.farms
  for each row execute function public.seed_expense_categories_trg();
revoke execute on function public.seed_expense_categories_trg() from public, anon, authenticated;

-- Move existing free-text vendor names into the vendor list and link them.
insert into public.vendors (farm_id, name)
select distinct on (farm_id, lower(trim(vendor))) farm_id, trim(vendor)
from public.expenses where vendor is not null and trim(vendor) <> ''
on conflict do nothing;
update public.expenses e set vendor_id = v.id
from public.vendors v
where e.vendor_id is null and e.vendor is not null
  and v.farm_id = e.farm_id and lower(v.name) = lower(trim(e.vendor));

-- Row-level security: same people who handle expenses.
alter table public.vendors enable row level security;
alter table public.expense_categories enable row level security;

create policy "vendors: select" on public.vendors for select
  using (farm_id = current_farm_id() and current_user_role() = any (array['owner','general_manager','finance_manager']));
create policy "vendors: insert" on public.vendors for insert
  with check (farm_id = current_farm_id() and current_user_role() = any (array['owner','general_manager','finance_manager']));
create policy "vendors: update" on public.vendors for update
  using (farm_id = current_farm_id() and current_user_role() = any (array['owner','general_manager','finance_manager']));
create policy "vendors: delete" on public.vendors for delete
  using (farm_id = current_farm_id() and current_user_role() = any (array['owner','finance_manager']));

create policy "expense_categories: select" on public.expense_categories for select
  using (farm_id = current_farm_id() and current_user_role() = any (array['owner','general_manager','finance_manager']));
create policy "expense_categories: insert" on public.expense_categories for insert
  with check (farm_id = current_farm_id() and current_user_role() = any (array['owner','general_manager','finance_manager']));
create policy "expense_categories: update" on public.expense_categories for update
  using (farm_id = current_farm_id() and current_user_role() = any (array['owner','general_manager','finance_manager']));
create policy "expense_categories: delete" on public.expense_categories for delete
  using (farm_id = current_farm_id() and current_user_role() = any (array['owner','finance_manager']));

create trigger audit_vendors after insert or update or delete on public.vendors
  for each row execute function audit_trigger();
create trigger audit_expense_categories after insert or update or delete on public.expense_categories
  for each row execute function audit_trigger();
