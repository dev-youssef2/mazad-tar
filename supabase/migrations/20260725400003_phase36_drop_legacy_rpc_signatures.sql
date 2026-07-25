-- Drop old Phase 3.5 RPC signatures that conflict with hardened versions

drop function if exists public.join_auction_session(uuid);
drop function if exists public.close_auction_to_seller_approval(uuid, uuid, numeric);
drop function if exists public.seller_decide_auction(uuid, text, text);
drop function if exists public.admin_decide_price(uuid, text, text);
drop function if exists public.admin_mark_payment_received(uuid, text, numeric, text);
drop function if exists public.admin_mark_ownership_transferred(uuid, text);
drop function if exists public.admin_mark_vehicle_delivered(uuid, text);
drop function if exists public.request_refund(uuid, text);
drop function if exists public.admin_process_refund(uuid, text, text);
drop function if exists public.admin_schedule_auction(uuid, timestamptz, timestamptz, numeric, numeric, numeric);
drop function if exists public.admin_enable_reauction(uuid, text);
