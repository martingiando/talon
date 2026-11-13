create type public.tipo_reserva as enum ('transporte','alojamiento','paquete','alquiler_auto','parque','excursion');
create type public.estado_reserva as enum ('opcion','reservada','descartada');
create type public.categoria_gasto as enum ('alojamiento','transporte','paquete','alquiler_auto','parques','actividades','otros');

create table public.reservas (
  id uuid primary key default gen_random_uuid(),
  viaje_id uuid not null references public.viajes on delete cascade,
  tipo public.tipo_reserva not null,
  estado public.estado_reserva not null default 'opcion',
  grupo text,
  incluida_en uuid,
  titulo text not null check (char_length(titulo) between 1 and 120),
  inicio timestamp,
  fin timestamp,
  ciudad text,
  proveedor text,
  codigo text,
  precio_cents bigint check (precio_cents > 0),
  moneda text check (moneda ~ '^[A-Z]{3}$'),
  incluye text[] not null default '{}',
  link text,
  notas text,
  detalles jsonb not null default '{}',
  creado_en timestamptz not null default now(),
  unique (id, viaje_id),
  foreign key (incluida_en, viaje_id) references public.reservas (id, viaje_id) on delete cascade,
  check (precio_cents is null or moneda is not null),
  check (fin is null or inicio is null or fin >= inicio),
  check (incluida_en is null or tipo <> 'paquete'),
  check (incluida_en is null or grupo is null)
);

create table public.gastos (
  id uuid primary key default gen_random_uuid(),
  viaje_id uuid not null references public.viajes on delete cascade,
  reserva_id uuid unique,
  concepto text not null,
  categoria public.categoria_gasto not null default 'otros',
  total_cents bigint not null check (total_cents > 0),
  moneda text not null check (moneda ~ '^[A-Z]{3}$'),
  fecha_limite date,
  creado_en timestamptz not null default now(),
  unique (id, viaje_id),
  foreign key (reserva_id, viaje_id) references public.reservas (id, viaje_id) on delete set null (reserva_id)
);

create table public.pagos (
  id uuid primary key default gen_random_uuid(),
  viaje_id uuid not null references public.viajes on delete cascade,
  gasto_id uuid not null,
  fecha date not null,
  monto_cents bigint not null check (monto_cents > 0),
  moneda text not null check (moneda ~ '^[A-Z]{3}$'),
  equivalente_cents bigint check (equivalente_cents > 0),
  pagado_por uuid,
  creado_en timestamptz not null default now(),
  foreign key (gasto_id, viaje_id) references public.gastos (id, viaje_id),
  foreign key (pagado_por, viaje_id) references public.integrantes (id, viaje_id) on delete set null (pagado_por)
);

alter table public.reservas enable row level security;
alter table public.gastos enable row level security;
alter table public.pagos enable row level security;

create function privado.categoria_de(t public.tipo_reserva) returns public.categoria_gasto
language sql immutable set search_path = '' as $$
  select case t
    when 'parque' then 'parques'
    when 'excursion' then 'actividades'
    else t::text
  end::public.categoria_gasto
$$;

-- Borra el gasto de la reserva si no tiene pagos; con pagos lo deja (el FK lo suelta).
create function privado.soltar_gasto(r uuid) returns void
language sql set search_path = '' as $$
  delete from public.gastos g
  where g.reserva_id = r
    and not exists (select 1 from public.pagos p where p.gasto_id = g.id)
$$;

create function privado.validar_incluida() returns trigger
language plpgsql set search_path = '' as $$
declare p public.reservas;
begin
  if new.incluida_en is not null then
    select * into p from public.reservas where id = new.incluida_en;
    -- sin padre visible no se raisea: el FK responde 23503 (también si es de otro viaje)
    if found then
      if p.tipo <> 'paquete' then raise exception 'incluida_sin_paquete'; end if;
      new.estado := p.estado;
      new.precio_cents := null;
      new.moneda := null;
    end if;
  end if;
  return new;
end $$;

create function privado.reserva_cambio() returns trigger
language plpgsql set search_path = '' as $$
declare cambio boolean := tg_op = 'INSERT' or old.estado is distinct from new.estado;
begin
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

create function privado.reserva_borrada() returns trigger
language plpgsql set search_path = '' as $$
begin
  perform privado.soltar_gasto(old.id);
  return old;
end $$;

create trigger reservas_validar_incluida before insert or update of incluida_en, estado on public.reservas
  for each row execute function privado.validar_incluida();
create trigger reservas_cambio after insert or update of estado, precio_cents, incluida_en on public.reservas
  for each row execute function privado.reserva_cambio();
create trigger reservas_borrada before delete on public.reservas
  for each row execute function privado.reserva_borrada();

revoke all on public.reservas, public.gastos, public.pagos from anon, authenticated;
revoke execute on function privado.categoria_de(public.tipo_reserva), privado.soltar_gasto(uuid),
  privado.validar_incluida(), privado.reserva_cambio(), privado.reserva_borrada() from public;
grant execute on function privado.categoria_de(public.tipo_reserva), privado.soltar_gasto(uuid),
  privado.validar_incluida(), privado.reserva_cambio(), privado.reserva_borrada() to authenticated;
grant select, insert, update, delete on public.reservas, public.gastos, public.pagos to authenticated;

create policy reservas_select on public.reservas for select to authenticated using (privado.es_integrante(viaje_id));
create policy reservas_insert on public.reservas for insert to authenticated with check (privado.es_integrante(viaje_id));
create policy reservas_update on public.reservas for update to authenticated using (privado.es_integrante(viaje_id)) with check (privado.es_integrante(viaje_id));
create policy reservas_delete on public.reservas for delete to authenticated using (privado.es_integrante(viaje_id));
create policy gastos_select on public.gastos for select to authenticated using (privado.es_integrante(viaje_id));
create policy gastos_insert on public.gastos for insert to authenticated with check (privado.es_integrante(viaje_id));
create policy gastos_update on public.gastos for update to authenticated using (privado.es_integrante(viaje_id)) with check (privado.es_integrante(viaje_id));
create policy gastos_delete on public.gastos for delete to authenticated using (privado.es_integrante(viaje_id));
create policy pagos_select on public.pagos for select to authenticated using (privado.es_integrante(viaje_id));
create policy pagos_insert on public.pagos for insert to authenticated with check (privado.es_integrante(viaje_id));
create policy pagos_update on public.pagos for update to authenticated using (privado.es_integrante(viaje_id)) with check (privado.es_integrante(viaje_id));
create policy pagos_delete on public.pagos for delete to authenticated using (privado.es_integrante(viaje_id));
