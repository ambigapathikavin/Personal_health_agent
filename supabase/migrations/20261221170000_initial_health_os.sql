-- Kavin Health OS — initial private-user schema.
-- Apply with `supabase db push` only after Supabase is configured.
-- Every user-owned table has RLS and a user_id = auth.uid() policy.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  age smallint check (age between 13 and 100),
  sex text not null default 'unspecified' check (sex in ('female','male','other','unspecified')),
  height_cm numeric(5,1) check (height_cm between 100 and 250),
  weight_kg numeric(5,1) check (weight_kg between 25 and 350),
  target_weight_kg numeric(5,1) check (target_weight_kg is null or target_weight_kg between 25 and 350),
  fitness_goal text,
  activity_level text,
  dietary_preference text,
  allergies text not null default '',
  equipment text not null default '',
  workout_minutes smallint not null default 30 check (workout_minutes between 10 and 180),
  sleep_target_min smallint not null default 450 check (sleep_target_min between 240 and 720),
  water_target_ml integer not null default 2000 check (water_target_ml between 500 and 8000),
  step_goal integer not null default 8000 check (step_goal between 1000 and 60000),
  calorie_target integer check (calorie_target is null or calorie_target between 800 and 8000),
  protein_target_g numeric(5,1) not null default 60 check (protein_target_g between 20 and 400),
  timezone text not null default 'Asia/Kolkata',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  device_type text not null,
  manufacturer text,
  model text,
  nickname text,
  created_at timestamptz not null default now(),
  unique (user_id, device_type, manufacturer, model, nickname)
);

create table if not exists public.device_connections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  device_id uuid references public.devices(id) on delete set null,
  provider text not null,
  status text not null default 'not_tested' check (status in ('not_tested','permission_required','no_data','connected','unsupported','error')),
  metrics jsonb not null default '{}'::jsonb,
  last_success_at timestamptz,
  error_code text,
  error_message text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.health_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  record_type text not null,
  value numeric not null,
  unit text not null,
  start_time timestamptz not null,
  end_time timestamptz,
  source text not null check (source in ('manual','health_connect','import','demo')),
  source_app text,
  source_package text,
  source_device_id uuid references public.devices(id) on delete set null,
  external_id text,
  dedupe_hash text not null,
  timezone text,
  metadata jsonb not null default '{}'::jsonb,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  unique (user_id, dedupe_hash),
  unique (user_id, source, source_package, external_id)
);
create index if not exists health_records_user_type_time_idx on public.health_records(user_id, record_type, start_time desc);

create table if not exists public.daily_health_summaries (
  user_id uuid not null references auth.users(id) on delete cascade,
  local_date date not null,
  timezone text not null,
  steps bigint,
  distance_m numeric,
  active_calories_kcal numeric,
  total_calories_kcal numeric,
  active_minutes integer,
  resting_heart_rate_bpm numeric,
  sleep_duration_min integer,
  water_ml integer,
  data_sources jsonb not null default '{}'::jsonb,
  calculated_at timestamptz not null default now(),
  primary key(user_id, local_date)
);

create table if not exists public.heart_rate_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  record_time timestamptz not null,
  beats_per_minute numeric not null check (beats_per_minute between 20 and 250),
  source text not null,
  source_package text,
  external_id text,
  dedupe_hash text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique(user_id, dedupe_hash)
);
create index if not exists heart_rate_user_time_idx on public.heart_rate_records(user_id, record_time desc);

create table if not exists public.sleep_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  start_time timestamptz not null,
  end_time timestamptz not null,
  stage text check (stage is null or stage in ('unknown','awake','light','deep','rem')),
  source text not null,
  source_package text,
  external_id text,
  dedupe_hash text not null,
  notes text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  check (end_time > start_time),
  unique(user_id, dedupe_hash)
);
create index if not exists sleep_user_start_idx on public.sleep_records(user_id, start_time desc);

