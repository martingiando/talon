-- Postgres no indexa solo las claves foráneas. Sin estos índices, filtrar por viaje (cada pantalla)
-- o buscar los viajes de una persona recorre las filas de todos los usuarios.
create index on public.reservas (viaje_id);
create index on public.reservas (incluida_en);
create index on public.gastos (viaje_id);
create index on public.pagos (viaje_id);
create index on public.pagos (gasto_id);
create index on public.pagos (pagado_por);
create index on public.gastos_viaje (pagado_por);
create index on public.integrantes (usuario_id);
