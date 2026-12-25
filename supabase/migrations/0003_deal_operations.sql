-- The only write path. Each function runs in one transaction: it locks the deal,
-- authorizes the caller, validates, updates the deal and appends history.
-- SECURITY DEFINER is needed because callers have no table write privileges;
-- every function therefore authorizes through private.lock_own_deal() first.

-- Deadlines are business days in the market the deals are in, not in UTC.
create function private.business_today()
returns date
language sql
stable
set search_path = ''
as $$ select (now() at time zone 'America/Chicago')::date $$;

-- A due date is stored as 17:00 business time on that day.
create function private.due_instant(p_day date)
returns timestamptz
language sql
stable
set search_path = ''
as $$ select (p_day + time '17:00') at time zone 'America/Chicago' $$;

create function private.lock_own_deal(p_deal_id uuid)
returns public.deals
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_deal public.deals;
begin
  if v_actor is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = 'P0001';
  end if;

  if not exists (select 1 from public.profiles where id = v_actor and role = 'agent') then
    raise exception 'READ_ONLY_ROLE' using errcode = 'P0001';
  end if;

  if (select count(*) from public.deal_activities
      where actor_id = v_actor and created_at > now() - interval '1 minute') >= 30 then
    raise exception 'TOO_MANY_CHANGES' using errcode = 'P0001';
  end if;

  select * into v_deal from public.deals
  where id = p_deal_id and owner_id = v_actor
  for update;

  -- Same answer for "does not exist" and "not yours", so IDs cannot be probed.
  if not found then
    raise exception 'DEAL_NOT_FOUND' using errcode = 'P0001';
  end if;

  return v_deal;
end;
$$;

create function private.clean_text(p_text text, p_max integer)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_text text := nullif(btrim(p_text, E' \t\r\n'), '');
begin
  if char_length(v_text) > p_max then
    raise exception 'TEXT_TOO_LONG' using errcode = 'P0001';
  end if;
  return v_text;
end;
$$;

