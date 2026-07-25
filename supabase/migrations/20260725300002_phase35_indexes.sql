-- Expand "one open session per vehicle" for full lifecycle

drop index if exists public.auction_sessions_one_open_per_vehicle_idx;

create unique index auction_sessions_one_open_per_vehicle_idx
  on public.auction_sessions (vehicle_id)
  where status in (
    'scheduled',
    'live',
    'paused',
    'highest_bid',
    'waiting_seller_approval',
    'seller_accepted',
    'waiting_initial_payment',
    'waiting_remaining_payment',
    'waiting_ownership_transfer',
    'ready_for_delivery'
  );
