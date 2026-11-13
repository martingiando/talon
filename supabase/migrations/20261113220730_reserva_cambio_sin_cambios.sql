-- create or replace conserva los grants de la migración original (Ruling 9)
create or replace function privado.reserva_cambio() returns trigger
language plpgsql set search_path = '' as $$
declare cambio boolean := tg_op = 'INSERT' or old.estado is distinct from new.estado;
begin
  -- UPDATE OF dispara aunque el valor no cambie: sin cambios reales no hay nada que sincronizar
  if tg_op = 'UPDATE' and old.estado is not distinct from new.estado
     and old.precio_cents is not distinct from new.precio_cents
     and old.incluida_en is not distinct from new.incluida_en then
    return null;
  end if;

  if new.tipo = 'paquete' and cambio then
    update public.reservas set estado = new.estado
    where incluida_en = new.id and estado <> new.estado;
  end if;

  if new.estado = 'reservada' and new.incluida_en is null and new.precio_cents is not null
     and not exists (select 1 from public.gastos where reserva_id = new.id) then
    insert into public.gastos (viaje_id, reserva_id, concepto, categoria, total_cents, moneda)
    values (new.viaje_id, new.id, new.titulo, privado.categoria_de(new.tipo), new.precio_cents, new.moneda);
  end if;

  if new.estado = 'reservada' and cambio and new.grupo is not null then
    update public.reservas set estado = 'descartada'
    where viaje_id = new.viaje_id and grupo = new.grupo and id <> new.id and estado <> 'descartada';
  end if;

  if tg_op = 'UPDATE' and ((old.estado = 'reservada' and new.estado <> 'reservada')
     or (new.incluida_en is not null and old.incluida_en is null)) then
    perform privado.soltar_gasto(new.id);
  end if;
  return null;
end $$;
