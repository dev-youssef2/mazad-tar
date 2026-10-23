-- Mazad Tar — real notification center and lifecycle notifications.

create or replace function public.notify_user(
  p_user_id uuid,
  p_type text,
  p_title text,
  p_body text default '',
  p_link_path text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_user_id is null then return; end if;
  insert into public.notifications (user_id, type, title, body, link_path)
  values (p_user_id, p_type, p_title, coalesce(p_body, ''), p_link_path);
end;
$$;
revoke all on function public.notify_user(uuid, text, text, text, text) from public, anon, authenticated;

create or replace function public.notify_vehicle_status_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_admin record;
begin
  if old.status is not distinct from new.status then return new; end if;

  if new.status = 'pending_review' then
    for v_admin in select id from public.profiles where is_admin and status = 'active' loop
      perform public.notify_user(
        v_admin.id, 'vehicle_submitted', 'طلب سيارة جديد للمراجعة',
        'أرسل البائع سيارة جديدة وتحتاج إلى مراجعة.', '/admin/vehicles/' || new.id
      );
    end loop;
  elsif new.status = 'rejected' then
    perform public.notify_user(
      new.seller_id, 'vehicle_rejected', 'تم رفض السيارة',
      coalesce(nullif(new.rejection_reason, ''), 'يرجى مراجعة السيارة وتعديل البيانات أو الصور.'),
      '/dashboard/vehicles/' || new.id || '/edit'
    );
  elsif new.status = 'approved' then
    perform public.notify_user(
      new.seller_id, 'vehicle_approved', 'تم قبول السيارة',
      'تم اعتماد السيارة ويمكن للإدارة جدولة مزاد لها.', '/dashboard/vehicles/' || new.id
    );
  end if;
  return new;
end;
$$;

drop trigger if exists vehicles_notify_status_change on public.vehicles;
create trigger vehicles_notify_status_change
after update of status on public.vehicles
for each row execute function public.notify_vehicle_status_change();

create or replace function public.notify_auction_status_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_seller_id uuid;
  v_user_id uuid;
  v_title text;
begin
  if old.status is not distinct from new.status then return new; end if;
  select v.seller_id, v.title into v_seller_id, v_title
  from public.vehicles v where v.id = new.vehicle_id;

  if new.status = 'waiting_seller_approval' then
    perform public.notify_user(v_seller_id, 'auction_seller_decision', 'المزاد يحتاج قرارك',
      'انتهى المزاد وتوجد مزايدة تحتاج إلى موافقتك أو رفضك.', '/auctions/' || new.id);
  elsif new.status = 'waiting_admin_price_approval' then
    for v_user_id in select id from public.profiles where is_admin and status = 'active' loop
      perform public.notify_user(v_user_id, 'auction_price_review', 'سعر مزاد يحتاج اعتمادًا',
        coalesce(v_title, 'يوجد مزاد بانتظار اعتماد السعر.'), '/admin/auctions');
    end loop;
  elsif new.status = 'waiting_initial_payment' then
    perform public.notify_user(new.highest_bidder_id, 'payment_due', 'حان موعد الدفعة الأولى',
      'تم اعتماد السعر. راجع تفاصيل الدفعة الأولى والموعد النهائي.', '/my-bids');
  elsif new.status = 'waiting_remaining_payment' then
    perform public.notify_user(new.highest_bidder_id, 'payment_due', 'حان موعد الدفعة المتبقية',
      'تم تسجيل الدفعة الأولى. راجع موعد سداد المبلغ المتبقي.', '/my-bids');
  elsif new.status = 'waiting_ownership_transfer' then
    perform public.notify_user(new.highest_bidder_id, 'ownership_transfer', 'المزاد بانتظار نقل الملكية',
      'اكتملت الدفعات وباتت المعاملة بانتظار نقل الملكية.', '/my-bids');
  elsif new.status = 'ready_for_delivery' then
    perform public.notify_user(new.highest_bidder_id, 'ready_for_delivery', 'السيارة جاهزة للتسليم',
      'تم تسجيل نقل الملكية. تواصل مع الإدارة لإتمام التسليم.', '/my-bids');
  elsif new.status = 'completed' then
    perform public.notify_user(v_seller_id, 'auction_completed', 'اكتملت صفقة السيارة',
      'تم إتمام تسليم السيارة بنجاح.', '/dashboard/vehicles/' || new.vehicle_id);
    perform public.notify_user(new.highest_bidder_id, 'auction_completed', 'اكتملت الصفقة',
      'تم إتمام صفقة السيارة بنجاح.', '/my-bids');
  elsif new.status = 'auction_failed' then
    perform public.notify_user(v_seller_id, 'auction_failed', 'لم تكتمل الصفقة',
      coalesce(nullif(new.failed_reason, ''), 'انتهى المزاد دون إتمام الصفقة.'), '/dashboard/vehicles/' || new.vehicle_id);
    perform public.notify_user(new.highest_bidder_id, 'auction_failed', 'لم تكتمل الصفقة',
      coalesce(nullif(new.failed_reason, ''), 'لم تكتمل صفقة المزاد.'), '/my-bids');
  end if;
  return new;
end;
$$;

drop trigger if exists auction_sessions_notify_status_change on public.auction_sessions;
create trigger auction_sessions_notify_status_change
after update of status on public.auction_sessions
for each row execute function public.notify_auction_status_change();

notify pgrst, 'reload schema';
