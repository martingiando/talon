-- #9: topes para que una sola cuenta no pueda llenar el plan gratis (500 MB de base, 1 GB de Storage).
-- Peor caso por cuenta: unos 20 viajes llenos, cerca de un 20% de la base, y 110 MB de Storage.
-- Ningún tope es menor que lo que deja escribir el formulario de su campo.

-- largos: las columnas de texto y jsonb que no tenían
alter table public.reservas
  add constraint reservas_codigo_largo check (codigo is null or char_length(codigo) <= 200),
  add constraint reservas_ciudad_largo check (ciudad is null or char_length(ciudad) <= 200),
  add constraint reservas_proveedor_largo check (proveedor is null or char_length(proveedor) <= 200),
  add constraint reservas_grupo_largo check (grupo is null or char_length(grupo) <= 200),
  add constraint reservas_notas_largo check (notas is null or char_length(notas) <= 2000),
  add constraint reservas_link_largo check (link is null or char_length(link) <= 2000),
  -- en bytes del texto y no pg_column_size: no depende de la compresión
  add constraint reservas_detalles_largo check (octet_length(detalles::text) <= 4096),
  add constraint reservas_incluye_largo check (octet_length(incluye::text) <= 4096);
alter table public.viajes
  add constraint viajes_destino_largo check (char_length(destino) <= 200),
  add constraint viajes_portada_ruta_largo check (portada_ruta is null or char_length(portada_ruta) <= 1024);
alter table public.adjuntos
  add constraint adjuntos_nombre_largo check (char_length(nombre) <= 200),
  add constraint adjuntos_tipo_mime_largo check (char_length(tipo_mime) <= 100),
  add constraint adjuntos_ruta_largo check (char_length(ruta) <= 1024);
-- 120 y no 80 como los otros conceptos: reserva_cambio copia acá el título de la reserva, que llega a 120
alter table public.gastos add constraint gastos_concepto_largo check (char_length(concepto) <= 120);
alter table public.gastos_viaje add constraint gastos_viaje_ticket_ruta_largo check (ticket_ruta is null or char_length(ticket_ruta) <= 1024);
alter table public.integrantes add constraint integrantes_nombre_largo check (char_length(nombre) <= 60);

-- cantidades: tg_argv[0] es el máximo y tg_argv[1] la columna uuid por la que se cuenta
create function privado.tope() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  clave uuid := (to_jsonb(new) ->> tg_argv[1])::uuid;
  n int;
begin
  -- de a una alta por clave: dos a la vez no se pasan juntas del tope
  perform pg_advisory_xact_lock(hashtextextended(tg_table_name || ':' || clave::text, 0));
  execute format('select count(*) from public.%I where %I = $1', tg_table_name, tg_argv[1]) into n using clave;
  if n >= tg_argv[0]::int then
    raise exception 'tope_alcanzado' using errcode = '54000';
  end if;
  return new;
end $$;
revoke execute on function privado.tope() from public;

create trigger tope before insert on public.viajes for each row execute function privado.tope('20', 'creado_por');
create trigger tope before insert on public.reservas for each row execute function privado.tope('300', 'viaje_id');
create trigger tope before insert on public.pagos for each row execute function privado.tope('300', 'viaje_id');
create trigger tope before insert on public.gastos for each row execute function privado.tope('300', 'viaje_id');
create trigger tope before insert on public.planes for each row execute function privado.tope('300', 'viaje_id');
create trigger tope before insert on public.adjuntos for each row execute function privado.tope('300', 'viaje_id');
create trigger tope before insert on public.integrantes for each row execute function privado.tope('300', 'viaje_id');
-- lo del día de un viaje largo con varios anotando pasa los 300; son filas chicas
create trigger tope before insert on public.gastos_viaje for each row execute function privado.tope('1000', 'viaje_id');
-- la valija y el equipaje son de cada persona: el tope es por integrante, no por viaje
create trigger tope before insert on public.valija for each row execute function privado.tope('300', 'integrante_id');
create trigger tope before insert on public.equipaje for each row execute function privado.tope('300', 'integrante_id');

-- Storage: hasta 100 MB subidos por cuenta. Cuenta lo ya subido, así que el último archivo (hasta 10 MB) puede pasarse.
-- shortcut: recorre los objetos de la cuenta en cada subida, sin índice por owner_id; agregar uno si Storage pasa de unos miles de objetos
create function privado.bytes_subidos() returns bigint
language sql stable security definer set search_path = '' as $$
  select coalesce(sum((metadata ->> 'size')::bigint), 0)::bigint
  from storage.objects where owner_id = (select auth.uid())::text
$$;
revoke execute on function privado.bytes_subidos() from public;
grant execute on function privado.bytes_subidos() to authenticated;

drop policy archivos_insert on storage.objects;
create policy archivos_insert on storage.objects for insert to authenticated
  with check (bucket_id in ('adjuntos','portadas') and privado.es_integrante(privado.viaje_de_ruta(name))
    and privado.bytes_subidos() < 104857600);

-- lo que la app no controla se recorta en vez de rechazarse: la parte del mail antes de la arroba llega a 64 letras
create or replace function privado.viaje_creado() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.integrantes (viaje_id, usuario_id, nombre, rol)
  select new.id, u.id,
    left(coalesce(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name', split_part(u.email, '@', 1)), 60),
    'organizador'
  from auth.users u where u.id = new.creado_por;
  insert into public.invitaciones (viaje_id) values (new.id);
  return new;
end $$;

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
  on conflict (viaje_id, usuario_id) do nothing;
  return v;
end $$;
