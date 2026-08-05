-- Fix: Security Definer View advisory on public.platform_constants
-- This view only exposes non-sensitive platform defaults already readable
-- via platform_settings RLS (anon + authenticated SELECT).
-- SECURITY DEFINER is NOT required → use SECURITY INVOKER.

drop view if exists public.platform_constants;

create view public.platform_constants
with (security_invoker = true)
as
select
  coalesce(
    (select value_numeric from public.platform_settings where key = 'default_deposit_sar'),
    2500
  )::numeric(14, 2) as default_deposit_sar,
  coalesce(
    (select value_numeric from public.platform_settings where key = 'initial_payment_percent'),
    30
  )::numeric(5, 2) as initial_payment_percent,
  'SAR'::text as currency;

comment on view public.platform_constants is
  'Public read-only platform defaults. SECURITY INVOKER — respects platform_settings RLS.';

-- Allow API roles to select the view (same as settings read policy intent)
grant select on public.platform_constants to anon, authenticated, service_role;
