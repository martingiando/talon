-- Borrar un viaje borra lo que hay en Storage bajo su carpeta, y no lo que dice la tabla adjuntos:
-- una fila sin archivo ya no traba el borrado (#10), y no quedan archivos sin fila, como las fotos
-- de tickets o una portada vieja (#8).

create function privado.archivos_de_viaje(p_viaje uuid)
returns table (bucket text, nombre text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not privado.es_organizador(p_viaje) then
    raise exception 'solo_organizador' using errcode = '42501';
  end if;
  return query
    select o.bucket_id, o.name from storage.objects o
    where o.bucket_id in ('adjuntos', 'portadas') and o.name like p_viaje::text || '/%';
end $$;

create function public.archivos_de_viaje(p_viaje uuid)
returns table (bucket text, nombre text)
language sql security invoker set search_path = '' as $$
  select * from privado.archivos_de_viaje(p_viaje)
$$;

-- #8: si un viaje se borró sin sus archivos, nadie puede crear otro con el mismo id y quedarse con ellos.
-- Un viaje nuevo no puede tener archivos: subirlos pide ser integrante.
create function privado.viaje_sin_archivos() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (
    select 1 from storage.objects
    where bucket_id in ('adjuntos', 'portadas') and name like new.id::text || '/%'
  ) then
    raise exception 'viaje_con_archivos' using errcode = '23505';
  end if;
  return new;
end $$;

create trigger viaje_sin_archivos before insert on public.viajes
  for each row execute function privado.viaje_sin_archivos();

revoke execute on function privado.archivos_de_viaje(uuid), privado.viaje_sin_archivos() from public;
revoke execute on function public.archivos_de_viaje(uuid) from public, anon;
grant execute on function privado.archivos_de_viaje(uuid), public.archivos_de_viaje(uuid) to authenticated;
