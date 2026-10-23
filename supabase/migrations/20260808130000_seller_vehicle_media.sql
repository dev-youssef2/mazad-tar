-- Seller vehicle media: categorized images + one optional video.
-- Safe to run repeatedly on the QA project.

alter table public.vehicle_media
  add column if not exists media_category text not null default 'exterior';

update public.vehicle_media
set media_category = case when media_type = 'video' then 'other' else 'exterior' end
where media_category is null
   or media_category not in ('exterior', 'interior', 'engine', 'other');

alter table public.vehicle_media
  drop constraint if exists vehicle_media_category_check;
alter table public.vehicle_media
  add constraint vehicle_media_category_check
  check (media_category in ('exterior', 'interior', 'engine', 'other'));

-- A video cannot be used as the image cover. Keep only one legacy cover per car
-- before adding the race-safe uniqueness guard.
update public.vehicle_media set is_cover = false where media_type = 'video' and is_cover;
with ranked_covers as (
  select id, row_number() over (
    partition by vehicle_id order by sort_order, created_at, id
  ) as cover_rank
  from public.vehicle_media
  where is_cover
)
update public.vehicle_media m
set is_cover = false
from ranked_covers r
where m.id = r.id and r.cover_rank > 1;

create unique index if not exists vehicle_media_one_cover_idx
  on public.vehicle_media (vehicle_id) where is_cover;

alter table public.vehicle_media
  drop constraint if exists vehicle_media_cover_image_check;
alter table public.vehicle_media
  add constraint vehicle_media_cover_image_check
  check (not is_cover or media_type = 'image');

-- Keep the existing owner/state-bound storage policies. The public vehicle
-- media bucket now accepts a 50 MB video, while the app still caps images at 5 MB.
update storage.buckets
set file_size_limit = 52428800,
    allowed_mime_types = array[
      'image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm'
    ]
where id = 'vehicle-images';

create or replace function public.get_auction_room(p_session_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare v_result jsonb;
begin
  select jsonb_build_object(
    'session', jsonb_build_object(
      'id', s.id, 'vehicle_id', s.vehicle_id, 'status', s.status,
      'starts_at', s.starts_at, 'ends_at', s.ends_at,
      'starting_bid', s.starting_bid, 'current_bid', s.current_bid,
      'min_increment', s.min_increment, 'reservation_amount', s.reservation_amount,
      'bid_count', s.bid_count, 'participant_count', s.participant_count,
      'highest_bidder_label', case
        when s.highest_bidder_id is null then null
        when s.highest_bidder_id = auth.uid() then 'أنت'
        else 'مزايد ' || upper(substr(md5(s.id::text || ':' || s.highest_bidder_id::text), 1, 4))
      end,
      'extension_count', s.extension_count, 'max_extensions', s.max_extensions,
      'reserve_met', not exists (
        select 1 from public.auction_private_rules pr
        where pr.auction_session_id = s.id
          and pr.reserve_price is not null
          and s.current_bid < pr.reserve_price
      ),
      'seller_decision_due_at', s.seller_decision_due_at,
      'server_time', clock_timestamp()
    ),
    'vehicle', jsonb_build_object(
      'id', v.id, 'title', v.title, 'make', v.make, 'model', v.model,
      'year', v.year, 'mileage_km', v.mileage_km, 'city', v.city,
      'condition', v.condition, 'description_ar', v.description_ar,
      'description_en', v.description_en, 'body_type', v.body_type,
      'exterior_color', v.exterior_color, 'interior_color', v.interior_color,
      'transmission', v.transmission, 'fuel_type', v.fuel_type,
      'engine_size', v.engine_size, 'engine_size_unit', v.engine_size_unit,
      'engine_power_hp', v.engine_power_hp, 'regional_specs', v.regional_specs,
      'service_history', v.service_history, 'accident_history', v.accident_history,
      'paint_status', v.paint_status, 'chassis_status', v.chassis_status,
      'engine_status', v.engine_status, 'gearbox_status', v.gearbox_status,
      'features', v.features
    ),
    'seller', jsonb_build_object(
      'display_name', coalesce(
        nullif(p.business_name, ''), nullif(p.full_name, ''), 'اسم العارض غير منشور'
      ),
      'seller_type', p.seller_type, 'city', p.city
    ),
    'viewer', jsonb_build_object(
      'is_seller', v.seller_id = auth.uid(),
      'is_highest_bidder', s.highest_bidder_id = auth.uid()
    ),
    'media', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', m.id, 'url', m.url, 'is_cover', m.is_cover,
          'sort_order', m.sort_order, 'category', m.media_category
        ) order by m.sort_order
      )
      from public.vehicle_media m
      where m.vehicle_id = v.id and m.media_type = 'image'
    ), '[]'::jsonb),
    'video_url', (
      select m.url from public.vehicle_media m
      where m.vehicle_id = v.id and m.media_type = 'video'
      order by m.created_at desc limit 1
    ),
    'bids', coalesce((
      select jsonb_agg(x.item order by x.created_at desc) from (
        select b.created_at, jsonb_build_object(
          'id', b.id, 'amount', b.amount, 'created_at', b.created_at,
          'bidder_label', case
            when b.bidder_id = auth.uid() then 'أنت'
            else 'مزايد ' || upper(substr(md5(s.id::text || ':' || b.bidder_id::text), 1, 4))
          end,
          'is_mine', b.bidder_id = auth.uid()
        ) item
        from public.bids b
        where b.auction_session_id = s.id
        order by b.created_at desc limit 50
      ) x
    ), '[]'::jsonb),
    'participation', (
      select jsonb_build_object(
        'id', ap.id, 'status', ap.status, 'reserved_amount', ap.reserved_amount
      )
      from public.auction_participations ap
      where ap.auction_session_id = s.id and ap.user_id = auth.uid()
    )
  ) into v_result
  from public.auction_sessions s
  join public.vehicles v on v.id = s.vehicle_id
  join public.profiles p on p.id = v.seller_id
  where s.id = p_session_id and (
    s.status in ('scheduled','live','paused')
    or public.is_admin()
    or v.seller_id = auth.uid()
    or s.highest_bidder_id = auth.uid()
    or exists (
      select 1 from public.auction_participations ap
      where ap.auction_session_id = s.id and ap.user_id = auth.uid()
    )
  );
  if v_result is null then raise exception 'auction_not_found'; end if;
  return v_result;
end;
$$;

revoke all on function public.get_auction_room(uuid) from public;
grant execute on function public.get_auction_room(uuid) to anon, authenticated;

notify pgrst, 'reload schema';
