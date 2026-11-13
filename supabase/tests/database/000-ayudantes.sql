create extension if not exists pgtap with schema extensions;
create schema if not exists tests;

create or replace function tests.crear_usuario(email text, nombre text default null)
returns uuid language plpgsql as $$
declare u uuid := gen_random_uuid();
begin
  insert into auth.users (id, email, raw_user_meta_data, aud, role)
  values (u, email,
    case when nombre is null then '{}'::jsonb else jsonb_build_object('full_name', nombre) end,
    'authenticated', 'authenticated');
  return u;
end $$;

create or replace function tests.como(u uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims',
    json_build_object('sub', u, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end $$;

create or replace function tests.como_anonimo() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  perform set_config('role', 'anon', true);
end $$;

grant usage on schema tests to authenticated, anon;
grant execute on all functions in schema tests to authenticated, anon;

select plan(1);
select pass('ayudantes');
select * from finish();
