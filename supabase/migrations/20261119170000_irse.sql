-- "Ya no está": quien se va, lo sacan o borra su cuenta deja su fila en el viaje, marcada con se_fue_en.
-- Así los pagos y gastos siguen apuntando a ella, y quien vuelve con la misma cuenta recupera su lugar.

alter table public.integrantes add column se_fue_en timestamptz;

-- al borrar la cuenta, la fila queda con usuario_id en null; lo mismo con quien creó el viaje
alter table public.integrantes alter column usuario_id drop not null;
alter table public.integrantes drop constraint integrantes_usuario_id_fkey;
alter table public.integrantes add constraint integrantes_usuario_id_fkey
  foreign key (usuario_id) references auth.users on delete set null;
alter table public.viajes alter column creado_por drop not null;
alter table public.viajes drop constraint viajes_creado_por_fkey;
alter table public.viajes add constraint viajes_creado_por_fkey
  foreign key (creado_por) references auth.users on delete set null;

-- quien se fue no accede a nada
create or replace function privado.es_integrante(v uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(exists (
    select 1 from public.integrantes
    where viaje_id = v and usuario_id = (select auth.uid()) and se_fue_en is null
  ), false)
$$;

create or replace function privado.es_organizador(v uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(exists (
    select 1 from public.integrantes
    where viaje_id = v and usuario_id = (select auth.uid()) and rol = 'organizador' and se_fue_en is null
  ), false)
$$;

create or replace function privado.es_mio(i uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(exists (
    select 1 from public.integrantes
    where id = i and usuario_id = (select auth.uid()) and se_fue_en is null
  ), false)
$$;

drop policy integrantes_update on public.integrantes;
create policy integrantes_update on public.integrantes for update to authenticated
  using (usuario_id = (select auth.uid()) and se_fue_en is null)
  with check (usuario_id = (select auth.uid()) and se_fue_en is null);

-- volver: si ya hay una fila de esa cuenta que se fue, se reactiva como integrante
create or replace function privado.unirse_a_viaje(p_token uuid) returns uuid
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
    left(coalesce(us.raw_user_meta_data->>'full_name', us.raw_user_meta_data->>'name', split_part(us.email, '@', 1)), 60)
  from auth.users us where us.id = u
  on conflict (viaje_id, usuario_id) do update set se_fue_en = null, rol = 'integrante'
    where public.integrantes.se_fue_en is not null;
  return v;
end $$;

-- quien vuelve recibe las secciones de equipaje de entrada, como quien se suma por primera vez
create trigger equipaje_al_volver after update of se_fue_en on public.integrantes
  for each row when (old.se_fue_en is not null and new.se_fue_en is null)
  execute function privado.equipaje_de_entrada();

-- la regla única de "ya no está"; solo la llaman las otras funciones de privado
create function privado.irse(p_integrante uuid, p_sucesor uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  f public.integrantes;
  suc uuid;
begin
  select * into f from public.integrantes where id = p_integrante;
  if not found then
    raise exception 'no_es_integrante';
  end if;
  -- el viaje se bloquea: dos que se van a la vez no lo dejan sin nadie activo
  perform 1 from public.viajes where id = f.viaje_id for update;
  select * into f from public.integrantes where id = p_integrante;
  if f.se_fue_en is not null then
    raise exception 'ya_se_fue';
  end if;
  if not exists (
    select 1 from public.integrantes
    where viaje_id = f.viaje_id and se_fue_en is null and usuario_id is not null and id <> p_integrante
  ) then
    raise exception 'solo_en_viaje';
  end if;

  if f.rol = 'organizador' then
    if p_sucesor is null then
      select id into suc from public.integrantes
      where viaje_id = f.viaje_id and se_fue_en is null and usuario_id is not null and id <> p_integrante
      order by creado_en, id limit 1;
    else
      select id into suc from public.integrantes
      where id = p_sucesor and viaje_id = f.viaje_id and se_fue_en is null and usuario_id is not null and id <> p_integrante;
      if suc is null then
        raise exception 'sucesor_invalido';
      end if;
    end if;
    update public.integrantes set rol = 'organizador' where id = suc;
  end if;

  delete from public.valija where integrante_id = p_integrante;
  delete from public.equipaje where integrante_id = p_integrante;
  update public.integrantes set se_fue_en = now(), rol = 'integrante' where id = p_integrante;
  update public.invitaciones set token = gen_random_uuid() where viaje_id = f.viaje_id;
end $$;

create function privado.sacar_integrante(p_viaje uuid, p_integrante uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not privado.es_organizador(p_viaje) then
    raise exception 'solo_organizador' using errcode = '42501';
  end if;
  if not exists (select 1 from public.integrantes where id = p_integrante and viaje_id = p_viaje) then
    raise exception 'no_es_integrante';
  end if;
  if exists (select 1 from public.integrantes where id = p_integrante and usuario_id = (select auth.uid())) then
    raise exception 'no_a_vos_mismo';
  end if;
  perform privado.irse(p_integrante, null);
end $$;

create function privado.salir_del_viaje(p_viaje uuid, p_sucesor uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  f uuid;
begin
  select id into f from public.integrantes
  where viaje_id = p_viaje and usuario_id = (select auth.uid()) and se_fue_en is null;
  if f is null then
    raise exception 'no_es_integrante';
  end if;
  perform privado.irse(f, p_sucesor);
end $$;

-- p_sucesores: { "<viaje_id>": "<integrante_id>" }. Los viajes donde queda solo los borra antes el servidor.
create function privado.borrar_mi_cuenta(p_sucesores jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  f record;
begin
  -- siempre en el mismo orden: dos cuentas que se borran a la vez no se bloquean entre sí
  for f in select id, viaje_id from public.integrantes
    where usuario_id = (select auth.uid()) and se_fue_en is null order by viaje_id
  loop
    perform privado.irse(f.id, (p_sucesores ->> f.viaje_id::text)::uuid);
  end loop;
  -- la FK deja usuario_id en null en todas sus filas
  delete from auth.users where id = (select auth.uid());
end $$;

create function public.sacar_integrante(p_viaje uuid, p_integrante uuid) returns void
language sql security invoker set search_path = '' as $$
  select privado.sacar_integrante(p_viaje, p_integrante)
$$;

create function public.salir_del_viaje(p_viaje uuid, p_sucesor uuid default null) returns void
language sql security invoker set search_path = '' as $$
  select privado.salir_del_viaje(p_viaje, p_sucesor)
$$;

create function public.borrar_mi_cuenta(p_sucesores jsonb default '{}') returns void
language sql security invoker set search_path = '' as $$
  select privado.borrar_mi_cuenta(p_sucesores)
$$;

revoke execute on function privado.irse(uuid, uuid), privado.sacar_integrante(uuid, uuid),
  privado.salir_del_viaje(uuid, uuid), privado.borrar_mi_cuenta(jsonb) from public;
revoke execute on function public.sacar_integrante(uuid, uuid), public.salir_del_viaje(uuid, uuid),
  public.borrar_mi_cuenta(jsonb) from public, anon;
grant execute on function privado.sacar_integrante(uuid, uuid), privado.salir_del_viaje(uuid, uuid),
  privado.borrar_mi_cuenta(jsonb) to authenticated;
grant execute on function public.sacar_integrante(uuid, uuid), public.salir_del_viaje(uuid, uuid),
  public.borrar_mi_cuenta(jsonb) to authenticated;