create table if not exists public.activity_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  activity_type text not null,
  start_time timestamptz not null,
  end_time timestamptz,
  value numeric,
  unit text,
  source text not null,
  source_package text,
  external_id text,
  dedupe_hash text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique(user_id, dedupe_hash)
);
create index if not exists activity_user_time_idx on public.activity_records(user_id, start_time desc);

create table if not exists public.exercise_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  activity_type text not null,
  start_time timestamptz not null,
  end_time timestamptz not null,
  source text not null,
  source_package text,
  external_id text,
  distance_m numeric,
  active_calories_kcal numeric,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  check(end_time > start_time),
  unique(user_id, source, source_package, external_id)
);

create table if not exists public.food_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  name text not null,
  category text not null default 'Custom',
  region text,
  serving_label text not null,
  serving_grams numeric not null check(serving_grams > 0),
  calories_kcal numeric not null default 0 check(calories_kcal >= 0),
  protein_g numeric not null default 0 check(protein_g >= 0),
  carbohydrates_g numeric not null default 0 check(carbohydrates_g >= 0),
  fat_g numeric not null default 0 check(fat_g >= 0),
  fibre_g numeric not null default 0 check(fibre_g >= 0),
  sugar_g numeric not null default 0 check(sugar_g >= 0),
  sodium_mg numeric not null default 0 check(sodium_mg >= 0),
  source text not null default 'User estimate',
  is_public_reference boolean not null default false,
  created_at timestamptz not null default now(),
  check (is_public_reference = false or user_id is null)
);
create index if not exists food_items_search_idx on public.food_items using gin (to_tsvector('simple', name || ' ' || coalesce(region,'')));

create table if not exists public.food_diary (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  food_item_id uuid references public.food_items(id) on delete set null,
  local_date date not null,
  logged_at timestamptz not null default now(),
  meal_type text not null check(meal_type in ('breakfast','lunch','dinner','snack')),
  food_name text not null,
  quantity numeric not null check(quantity > 0),
  serving_label text not null,
  serving_grams numeric not null check(serving_grams > 0),
  calories_kcal numeric not null default 0,
  protein_g numeric not null default 0,
  carbohydrates_g numeric not null default 0,
  fat_g numeric not null default 0,
  fibre_g numeric not null default 0,
  sugar_g numeric not null default 0,
  sodium_mg numeric not null default 0,
  source text not null default 'manual',
  is_estimate boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists food_diary_user_date_idx on public.food_diary(user_id, local_date desc);

create table if not exists public.meal_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  diary_id uuid not null references public.food_diary(id) on delete cascade,
  meal_type text not null check(meal_type in ('breakfast','lunch','dinner','snack')),
  position smallint not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.nutrition_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  local_date date not null,
  nutrient text not null,
  amount numeric not null,
  unit text not null,
  source text not null default 'food_diary',
  created_at timestamptz not null default now()
);

create table if not exists public.workout_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  plan jsonb not null,
  status text not null default 'active' check(status in ('draft','active','completed','archived')),
  starts_on date,
  ends_on date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.workout_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_id uuid references public.workout_plans(id) on delete set null,
  title text not null,
  activity_type text not null,
  started_at timestamptz,
  ended_at timestamptz,
  duration_min integer not null check(duration_min > 0),
  estimated_calories_kcal numeric,
  source text not null default 'manual',
  completed boolean not null default false,
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.workout_exercises (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid references public.workout_sessions(id) on delete cascade,
  plan_id uuid references public.workout_plans(id) on delete cascade,
  name text not null,
  sets jsonb not null default '[]'::jsonb,
  position smallint not null default 0,
  completed boolean not null default false,
  created_at timestamptz not null default now(),
  check (session_id is not null or plan_id is not null)
);

