-- Marca la reserva como reservada y aplica "cómo se paga" en una sola transacción.
create or replace function public.reservar(p_reserva uuid, p_cobro jsonb, p_precio_cents bigint default null, p_moneda text default null)
returns void language plpgsql security invoker set search_path = '' as $$
declare
  forma text := p_cobro->>'forma';
  r public.reservas;
  g public.gastos;
begin
  if forma is null or forma not in ('yo','pagado','programado','alojamiento') then
    raise exception 'forma_invalida';
  end if;

  update public.reservas set estado = 'reservada',
    precio_cents = coalesce(p_precio_cents, precio_cents),
    moneda = case when p_precio_cents is null then moneda else p_moneda end,
    sin_precio = case when p_precio_cents is null then sin_precio else false end
  where id = p_reserva returning * into r;
  if not found then raise exception 'reserva_no_encontrada'; end if;

  select * into g from public.gastos where reserva_id = p_reserva;
  if not found and forma <> 'yo' then raise exception 'sin_gasto'; end if;

  if forma = 'yo' then
    update public.gastos set fecha_limite = coalesce((p_cobro->>'fecha_limite')::date, fecha_limite) where reserva_id = p_reserva;
  elsif forma in ('pagado','programado') then
    if exists (select 1 from public.pagos where gasto_id = g.id) then raise exception 'ya_tiene_pagos'; end if;
    insert into public.pagos (id, viaje_id, gasto_id, fecha, pagado_por, monto_cents, moneda, programado)
    values ((p_cobro->>'pago_id')::uuid, g.viaje_id, g.id, (p_cobro->>'fecha')::date,
      case when forma = 'pagado' then (p_cobro->>'pagado_por')::uuid end,
      g.total_cents, g.moneda, forma = 'programado');
  else
    if r.tipo <> 'alojamiento' then raise exception 'no_es_alojamiento'; end if;
    update public.gastos set en_alojamiento = true where id = g.id;
  end if;
end $$;

revoke all on function public.reservar(uuid, jsonb, bigint, text) from public, anon;
grant execute on function public.reservar(uuid, jsonb, bigint, text) to authenticated;
