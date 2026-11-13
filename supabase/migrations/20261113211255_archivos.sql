create table public.adjuntos (
  id uuid primary key default gen_random_uuid(),
  viaje_id uuid not null,
  reserva_id uuid not null,
  ruta text not null unique,
  nombre text not null,
  tipo_mime text not null,
  creado_en timestamptz not null default now(),
  foreign key (reserva_id, viaje_id) references public.reservas (id, viaje_id) on delete cascade,
  check (ruta like viaje_id::text || '/' || reserva_id::text || '/%')
);
alter table public.viajes add constraint viajes_portada_del_viaje check (portada_ruta is null or portada_ruta like id::text || '/%');
create index on public.adjuntos (viaje_id);
create index on public.adjuntos (reserva_id);

alter table public.adjuntos enable row level security;
revoke all on public.adjuntos from anon, authenticated;
grant select, insert, delete on public.adjuntos to authenticated;
create policy adjuntos_select on public.adjuntos for select to authenticated using (privado.es_integrante(viaje_id));
create policy adjuntos_insert on public.adjuntos for insert to authenticated with check (privado.es_integrante(viaje_id));
create policy adjuntos_delete on public.adjuntos for delete to authenticated using (privado.es_integrante(viaje_id));

create function privado.viaje_de_ruta(nombre text) returns uuid
language sql immutable set search_path = '' as $$
  select case when split_part(nombre, '/', 1) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then split_part(nombre, '/', 1)::uuid end
$$;
revoke execute on function privado.viaje_de_ruta(text) from public;
grant execute on function privado.viaje_de_ruta(text) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('adjuntos', 'adjuntos', false, 10485760, array['application/pdf','image/png','image/jpeg','image/webp','image/heic']),
  ('portadas', 'portadas', false, 5242880, array['image/png','image/jpeg','image/webp']);

create policy archivos_select on storage.objects for select to authenticated
  using (bucket_id in ('adjuntos','portadas') and privado.es_integrante(privado.viaje_de_ruta(name)));
create policy archivos_insert on storage.objects for insert to authenticated
  with check (bucket_id in ('adjuntos','portadas') and privado.es_integrante(privado.viaje_de_ruta(name)));
create policy archivos_delete on storage.objects for delete to authenticated
  using (bucket_id in ('adjuntos','portadas') and privado.es_integrante(privado.viaje_de_ruta(name)));
