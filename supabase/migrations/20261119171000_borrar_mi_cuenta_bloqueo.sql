-- Misma función, con la cuenta bloqueada antes de recorrer los viajes.
create or replace function privado.borrar_mi_cuenta(p_sucesores jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  f record;
begin
  -- un viaje o integrante nuevo de esta cuenta, desde otra sesión, espera este bloqueo (clave foránea) y después falla
  perform 1 from auth.users where id = (select auth.uid()) for update;
  -- siempre en el mismo orden: dos cuentas que se borran a la vez no se bloquean entre sí
  for f in select id, viaje_id from public.integrantes
    where usuario_id = (select auth.uid()) and se_fue_en is null order by viaje_id
  loop
    perform privado.irse(f.id, (p_sucesores ->> f.viaje_id::text)::uuid);
  end loop;
  -- la FK deja usuario_id en null en todas sus filas
  delete from auth.users where id = (select auth.uid());
end $$;
