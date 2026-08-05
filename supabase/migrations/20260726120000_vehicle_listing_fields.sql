-- =============================================================================
-- Vehicle listing fields — Qeemah functional parity (additive / idempotent)
-- Safe to re-run. Does NOT touch settlement / wallet / auction RPCs.
-- =============================================================================

-- One column per statement (safe on existing Supabase projects)
alter table public.vehicles add column if not exists body_type text not null default '';
alter table public.vehicles add column if not exists exterior_color text not null default '';
alter table public.vehicles add column if not exists interior_color text not null default '';
alter table public.vehicles add column if not exists odometer_value int not null default 0;
alter table public.vehicles add column if not exists odometer_unit text not null default 'km';
alter table public.vehicles add column if not exists engine_size numeric(10, 2);
alter table public.vehicles add column if not exists engine_size_unit text not null default 'L';
alter table public.vehicles add column if not exists engine_power_hp int;
alter table public.vehicles add column if not exists cylinders int;
alter table public.vehicles add column if not exists doors int;
alter table public.vehicles add column if not exists seats int;
alter table public.vehicles add column if not exists regional_specs text not null default '';
alter table public.vehicles add column if not exists keys_count int;
alter table public.vehicles add column if not exists owners_count int;
alter table public.vehicles add column if not exists service_history text not null default '';
alter table public.vehicles add column if not exists accident_history text not null default '';
alter table public.vehicles add column if not exists paint_status text not null default '';
alter table public.vehicles add column if not exists chassis_status text not null default '';
alter table public.vehicles add column if not exists engine_status text not null default '';
alter table public.vehicles add column if not exists gearbox_status text not null default '';
alter table public.vehicles add column if not exists has_warranty boolean not null default false;
alter table public.vehicles add column if not exists warranty_details text not null default '';
alter table public.vehicles add column if not exists registration_expiry date;
alter table public.vehicles add column if not exists features text[] not null default '{}';
alter table public.vehicles add column if not exists import_status text not null default '';

-- Backfill from legacy columns (idempotent)
update public.vehicles
set exterior_color = color
where (exterior_color is null or exterior_color = '')
  and color is not null
  and color <> '';

update public.vehicles
set odometer_value = mileage_km
where (odometer_value is null or odometer_value = 0)
  and mileage_km > 0;

-- Filter / search indexes (idempotent)
create index if not exists vehicles_make_idx on public.vehicles (make);
create index if not exists vehicles_model_idx on public.vehicles (model);
create index if not exists vehicles_body_type_idx on public.vehicles (body_type);
create index if not exists vehicles_fuel_type_idx on public.vehicles (fuel_type);
create index if not exists vehicles_year_idx on public.vehicles (year);
create index if not exists vehicles_city_idx on public.vehicles (city);
create index if not exists vehicles_regional_specs_idx on public.vehicles (regional_specs);
create index if not exists vehicles_transmission_idx on public.vehicles (transmission);
create index if not exists vehicles_drive_type_idx on public.vehicles (drive_type);
create index if not exists vehicles_condition_idx on public.vehicles (condition);
create index if not exists vehicles_features_gin_idx on public.vehicles using gin (features);
