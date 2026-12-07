-- Monthly budget per expense category, in riel. NULL = no budget set.
-- Additive only; who can read/change it follows the existing
-- expense_categories policies (owner, general manager, finance manager).
alter table public.expense_categories
  add column if not exists monthly_budget numeric check (monthly_budget is null or monthly_budget >= 0);
