-- Debt tracking: customers who buy on credit, and due dates on both sides.
-- Purely additive — every existing sale stays "paid", nothing else changes.

alter table public.sales
  add column if not exists paid boolean not null default true,  -- false = customer still owes
  add column if not exists amount_paid numeric not null default 0, -- received so far while unpaid (sale currency)
  add column if not exists paid_date date,                        -- when fully settled
  add column if not exists due_date date;                         -- promised payment date

alter table public.expenses
  add column if not exists due_date date;                         -- when we promised to pay the depot

create index if not exists sales_unpaid_idx on public.sales (farm_id) where not paid;
create index if not exists expenses_unpaid_idx on public.expenses (farm_id) where not paid;
