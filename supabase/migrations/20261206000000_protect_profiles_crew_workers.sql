-- 1) Close a privilege-escalation hole: the "profiles: self update" policy
--    let any signed-in user update their own row — including role,
--    farm_id, plots and status (e.g. promote themselves to owner, or
--    attach themselves to another farm). Only a farm owner may change
--    those fields; everyone else can still edit their name/phone/photo.
--    Also stop the last owner of a farm from being demoted or removed,
--    so a farm can never be locked out.
create or replace function public.protect_profile_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  caller_role text;
  caller_farm uuid;
  other_owners int;
begin
  -- Service role / SQL editor / internal definer functions: no caller.
  if auth.uid() is null then
    return coalesce(new, old);
  end if;

  select role, farm_id into caller_role, caller_farm from profiles where id = auth.uid();

  if tg_op = 'UPDATE' then
    if (new.role is distinct from old.role
        or new.farm_id is distinct from old.farm_id
        or new.plots is distinct from old.plots
        or new.status is distinct from old.status)
       and not (caller_role = 'owner' and old.farm_id = caller_farm and new.farm_id = caller_farm) then
      raise exception 'មានតែម្ចាស់ចំការទេ ដែលអាចប្តូរតួនាទី/សិទ្ធិអ្នកប្រើប្រាស់' using errcode = '42501';
    end if;
  end if;

  if old.role = 'owner' and (tg_op = 'DELETE' or new.role is distinct from 'owner' or new.status is distinct from old.status and new.status <> 'active') then
    select count(*) into other_owners from profiles
      where farm_id = old.farm_id and role = 'owner' and id <> old.id and coalesce(status, 'active') = 'active';
    if other_owners = 0 then
      raise exception 'មិនអាចដកសិទ្ធិម្ចាស់ចំការចុងក្រោយបានទេ' using errcode = '42501';
    end if;
  end if;

  return coalesce(new, old);
end;
$$;

drop trigger if exists protect_profile_fields on public.profiles;
create trigger protect_profile_fields
  before update or delete on public.profiles
  for each row execute function public.protect_profile_fields();

revoke execute on function public.protect_profile_fields() from public, anon, authenticated;

-- 2) Team leads record crew hours, but RLS on `workers` only lets
--    owner / managers read it (the table holds wages and ID documents),
--    so their worker list was empty. Give crew roles a read-only list of
--    the basics (no wage, no ID document, no phone).
create or replace function public.crew_workers()
returns table (id uuid, name text, "position" text, specialty text, plot text, status text, photo_url text, wage_type text, daily_rate_mode text, created_at timestamptz)
language sql
stable
security definer
set search_path = public
as $$
  select w.id, w.name, w.position, w.specialty, w.plot, w.status::text, w.photo_url, w.wage_type::text, w.daily_rate_mode::text, w.created_at
  from workers w
  where w.farm_id = current_farm_id()
    and current_user_role() in ('team_lead', 'skilled_worker')
  order by w.created_at desc
$$;

revoke execute on function public.crew_workers() from public, anon;
grant execute on function public.crew_workers() to authenticated;
