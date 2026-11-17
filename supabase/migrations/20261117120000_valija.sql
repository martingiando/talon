-- La valija: lo que cada integrante tiene que llevar. Es privada: solo la ve y la cambia su dueño, también frente al organizador.
create table public.valija (
  id uuid primary key default gen_random_uuid(),
  viaje_id uuid not null references public.viajes on delete cascade,
  integrante_id uuid not null,
  texto text not null check (length(btrim(texto)) between 1 and 80),
  hecho boolean not null default false,
  creado_en timestamptz not null default now(),
  -- si sacan a alguien del viaje, su valija se va con él
  foreign key (integrante_id, viaje_id) references public.integrantes (id, viaje_id) on delete cascade
);
create index on public.valija (viaje_id);

create function privado.es_mio(i uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(exists (
    select 1 from public.integrantes
    where id = i and usuario_id = (select auth.uid())
  ), false)
$$;
revoke execute on function privado.es_mio(uuid) from public;
grant execute on function privado.es_mio(uuid) to authenticated;

alter table public.valija enable row level security;
revoke all on public.valija from anon, authenticated;
grant select, insert, update, delete on public.valija to authenticated;
create policy valija_select on public.valija for select to authenticated using (privado.es_mio(integrante_id));
create policy valija_insert on public.valija for insert to authenticated with check (privado.es_mio(integrante_id));
create policy valija_update on public.valija for update to authenticated using (privado.es_mio(integrante_id)) with check (privado.es_mio(integrante_id));
create policy valija_delete on public.valija for delete to authenticated using (privado.es_mio(integrante_id));
