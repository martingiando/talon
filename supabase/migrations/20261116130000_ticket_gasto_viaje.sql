alter table public.gastos_viaje add column ticket_ruta text
  check (ticket_ruta like viaje_id::text || '/gastos/%');
