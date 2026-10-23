-- Mazad Tar — QA ONLY: assign roles to manually-created Auth users
-- Project ref: vgqjjcqxjbusiwpwtazs
--
-- Do NOT add this file to schema.sql or migrations.
-- Do NOT run it on Production.
-- First create the three users in Supabase Authentication -> Users with
-- "Auto Confirm User" enabled, then run this file in the QA SQL Editor.

begin;

-- Fail before changing anything if one of the Auth-triggered profile rows is
-- missing. This normally means the user was not created in Authentication.
do $$
declare
  v_missing text;
begin
  select string_agg(expected.email, ', ' order by expected.email)
  into v_missing
  from (
    values
      ('seller@tar.com'::text),
      ('buyer@tar.com'::text),
      ('admin@tar.com'::text)
  ) as expected(email)
  where not exists (
    select 1
    from public.profiles profile
    where lower(profile.email) = lower(expected.email)
  );

  if v_missing is not null then
    raise exception 'QA profiles are missing: %. Create them in Authentication first.', v_missing;
  end if;
end;
$$;

update public.profiles
set
  is_buyer = true,
  is_seller = true,
  seller_type = 'individual',
  is_admin = false,
  status = 'active'
where lower(email) = 'seller@tar.com';

update public.profiles
set
  is_buyer = true,
  is_seller = false,
  seller_type = null,
  is_admin = false,
  status = 'active'
where lower(email) = 'buyer@tar.com';

update public.profiles
set
  is_buyer = true,
  is_seller = false,
  seller_type = null,
  is_admin = true,
  status = 'active'
where lower(email) = 'admin@tar.com';

commit;

select
  email,
  is_buyer,
  is_seller,
  seller_type,
  is_admin,
  status
from public.profiles
where lower(email) in (
  'seller@tar.com',
  'buyer@tar.com',
  'admin@tar.com'
)
order by email;
