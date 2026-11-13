create schema if not exists privado;

create type public.rol_integrante as enum ('organizador', 'integrante');

create table public.viajes (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (char_length(nombre) between 1 and 80),
  destino text not null,
  inicio date not null,
  fin date not null,
  moneda text not null default 'USD' check (moneda ~ '^[A-Z]{3}$'),
  portada_ruta text,
  creado_por uuid not null default auth.uid() references auth.users on delete cascade,
  creado_en timestamptz not null default now(),
  check (fin >= inicio)
);

create table public.integrantes (
  id uuid primary key default gen_random_uuid(),
  viaje_id uuid not null references public.viajes on delete cascade,
  usuario_id uuid not null references auth.users on delete cascade,
  nombre text not null,
  rol public.rol_integrante not null default 'integrante',
  creado_en timestamptz not null default now(),
  unique (viaje_id, usuario_id),
  unique (id, viaje_id)
);

create table public.invitaciones (
  viaje_id uuid primary key references public.viajes on delete cascade,
  token uuid not null unique default gen_random_uuid()
);

alter table public.viajes enable row level security;
alter table public.integrantes enable row level security;
alter table public.invitaciones enable row level security;

create function privado.es_integrante(v uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(exists (
    select 1 from public.integrantes
    where viaje_id = v and usuario_id = (select auth.uid())
  ), false)
$$;

create function privado.es_organizador(v uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(exists (
    select 1 from public.integrantes
    where viaje_id = v and usuario_id = (select auth.uid()) and rol = 'organizador'
  ), false)
$$;

create function privado.viaje_creado() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.integrantes (viaje_id, usuario_id, nombre, rol)
  select new.id, u.id,
    coalesce(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name', split_part(u.email, '@', 1)),
    'organizador'
  from auth.users u where u.id = new.creado_por;
  insert into public.invitaciones (viaje_id) values (new.id);
  return new;
end $$;

create trigger viaje_creado after insert on public.viajes
for each row execute function privado.viaje_creado();

create function privado.unirse_a_viaje(p_token uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v uuid;
  u uuid := (select auth.uid());
begin
  select viaje_id into v from public.invitaciones where token = p_token;
  if v is null or u is null then
    raise exception 'invitacion_invalida';
  end if;
  insert into public.integrantes (viaje_id, usuario_id, nombre)
  select v, us.id,
    coalesce(us.raw_user_meta_data->>'full_name', us.raw_user_meta_data->>'name', split_part(us.email, '@', 1))
  from auth.users us where us.id = u
  on conflict (viaje_id, usuario_id) do nothing;
  return v;
end $$;

create function public.unirse_a_viaje(p_token uuid) returns uuid
language sql security invoker set search_path = '' as $$
  select privado.unirse_a_viaje(p_token)
$$;

revoke all on public.viajes, public.integrantes, public.invitaciones from anon, authenticated; -- Supabase da todo por defecto

revoke execute on function public.unirse_a_viaje(uuid) from public, anon;
revoke execute on all functions in schema privado from public;

grant usage on schema privado to authenticated;
grant execute on function privado.es_integrante(uuid), privado.es_organizador(uuid),
  privado.viaje_creado(), privado.unirse_a_viaje(uuid) to authenticated;
grant execute on function public.unirse_a_viaje(uuid) to authenticated;
grant select, insert, delete on public.viajes to authenticated;
grant update (nombre, destino, inicio, fin, moneda, portada_ruta) on public.viajes to authenticated;
grant select, update on public.invitaciones to authenticated;
grant select, delete on public.integrantes to authenticated;
grant update (nombre) on public.integrantes to authenticated;

create policy viajes_select on public.viajes for select to authenticated
  using (privado.es_integrante(id));
create policy viajes_update on public.viajes for update to authenticated
  using (privado.es_integrante(id)) with check (privado.es_integrante(id));
create policy viajes_insert on public.viajes for insert to authenticated
  with check (creado_por = (select auth.uid()));
create policy viajes_delete on public.viajes for delete to authenticated
  using (privado.es_organizador(id));

create policy integrantes_select on public.integrantes for select to authenticated
  using (privado.es_integrante(viaje_id));
create policy integrantes_delete on public.integrantes for delete to authenticated
  using (privado.es_organizador(viaje_id) and rol <> 'organizador');
create policy integrantes_update on public.integrantes for update to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));

create policy invitaciones_select on public.invitaciones for select to authenticated
  using (privado.es_organizador(viaje_id));
create policy invitaciones_update on public.invitaciones for update to authenticated
  using (privado.es_organizador(viaje_id)) with check (privado.es_organizador(viaje_id));
