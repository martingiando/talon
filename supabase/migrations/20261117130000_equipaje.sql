-- El equipaje: las secciones de la valija (Documentación, Bolso de mano...). Son del integrante, privadas como la valija.
create table public.equipaje (
  id uuid primary key default gen_random_uuid(),
  viaje_id uuid not null references public.viajes on delete cascade,
  integrante_id uuid not null,
  nombre text not null check (length(btrim(nombre)) between 1 and 40),
  -- el reloj y no now(): el orden de las secciones sale de acá, también dentro de una misma transacción
  creado_en timestamptz not null default clock_timestamp(),
  foreign key (integrante_id, viaje_id) references public.integrantes (id, viaje_id) on delete cascade,
  -- para que una cosa de la valija solo pueda ir a una sección del mismo dueño y del mismo viaje
  unique (id, integrante_id, viaje_id)
);
create index on public.equipaje (viaje_id);

alter table public.equipaje enable row level security;
revoke all on public.equipaje from anon, authenticated;
grant select, insert, update, delete on public.equipaje to authenticated;
create policy equipaje_select on public.equipaje for select to authenticated using (privado.es_mio(integrante_id));
create policy equipaje_insert on public.equipaje for insert to authenticated with check (privado.es_mio(integrante_id));
create policy equipaje_update on public.equipaje for update to authenticated using (privado.es_mio(integrante_id)) with check (privado.es_mio(integrante_id));
create policy equipaje_delete on public.equipaje for delete to authenticated using (privado.es_mio(integrante_id));

-- Las cuatro de entrada, para quien entra a un viaje. En la misma transacción now() es el mismo: el microsegundo las ordena.
create function privado.equipaje_de_entrada() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.equipaje (viaje_id, integrante_id, nombre, creado_en)
  select new.viaje_id, new.id, t.nombre, now() + t.n * interval '1 microsecond'
  from unnest(array['Documentación', 'Bolso de mano', 'Carry on', 'Valija']) with ordinality as t (nombre, n);
  return new;
end
$$;
revoke execute on function privado.equipaje_de_entrada() from public;
create trigger equipaje_de_entrada after insert on public.integrantes for each row execute function privado.equipaje_de_entrada();

-- Y para quien ya estaba en un viaje
insert into public.equipaje (viaje_id, integrante_id, nombre, creado_en)
select i.viaje_id, i.id, t.nombre, now() + t.n * interval '1 microsecond'
from public.integrantes i
cross join unnest(array['Documentación', 'Bolso de mano', 'Carry on', 'Valija']) with ordinality as t (nombre, n);

-- Lo que ya estaba cargado va a la sección Valija de su dueño
alter table public.valija add column seccion_id uuid;
update public.valija v set seccion_id = e.id
from public.equipaje e
where e.integrante_id = v.integrante_id and e.viaje_id = v.viaje_id and e.nombre = 'Valija';
alter table public.valija alter column seccion_id set not null;
alter table public.valija add foreign key (seccion_id, integrante_id, viaje_id)
  references public.equipaje (id, integrante_id, viaje_id) on delete cascade;
create index on public.valija (seccion_id);
