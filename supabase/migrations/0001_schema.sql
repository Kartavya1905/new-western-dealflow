-- DealFlow schema: identities, deals, append-only history.

create schema if not exists private;
revoke all on schema private from public;

create type public.user_role as enum ('agent', 'manager');
create type public.deal_stage as enum
  ('LEAD', 'EVALUATION', 'OFFER_SENT', 'NEGOTIATION', 'UNDER_CONTRACT', 'CLOSED', 'LOST');
create type public.activity_type as enum
  ('DEAL_CREATED', 'STAGE_CHANGED', 'NOTE_ADDED', 'FOLLOW_UP_SCHEDULED', 'FOLLOW_UP_COMPLETED');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null check (char_length(full_name) between 1 and 100),
  role public.user_role not null,
  created_at timestamptz not null default now()
);

create table public.deals (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete restrict,
  property_reference text not null unique check (char_length(property_reference) between 1 and 20),
  property_address text not null check (char_length(property_address) between 1 and 200),
  city text not null check (char_length(city) between 1 and 100),
  state text not null check (state ~ '^[A-Z]{2}$'),
  zip text not null check (zip ~ '^[0-9]{5}$'),
  property_type text not null check (char_length(property_type) between 1 and 40),
  beds smallint not null check (beds between 0 and 50),
  baths numeric(3, 1) not null check (baths between 0 and 50),
  sqft integer not null check (sqft > 0),
  seller_name text not null check (char_length(seller_name) between 1 and 100),
  asking_price numeric(12, 2) not null check (asking_price > 0),
  estimated_deal_value numeric(12, 2) not null check (estimated_deal_value > 0),
  stage public.deal_stage not null default 'LEAD',
  stage_entered_at timestamptz not null default now(),
  next_action text check (char_length(next_action) between 1 and 200),
  next_action_due_at timestamptz,
  expected_close_on date,
  last_activity_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- A follow-up without a date is a sticky note; a date without an action is noise.
  constraint next_action_has_date check ((next_action is null) = (next_action_due_at is null)),
  constraint ended_deal_has_no_next_action check (stage not in ('CLOSED', 'LOST') or next_action is null),
  constraint contract_has_closing_date check (stage <> 'UNDER_CONTRACT' or expected_close_on is not null)
);

create index deals_owner_stage_idx on public.deals (owner_id, stage);

create table public.deal_activities (
  id bigint generated always as identity primary key,
  deal_id uuid not null references public.deals (id) on delete cascade,
  actor_id uuid not null references public.profiles (id) on delete restrict,
  activity_type public.activity_type not null,
  note text check (char_length(note) between 1 and 1000),
  previous_stage public.deal_stage,
  new_stage public.deal_stage,
  created_at timestamptz not null default now(),
  constraint stage_change_records_both_stages check (
    (activity_type = 'STAGE_CHANGED') = (previous_stage is not null and new_stage is not null)
  ),
  constraint note_is_not_empty check (activity_type <> 'NOTE_ADDED' or note is not null)
);

create index deal_activities_deal_idx on public.deal_activities (deal_id, created_at desc);
create index deal_activities_actor_idx on public.deal_activities (actor_id, created_at desc);

-- The transition allowlist, as data. tests/db asserts it matches src/domain/stages.ts.
create table private.stage_transitions (
  from_stage public.deal_stage not null,
  to_stage public.deal_stage not null,
  requires_reason boolean not null default false,
  primary key (from_stage, to_stage)
);

insert into private.stage_transitions (from_stage, to_stage, requires_reason) values
  ('LEAD', 'EVALUATION', false),
  ('LEAD', 'LOST', true),
  ('EVALUATION', 'OFFER_SENT', false),
  ('EVALUATION', 'LOST', true),
  ('OFFER_SENT', 'NEGOTIATION', false),
  ('OFFER_SENT', 'UNDER_CONTRACT', false),
  ('OFFER_SENT', 'LOST', true),
  ('NEGOTIATION', 'OFFER_SENT', false),
  ('NEGOTIATION', 'UNDER_CONTRACT', false),
  ('NEGOTIATION', 'LOST', true),
  ('UNDER_CONTRACT', 'NEGOTIATION', true),
  ('UNDER_CONTRACT', 'CLOSED', false),
  ('UNDER_CONTRACT', 'LOST', true);
