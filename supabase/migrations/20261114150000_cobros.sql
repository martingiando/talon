alter table public.reservas add column sin_precio boolean not null default false,
  add constraint reservas_sin_precio_check check (not (sin_precio and precio_cents is not null));
alter table public.gastos add column en_alojamiento boolean not null default false;
alter table public.pagos add column concepto text check (concepto is null or length(btrim(concepto)) between 1 and 80),
  add column extra boolean not null default false,
  add column programado boolean not null default false;

create function privado.pago_extra_moneda() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.extra and new.moneda is distinct from (select moneda from public.gastos where id = new.gasto_id) then
    raise exception 'extra_otra_moneda' using errcode = '23514';
  end if;
  return new;
end $$;

create trigger pagos_extra_moneda before insert or update of extra, moneda, gasto_id on public.pagos
  for each row execute function privado.pago_extra_moneda();

-- Marca la reserva como reservada y aplica "cómo se paga" en una sola transacción.
create function public.reservar(p_reserva uuid, p_cobro jsonb, p_precio_cents bigint default null, p_moneda text default null)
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
    update public.gastos set fecha_limite = (p_cobro->>'fecha_limite')::date where reserva_id = p_reserva;
  elsif forma in ('pagado','programado') then
    insert into public.pagos (id, viaje_id, gasto_id, fecha, pagado_por, monto_cents, moneda, programado)
    values ((p_cobro->>'pago_id')::uuid, g.viaje_id, g.id, (p_cobro->>'fecha')::date,
      case when forma = 'pagado' then (p_cobro->>'pagado_por')::uuid end,
      g.total_cents, g.moneda, forma = 'programado');
  else
    if r.tipo <> 'alojamiento' then raise exception 'no_es_alojamiento'; end if;
    update public.gastos set en_alojamiento = true where id = g.id;
  end if;
end $$;

revoke all on function privado.pago_extra_moneda() from public, anon, authenticated;
grant execute on function privado.pago_extra_moneda() to authenticated;
revoke all on function public.reservar(uuid, jsonb, bigint, text) from public, anon;
grant execute on function public.reservar(uuid, jsonb, bigint, text) to authenticated;
