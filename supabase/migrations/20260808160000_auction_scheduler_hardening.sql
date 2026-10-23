-- Mazad Tar — auction scheduler hardening.
--
-- The scheduler is intentionally recoverable: a missed invocation must never
-- leave an auction stuck in scheduled/live forever, and a late scheduled
-- window must never be opened after its end time.

create or replace function public.start_auction_session(
  p_session_id uuid,
  p_idempotency_key text default null
)
returns public.auction_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session public.auction_sessions%rowtype;
  v_to text;
begin
  if not public.has_capability('schedule_auction') then
    raise exception 'forbidden';
  end if;

  select * into v_session
  from public.auction_sessions
  where id = p_session_id
  for update;
  if not found then raise exception 'session_not_found'; end if;

  -- A retry after a successful start is harmless. Every other state is
  -- terminal or controlled by a different lifecycle action.
  if v_session.status = 'live' then return v_session; end if;
  if v_session.status <> 'scheduled' then
    raise exception 'auction_not_schedulable';
  end if;

  if clock_timestamp() < v_session.starts_at then
    raise exception 'auction_not_started';
  end if;
  if clock_timestamp() >= v_session.ends_at then
    raise exception 'auction_expired';
  end if;

  v_to := public.assert_session_transition(v_session.status::text, 'start_live');

  update public.auction_sessions
  set status = v_to::public.auction_session_status,
      version = version + 1,
      updated_at = now()
  where id = p_session_id
  returning * into v_session;

  update public.vehicles
  set status = 'in_auction', updated_at = now()
  where id = v_session.vehicle_id
    and status not in ('sold', 'archived', 'withdrawn');

  perform public.log_settlement_event(
    v_session.id, null, 'start_live', 'scheduled', v_to, auth.uid(),
    coalesce(p_idempotency_key, 'scheduler:start:' || v_session.id::text),
    '{}'::jsonb
  );
  return v_session;
end;
$$;

-- Run every few minutes from a trusted cron endpoint. The database clock is
-- timestamptz/UTC; instants supplied by the admin UI are compared correctly
-- regardless of the viewer's local timezone.
create or replace function public.run_auction_scheduler(p_batch_size int default 100)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row record;
  v_opened int := 0;
  v_closed int := 0;
  v_missed int := 0;
  v_seller_timeout int := 0;
  v_payment_timeout int := 0;
  v_errors jsonb := '[]'::jsonb;
  v_limit int := greatest(1, least(coalesce(p_batch_size, 100), 500));
