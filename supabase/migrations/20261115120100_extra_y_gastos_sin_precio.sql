create or replace function privado.categoria_de(t public.tipo_reserva) returns public.categoria_gasto
language sql immutable set search_path = '' as $$
  select case t
    when 'parque' then 'parques'
    when 'excursion' then 'actividades'
    when 'extra' then 'otros'
    else t::text
  end::public.categoria_gasto
$$;

alter table public.gastos alter column total_cents drop not null;
alter table public.gastos add constraint gastos_total_solo_sin_reserva check (total_cents is not null or reserva_id is null);
