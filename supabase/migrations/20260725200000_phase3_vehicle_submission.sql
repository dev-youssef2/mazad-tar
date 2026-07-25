-- Phase 3 — vehicle submission fields + review support

-- Extend document types
alter type public.doc_type add value if not exists 'registration';

-- Vehicle extended fields
alter table public.vehicles
  add column if not exists trim text not null default '',
  add column if not exists color text not null default '',
  add column if not exists vin text not null default '',
  add column if not exists plate_number text,
  add column if not exists transmission text not null default '',
  add column if not exists fuel_type text not null default '',
  add column if not exists engine text not null default '',
  add column if not exists drive_type text not null default '',
  add column if not exists description_ar text not null default '',
  add column if not exists description_en text not null default '',
  add column if not exists rejection_reason text;

-- Backfill from legacy description
update public.vehicles
set description_ar = description
where coalesce(description_ar, '') = '' and coalesce(description, '') <> '';

create index if not exists vehicles_status_seller_idx
  on public.vehicles (seller_id, status);

create index if not exists vehicles_pending_idx
  on public.vehicles (status)
  where status = 'pending_review';

-- Seller may only edit draft / rejected (app enforces too)
drop policy if exists "vehicles_update_owner_or_admin" on public.vehicles;

create policy "vehicles_update_owner_draft_or_admin"
  on public.vehicles for update
  using (
    public.is_admin()
    or (
      seller_id = auth.uid()
      and status in ('draft', 'rejected')
    )
  )
  with check (
    public.is_admin()
    or (
      seller_id = auth.uid()
      and status in ('draft', 'pending_review', 'rejected')
    )
  );

-- Admin atomic review
create or replace function public.admin_review_vehicle(
  p_vehicle_id uuid,
  p_action text,
  p_note text default ''
)
returns public.vehicles
language plpgsql
security definer
set search_path = public
as $$
declare
  v_admin uuid := auth.uid();
  v_vehicle public.vehicles%rowtype;
  v_new_status public.vehicle_status;
begin
  if v_admin is null or not public.is_admin() then
    raise exception 'forbidden';
  end if;

  if p_action not in ('approve', 'reject') then
    raise exception 'invalid_action';
  end if;

  if p_action = 'reject' and coalesce(trim(p_note), '') = '' then
    raise exception 'reject_reason_required';
  end if;

  select * into v_vehicle
  from public.vehicles
  where id = p_vehicle_id
  for update;

  if not found then
    raise exception 'vehicle_not_found';
  end if;

  if v_vehicle.status <> 'pending_review' then
    raise exception 'not_pending';
  end if;

  if p_action = 'approve' then
    v_new_status := 'approved';
  else
    v_new_status := 'rejected';
  end if;

  update public.vehicles
  set
    status = v_new_status,
    rejection_reason = case when p_action = 'reject' then trim(p_note) else null end,
    updated_at = now()
  where id = p_vehicle_id
  returning * into v_vehicle;

  insert into public.admin_review_logs (vehicle_id, admin_id, action, note)
  values (p_vehicle_id, v_admin, p_action, coalesce(trim(p_note), ''));

  return v_vehicle;
end;
$$;

revoke all on function public.admin_review_vehicle(uuid, text, text) from public;
grant execute on function public.admin_review_vehicle(uuid, text, text) to authenticated;
