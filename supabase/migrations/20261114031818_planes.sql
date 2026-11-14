create table public.planes (
  id uuid primary key default gen_random_uuid(),
  viaje_id uuid not null references public.viajes on delete cascade,
  dia date not null,
  hora time,
  titulo text not null check (char_length(btrim(titulo)) between 1 and 200),
  lugar text check (lugar is null or char_length(lugar) <= 200),
  notas text check (notas is null or char_length(notas) <= 2000),
  orden double precision not null default 0,
  reserva_id uuid,
  creado_en timestamptz not null default now(),
  foreign key (reserva_id, viaje_id) references public.reservas (id, viaje_id) on delete set null (reserva_id)
);
create index on public.planes (viaje_id, dia);
create index on public.planes (reserva_id);

alter table public.planes enable row level security;
revoke all on public.planes from anon, authenticated;
grant select, insert, delete on public.planes to authenticated;
grant update (dia, hora, titulo, lugar, notas, orden, reserva_id) on public.planes to authenticated;
create policy planes_select on public.planes for select to authenticated using (privado.es_integrante(viaje_id));
create policy planes_insert on public.planes for insert to authenticated with check (privado.es_integrante(viaje_id));
create policy planes_update on public.planes for update to authenticated using (privado.es_integrante(viaje_id)) with check (privado.es_integrante(viaje_id));
create policy planes_delete on public.planes for delete to authenticated using (privado.es_integrante(viaje_id));