create function public.move_deal_stage(
  p_deal_id uuid,
  p_expected_stage public.deal_stage,
  p_new_stage public.deal_stage,
  p_note text default null,
  p_expected_close_on date default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_deal public.deals := private.lock_own_deal(p_deal_id);
  v_note text := private.clean_text(p_note, 1000);
  v_requires_reason boolean;
  v_ended boolean := p_new_stage in ('CLOSED', 'LOST');
begin
  -- The user decided based on a stage that is no longer current (second tab, double click).
  if v_deal.stage is distinct from p_expected_stage then
    raise exception 'STAGE_CONFLICT' using errcode = 'P0001';
  end if;

  select requires_reason into v_requires_reason
  from private.stage_transitions
  where from_stage = v_deal.stage and to_stage = p_new_stage;
  if not found then
    raise exception 'INVALID_TRANSITION' using errcode = 'P0001';
  end if;

  if v_requires_reason and v_note is null then
    raise exception 'REASON_REQUIRED' using errcode = 'P0001';
  end if;

  if p_new_stage = 'UNDER_CONTRACT'
     and (p_expected_close_on is null
          or p_expected_close_on < private.business_today()
          or p_expected_close_on > private.business_today() + 365) then
    raise exception 'CLOSING_DATE_REQUIRED' using errcode = 'P0001';
  end if;

  update public.deals set
    stage = p_new_stage,
    stage_entered_at = now(),
    last_activity_at = now(),
    updated_at = now(),
    next_action = case when v_ended then null else next_action end,
    next_action_due_at = case when v_ended then null else next_action_due_at end,
    expected_close_on = case
      when p_new_stage = 'UNDER_CONTRACT' then p_expected_close_on
      when p_new_stage = 'CLOSED' then expected_close_on
      else null
    end
  where id = v_deal.id;

  insert into public.deal_activities (deal_id, actor_id, activity_type, note, previous_stage, new_stage)
  values (v_deal.id, auth.uid(), 'STAGE_CHANGED', v_note, v_deal.stage, p_new_stage);
end;
$$;

create function public.add_deal_note(p_deal_id uuid, p_note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_deal public.deals := private.lock_own_deal(p_deal_id);
  v_note text := private.clean_text(p_note, 1000);
begin
  if v_note is null then
    raise exception 'NOTE_REQUIRED' using errcode = 'P0001';
  end if;

  update public.deals set last_activity_at = now(), updated_at = now() where id = v_deal.id;

  insert into public.deal_activities (deal_id, actor_id, activity_type, note)
  values (v_deal.id, auth.uid(), 'NOTE_ADDED', v_note);
end;
$$;

-- Scheduling deliberately does NOT touch last_activity_at: planning to call a
-- seller is not contact, and rescheduling must not hide a stale deal.
create function public.schedule_follow_up(p_deal_id uuid, p_action text, p_due_on date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_deal public.deals := private.lock_own_deal(p_deal_id);
  v_action text := private.clean_text(p_action, 200);
  v_summary text;
begin
  if v_deal.stage in ('CLOSED', 'LOST') then
    raise exception 'DEAL_ENDED' using errcode = 'P0001';
  end if;
  if v_action is null then
    raise exception 'ACTION_REQUIRED' using errcode = 'P0001';
  end if;
  if p_due_on is null
     or p_due_on < private.business_today()
     or p_due_on > private.business_today() + 365 then
    raise exception 'INVALID_DUE_DATE' using errcode = 'P0001';
  end if;

  v_summary := v_action || ' (due ' || to_char(p_due_on, 'Mon FMDD, YYYY') || ')';
  if v_deal.next_action is not null then
    v_summary := v_summary || '. Replaced: ' || v_deal.next_action || ' (was due '
      || to_char(v_deal.next_action_due_at at time zone 'America/Chicago', 'Mon FMDD, YYYY') || ')';
  end if;

  update public.deals set
    next_action = v_action,
    next_action_due_at = private.due_instant(p_due_on),
    updated_at = now()
  where id = v_deal.id;

  insert into public.deal_activities (deal_id, actor_id, activity_type, note)
  values (v_deal.id, auth.uid(), 'FOLLOW_UP_SCHEDULED', v_summary);
end;
$$;

create function public.complete_follow_up(p_deal_id uuid, p_expected_action text, p_note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_deal public.deals := private.lock_own_deal(p_deal_id);
  v_note text := private.clean_text(p_note, 700);
begin
  if v_deal.next_action is null then
    raise exception 'NO_FOLLOW_UP' using errcode = 'P0001';
  end if;
  if v_deal.next_action is distinct from p_expected_action then
    raise exception 'FOLLOW_UP_CONFLICT' using errcode = 'P0001';
  end if;

  update public.deals set
    next_action = null,
    next_action_due_at = null,
    last_activity_at = now(),
    updated_at = now()
  where id = v_deal.id;

  insert into public.deal_activities (deal_id, actor_id, activity_type, note)
  values (v_deal.id, auth.uid(), 'FOLLOW_UP_COMPLETED',
          v_deal.next_action || coalesce('. Outcome: ' || v_note, ''));
end;
$$;

-- Lets the uptime check prove the database answers, without exposing any row.
create function public.health_check()
returns boolean
language sql
stable
set search_path = ''
as $$ select true $$;

revoke all on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_manager() to authenticated;

revoke all on function
  public.move_deal_stage(uuid, public.deal_stage, public.deal_stage, text, date),
  public.add_deal_note(uuid, text),
  public.schedule_follow_up(uuid, text, date),
  public.complete_follow_up(uuid, text, text),
  public.health_check()
from public, anon, authenticated;

grant execute on function
  public.move_deal_stage(uuid, public.deal_stage, public.deal_stage, text, date),
  public.add_deal_note(uuid, text),
  public.schedule_follow_up(uuid, text, date),
  public.complete_follow_up(uuid, text, text)
to authenticated;
grant execute on function public.health_check() to anon, authenticated;
