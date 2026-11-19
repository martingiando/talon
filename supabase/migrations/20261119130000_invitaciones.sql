-- El link de invitación lo genera solo la base (#5), cambia al sacar a alguien (#4),
-- y abrirlo muestra el viaje sin sumarte (#2): unirse pasa a ser un paso aparte.

create function privado.ver_invitacion(p_token uuid)
returns table (viaje_id uuid, nombre text, ya_integrante boolean)
language sql stable security definer set search_path = '' as $$
  select v.id, v.nombre, privado.es_integrante(v.id)
  from public.invitaciones i join public.viajes v on v.id = i.viaje_id
  where i.token = p_token and (select auth.uid()) is not null
$$;

create function public.ver_invitacion(p_token uuid)
returns table (viaje_id uuid, nombre text, ya_integrante boolean)
language sql security invoker set search_path = '' as $$
  select * from privado.ver_invitacion(p_token)
$$;

create function privado.regenerar_link(p_viaje uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not privado.es_organizador(p_viaje) then
    raise exception 'solo_organizador' using errcode = '42501';
  end if;
  update public.invitaciones set token = gen_random_uuid() where viaje_id = p_viaje;
end $$;

create function public.regenerar_link(p_viaje uuid) returns void
language sql security invoker set search_path = '' as $$
  select privado.regenerar_link(p_viaje)
$$;

-- a quien sacaron no le sirve el link que tenía; en el borrado en cascada del viaje no actualiza nada
create function privado.rotar_link() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.invitaciones set token = gen_random_uuid() where viaje_id = old.viaje_id;
  return null;
end $$;

create trigger rotar_link after delete on public.integrantes
  for each row when (old.rol <> 'organizador') execute function privado.rotar_link();

drop policy invitaciones_update on public.invitaciones;
revoke update on public.invitaciones from authenticated;

revoke execute on function privado.ver_invitacion(uuid), privado.regenerar_link(uuid), privado.rotar_link() from public;
revoke execute on function public.ver_invitacion(uuid), public.regenerar_link(uuid) from public, anon;
grant execute on function privado.ver_invitacion(uuid), privado.regenerar_link(uuid) to authenticated;
grant execute on function public.ver_invitacion(uuid), public.regenerar_link(uuid) to authenticated;
