begin;

select plan(6);

insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at)
values
  ('10000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'rls-a@example.invalid', '', now()),
  ('10000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'rls-b@example.invalid', '', now())
on conflict (id) do nothing;

insert into public.profiles (user_id, display_name)
values
  ('10000000-0000-4000-8000-000000000001', 'RLS Test A'),
  ('10000000-0000-4000-8000-000000000002', 'RLS Test B')
on conflict (user_id) do update set display_name = excluded.display_name;

set local role anon;
select is(
  (select count(*)::bigint from public.profiles),
  0::bigint,
  'anonymous users cannot read profiles'
);

reset role;
set local role authenticated;
set local request.jwt.claim.sub = '10000000-0000-4000-8000-000000000001';
select is(
  (select count(*)::bigint from public.profiles),
  1::bigint,
  'authenticated user A sees only one profile'
);
select is(
  (select count(*)::bigint from public.profiles where user_id = '10000000-0000-4000-8000-000000000002'),
  0::bigint,
  'user A cannot read user B profile by id'
);
select throws_ok(
  $$insert into public.profiles (user_id, display_name)
    values ('10000000-0000-4000-8000-000000000002', 'forbidden')$$,
  '42501',
  'new row violates row-level security policy for table "profiles"',
  'user A cannot insert a profile owned by user B'
);
select is(
  (with changed as (
    update public.profiles
    set display_name = 'forbidden'
    where user_id = '10000000-0000-4000-8000-000000000002'
    returning user_id
  ) select count(*)::bigint from changed),
  0::bigint,
  'user A cannot update user B profile'
);

set local request.jwt.claim.sub = '10000000-0000-4000-8000-000000000002';
select is(
  (select count(*)::bigint from public.profiles),
  1::bigint,
  'authenticated user B sees only one profile'
);

select * from finish();
rollback;
