-- Un rango con una sola hora (00:00 = sin hora) se compara solo por fechas.
alter table public.reservas drop constraint reservas_check1;
alter table public.reservas add constraint reservas_fin_despues_de_inicio check (
  fin is null or inicio is null or fin >= inicio
  or ((inicio::time = '00:00' or fin::time = '00:00') and fin::date >= inicio::date)
);
