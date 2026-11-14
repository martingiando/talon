create type public.categoria_gasto_viaje as enum ('comida','salidas','compras','transporte','otros');

create table public.gastos_viaje (
  id uuid primary key default gen_random_uuid(),
  viaje_id uuid not null references public.viajes on delete cascade,
  dia date not null,
  concepto text not null check (length(btrim(concepto)) between 1 and 80),
  monto_cents bigint not null check (monto_cents > 0),
  moneda text not null check (moneda ~ '^[A-Z]{3}$'),
  pagado_por uuid,
  categoria public.categoria_gasto_viaje,
  creado_en timestamptz not null default now(),
  foreign key (pagado_por, viaje_id) references public.integrantes (id, viaje_id) on delete set null (pagado_por)
);
create index on public.gastos_viaje (viaje_id);

alter table public.gastos_viaje enable row level security;
revoke all on public.gastos_viaje from anon, authenticated;
grant select, insert, update, delete on public.gastos_viaje to authenticated;
create policy gastos_viaje_select on public.gastos_viaje for select to authenticated using (privado.es_integrante(viaje_id));
create policy gastos_viaje_insert on public.gastos_viaje for insert to authenticated with check (privado.es_integrante(viaje_id));
create policy gastos_viaje_update on public.gastos_viaje for update to authenticated using (privado.es_integrante(viaje_id)) with check (privado.es_integrante(viaje_id));
create policy gastos_viaje_delete on public.gastos_viaje for delete to authenticated using (privado.es_integrante(viaje_id));