begin
  -- Only the service-role cron route (or an explicitly capable settlement
  -- worker) may run this job. The API route additionally requires CRON_SECRET.
  if auth.role() <> 'service_role'
     and not public.has_capability('settlement') then
    raise exception 'forbidden';
  end if;

  -- Recover scheduled sessions whose entire window was missed. They must not
  -- be started late; mark them failed and make the vehicle re-auctionable.
  for v_row in
    select id, vehicle_id
    from public.auction_sessions s
    where status = 'scheduled'
      and ends_at <= clock_timestamp()
    order by ends_at
    for update skip locked
    limit v_limit
  loop
    begin
      update public.auction_sessions
      set status = 'auction_failed',
          failed_reason = 'scheduler_missed_window',
          version = version + 1,
          updated_at = now()
      where id = v_row.id and status = 'scheduled';

      update public.vehicles
      set status = 'unsold',
          reauction_eligible = true,
          unsold_reason = 'scheduler_missed_window',
          updated_at = now()
      where id = v_row.vehicle_id
        and status not in ('sold', 'archived', 'withdrawn');

      update public.auction_participations
      set status = 'refund_available'
      where auction_session_id = v_row.id and status = 'reserved';

      perform public.log_settlement_event(
        v_row.id, null, 'scheduler_missed_window', 'scheduled',
        'auction_failed', auth.uid(), 'scheduler:missed:' || v_row.id::text,
        '{}'::jsonb
      );
      v_missed := v_missed + 1;
    exception when others then
      v_errors := v_errors || jsonb_build_array(jsonb_build_object(
        'job', 'missed_window', 'session_id', v_row.id, 'error', sqlerrm
      ));
    end;
  end loop;

  -- Start only sessions whose window is currently open. A concurrent cron
  -- worker locks the row first; the other worker then observes the new state.
  for v_row in
    select id
    from public.auction_sessions s
    where status = 'scheduled'
      and starts_at <= clock_timestamp()
      and ends_at > clock_timestamp()
    order by starts_at
    for update skip locked
    limit v_limit
  loop
    begin
      perform public.start_auction_session(
        v_row.id, 'scheduler:start:' || v_row.id::text
      );
      v_opened := v_opened + 1;
    exception when others then
      v_errors := v_errors || jsonb_build_array(jsonb_build_object(
        'job', 'start', 'session_id', v_row.id, 'error', sqlerrm
      ));
    end;
  end loop;

  -- Closing a live auction with bids deliberately transitions to seller
  -- approval, not completed. Settlement (seller decision, payments,
  -- ownership, delivery) is a separate audited workflow.
  for v_row in
    select
      s.id,
      s.bid_count,
      s.vehicle_id,
      exists (
        select 1
        from public.bids b
        where b.auction_session_id = s.id
          and b.status in ('accepted', 'winning')
      ) as has_valid_bid
    from public.auction_sessions s
    where s.status = 'live'
      and s.ends_at <= clock_timestamp()
    order by s.ends_at
    for update skip locked
    limit v_limit
  loop
    begin
      if v_row.has_valid_bid then
        perform public.close_auction_to_seller_approval(
          v_row.id, 'scheduler:close:' || v_row.id::text
        );
      else
        update public.auction_sessions
        set status = 'auction_failed',
            failed_reason = case
              when v_row.bid_count > 0 then 'no_valid_bids'
              else 'no_bids'
            end,
            version = version + 1,
            updated_at = now()
        where id = v_row.id and status = 'live';

        update public.vehicles
        set status = 'unsold',
            reauction_eligible = true,
            unsold_reason = case
              when v_row.bid_count > 0 then 'no_valid_bids'
              else 'no_bids'
            end,
            updated_at = now()
        where id = v_row.vehicle_id
          and status not in ('sold', 'archived', 'withdrawn');

        update public.auction_participations
        set status = 'refund_available'
        where auction_session_id = v_row.id and status = 'reserved';

        perform public.log_settlement_event(
          v_row.id, null,
          case when v_row.bid_count > 0 then 'close_no_valid_bids' else 'close_no_bids' end,
          'live', 'auction_failed', auth.uid(),
          'scheduler:close:' || v_row.id::text, '{}'::jsonb
        );
      end if;
      v_closed := v_closed + 1;
    exception when others then
      v_errors := v_errors || jsonb_build_array(jsonb_build_object(
        'job', 'close', 'session_id', v_row.id, 'error', sqlerrm
      ));
    end;
  end loop;

  if public.get_setting_numeric('seller_timeout_auto_reject', 1) = 1 then
    for v_row in
      select id
      from public.auction_sessions
      where status = 'waiting_seller_approval'
        and seller_decision_due_at is not null
        and seller_decision_due_at <= clock_timestamp()
      order by seller_decision_due_at
      for update skip locked
      limit v_limit
    loop
      begin
        perform public.seller_decide_auction(
          v_row.id, 'rejected', 'seller_decision_timeout',
          'scheduler:seller-timeout:' || v_row.id::text
        );
        v_seller_timeout := v_seller_timeout + 1;
      exception when others then
        v_errors := v_errors || jsonb_build_array(jsonb_build_object(
          'job', 'seller_timeout', 'session_id', v_row.id, 'error', sqlerrm
        ));
      end;
    end loop;
  end if;

  for v_row in
    select s.id
    from public.auction_sessions s
    where s.status in ('waiting_initial_payment', 'waiting_remaining_payment')
      and exists (
        select 1 from public.settlement_payments p
        where p.auction_session_id = s.id
          and p.status in ('pending', 'partial')
          and p.due_at is not null
          and p.due_at <= clock_timestamp()
      )
    order by s.id
    for update of s skip locked
    limit v_limit
  loop
    begin
      perform public.admin_forfeit_buyer(
        v_row.id, 'payment_timeout',
        'scheduler:payment-timeout:' || v_row.id::text
      );
      v_payment_timeout := v_payment_timeout + 1;
    exception when others then
      v_errors := v_errors || jsonb_build_array(jsonb_build_object(
        'job', 'payment_timeout', 'session_id', v_row.id, 'error', sqlerrm
      ));
    end;
  end loop;

  return jsonb_build_object(
    'opened', v_opened,
    'closed', v_closed,
    'missed_windows', v_missed,
    'seller_timeouts', v_seller_timeout,
    'payment_timeouts', v_payment_timeout,
    'errors', v_errors,
    'ran_at', clock_timestamp()
  );
end;
$$;

revoke all on function public.start_auction_session(uuid, text)
  from public, anon, authenticated;
grant execute on function public.start_auction_session(uuid, text)
  to authenticated, service_role;

revoke all on function public.run_auction_scheduler(int)
  from public, anon, authenticated;
grant execute on function public.run_auction_scheduler(int)
  to service_role;

notify pgrst, 'reload schema';
