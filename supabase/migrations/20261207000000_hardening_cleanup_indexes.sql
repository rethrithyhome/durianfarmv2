-- Security hardening, cleanup of the removed Tasks feature, and indexes.

-- 1) Remove the Tasks feature's leftovers (UI removed earlier).
drop trigger if exists trg_notify_task_assigned on public.tasks;
drop trigger if exists audit_tasks on public.tasks;
drop function if exists public.notify_task_assigned();
drop table if exists public.tasks;

-- 2) Functions: pin search_path, and stop exposing internal functions as
--    callable RPC endpoints. current_* stay executable by signed-in users
--    because RLS policies call them as the user.
alter function public.handle_new_user() set search_path = public;
alter function public.audit_summary(jsonb) set search_path = public;

revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.audit_trigger() from public, anon, authenticated;
revoke execute on function public.audit_summary(jsonb) from public, anon, authenticated;
revoke execute on function public.seed_expense_categories(uuid) from public, anon, authenticated;
revoke execute on function public.seed_expense_categories_trg() from public, anon, authenticated;
revoke execute on function public.current_farm_id() from public, anon;
revoke execute on function public.current_user_role() from public, anon;
revoke execute on function public.current_plots() from public, anon;
grant execute on function public.current_farm_id() to authenticated;
grant execute on function public.current_user_role() to authenticated;
grant execute on function public.current_plots() to authenticated;

-- 3) RLS: evaluate auth.uid() once per query instead of once per row.
alter policy "profiles: read own farm" on public.profiles using ((farm_id = current_farm_id()) or (id = (select auth.uid())));
alter policy "profiles: self update" on public.profiles using (id = (select auth.uid()));
alter policy "push: delete own" on public.push_subscriptions using (user_id = (select auth.uid()));
alter policy "push: select own" on public.push_subscriptions using (user_id = (select auth.uid()));
alter policy "push: update own" on public.push_subscriptions using (user_id = (select auth.uid()));
alter policy "push: upsert own" on public.push_subscriptions with check ((farm_id = current_farm_id()) and ((user_id = (select auth.uid())) or (user_id is null)));

-- 4) Index foreign keys used for joins / cascades.
create index if not exists idx_batch_events_yield_event on public.batch_yield_events (yield_event_id);
create index if not exists idx_care_logs_farm on public.care_logs (farm_id);
create index if not exists idx_care_logs_worker on public.care_logs (worker_id);
create index if not exists idx_expenses_tree on public.expenses (tree_id);
create index if not exists idx_batches_created_by on public.harvest_batches (created_by);
create index if not exists idx_payroll_expense on public.payroll_payments (expense_id);
create index if not exists idx_sale_locations_farm on public.sale_locations (farm_id);
create index if not exists idx_sales_customer on public.sales (customer_id);
create index if not exists idx_sales_location on public.sales (location_id);
create index if not exists idx_cycles_farm on public.yield_cycles (farm_id);
create index if not exists idx_events_destination on public.yield_events (destination);
create index if not exists idx_events_farm on public.yield_events (farm_id);
create index if not exists idx_events_worker on public.yield_events (worker_id);