create table if not exists public.body_measurements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  measurement_type text not null,
  value numeric not null check(value > 0),
  unit text not null,
  measured_at timestamptz not null,
  source text not null default 'manual',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.water_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  local_date date not null,
  amount_ml integer not null check(amount_ml between 1 and 5000),
  logged_at timestamptz not null default now(),
  source text not null default 'manual',
  created_at timestamptz not null default now()
);
create index if not exists water_user_date_idx on public.water_logs(user_id, local_date desc);

create table if not exists public.habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  emoji text not null default '✅',
  target_per_week smallint not null default 5 check(target_per_week between 1 and 7),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.habit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  habit_id uuid not null references public.habits(id) on delete cascade,
  local_date date not null,
  completed boolean not null default true,
  created_at timestamptz not null default now(),
  unique(user_id, habit_id, local_date)
);

create table if not exists public.health_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  category text not null,
  target_value numeric not null check(target_value > 0),
  current_value numeric not null default 0 check(current_value >= 0),
  unit text not null,
  deadline date,
  status text not null default 'active' check(status in ('active','completed','paused')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'Health conversation',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  conversation_id uuid not null references public.ai_conversations(id) on delete cascade,
  role text not null check(role in ('user','assistant','system')),
  content text not null,
  model text,
  source_record_ids uuid[] not null default '{}',
  created_at timestamptz not null default now()
);

create table if not exists public.ai_insights (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  insight_date date not null,
  kind text not null,
  title text not null,
  body text not null,
  inputs jsonb not null default '{}'::jsonb,
  source_record_ids uuid[] not null default '{}',
  generated_by text not null default 'deterministic',
  created_at timestamptz not null default now()
);

create table if not exists public.sync_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null,
  status text not null check(status in ('ok','partial','permission_required','no_data','error')),
  imported_count integer not null default 0 check(imported_count >= 0),
  details jsonb not null default '{}'::jsonb,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.notification_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  enabled boolean not null default true,
  preferences jsonb not null default '{}'::jsonb,
  local_schedule jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- Public reference foods can be read by authenticated users; personal rows remain owner-only.
alter table public.food_items enable row level security;
create policy "food_items_read_reference_or_own" on public.food_items
  for select to authenticated using (is_public_reference = true or user_id = (select auth.uid()));
create policy "food_items_insert_own" on public.food_items
  for insert to authenticated with check (user_id = (select auth.uid()) and is_public_reference = false);
create policy "food_items_update_own" on public.food_items
  for update to authenticated using (user_id = (select auth.uid()) and is_public_reference = false)
  with check (user_id = (select auth.uid()) and is_public_reference = false);
create policy "food_items_delete_own" on public.food_items
  for delete to authenticated using (user_id = (select auth.uid()) and is_public_reference = false);

-- Apply owner-only CRUD policies to every user-owned table.
do $policy$
declare
  t text;
  tables text[] := array[
    'profiles','devices','device_connections','health_records','daily_health_summaries',
    'heart_rate_records','sleep_records','activity_records','exercise_sessions','food_diary',
    'meal_entries','nutrition_records','workout_plans','workout_sessions','workout_exercises',
    'body_measurements','water_logs','habits','habit_logs','health_goals','ai_conversations',
    'ai_messages','ai_insights','sync_logs','notification_preferences'
  ];
begin
  foreach t in array tables loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy %I on public.%I for select to authenticated using (user_id = (select auth.uid()))', t || '_select_owner', t);
    execute format('create policy %I on public.%I for insert to authenticated with check (user_id = (select auth.uid()))', t || '_insert_owner', t);
    execute format('create policy %I on public.%I for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t || '_update_owner', t);
    execute format('create policy %I on public.%I for delete to authenticated using (user_id = (select auth.uid()))', t || '_delete_owner', t);
  end loop;
end; $policy$;

-- Table privileges permit authenticated requests to reach the RLS policies;
-- RLS remains responsible for restricting each row to its owner.
grant select, insert, update, delete on all tables in schema public to authenticated;
-- Allow the anonymous isolation test to prove that RLS returns no profiles.
grant select on public.profiles to anon;
