-- #9, dos agujeros de los topes que encontró la revisión:
-- 1. Mover filas de otro viaje propio (update de viaje_id o integrante_id) pasaba el tope de cantidad.
--    La app nunca mueve filas entre viajes: el trigger solo corre cuando cambia la columna por la que se cuenta.
-- 2. El tope de Storage contaba bytes y no archivos: miles de archivos vacíos también llenan la base.

create trigger tope_al_mover before update of viaje_id on public.reservas
  for each row when (old.viaje_id is distinct from new.viaje_id) execute function privado.tope('300', 'viaje_id');
create trigger tope_al_mover before update of viaje_id on public.pagos
  for each row when (old.viaje_id is distinct from new.viaje_id) execute function privado.tope('300', 'viaje_id');
create trigger tope_al_mover before update of viaje_id on public.gastos
  for each row when (old.viaje_id is distinct from new.viaje_id) execute function privado.tope('300', 'viaje_id');
create trigger tope_al_mover before update of viaje_id on public.gastos_viaje
  for each row when (old.viaje_id is distinct from new.viaje_id) execute function privado.tope('1000', 'viaje_id');
create trigger tope_al_mover before update of integrante_id on public.valija
  for each row when (old.integrante_id is distinct from new.integrante_id) execute function privado.tope('300', 'integrante_id');
create trigger tope_al_mover before update of integrante_id on public.equipaje
  for each row when (old.integrante_id is distinct from new.integrante_id) execute function privado.tope('300', 'integrante_id');

-- Storage: hasta 100 MB y hasta 2000 archivos subidos por cuenta.
-- shortcut: Storage chequea esta política antes de recibir el archivo y guarda la fila después, sin RLS; subidas en
-- paralelo de una misma cuenta se pasan juntas del tope. Frena el uso normal y un script de a una; contra una ráfaga
-- haría falta un trigger en storage.objects, si la nube lo permite.
create function privado.puede_subir() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(sum((metadata ->> 'size')::bigint), 0) < 104857600 and count(*) < 2000
  from storage.objects where owner_id = (select auth.uid())::text
$$;
revoke execute on function privado.puede_subir() from public;
grant execute on function privado.puede_subir() to authenticated;

drop policy archivos_insert on storage.objects;
create policy archivos_insert on storage.objects for insert to authenticated
  with check (bucket_id in ('adjuntos','portadas') and privado.es_integrante(privado.viaje_de_ruta(name))
    and privado.puede_subir());
drop function privado.bytes_subidos();
