begin;
select plan(4);
select tests.crear_usuario('extra@x.com', 'Ana') as a \gset
select gen_random_uuid() as v \gset
select tests.como(:'a');
insert into public.viajes (id, nombre, destino, inicio, fin) values (:'v', 'Orlando', 'Orlando', '2027-09-04', '2027-09-18');

insert into public.reservas (viaje_id, tipo, estado, titulo, precio_cents, moneda)
  values (:'v', 'extra', 'reservada', 'Seguro de viaje', 30000, 'USD');
select results_eq($q$select categoria::text, total_cents from public.gastos where concepto = 'Seguro de viaje'$q$,
  $q$values ('otros', 30000::bigint)$q$, 'un extra reservado con precio crea su gasto en otros');

insert into public.reservas (viaje_id, tipo, estado, titulo) values (:'v', 'extra', 'reservada', 'Cochecito');
select is((select count(*) from public.gastos where concepto = 'Cochecito'), 0::bigint, 'un extra sin precio no tiene gasto');
select id as r from public.reservas where titulo = 'Cochecito' \gset

select lives_ok(format('insert into public.gastos (viaje_id, concepto, moneda) values (%L, %L, %L)', :'v', 'Seguro', 'USD'),
  'un gasto sin reserva puede no tener total');
select throws_ok(format('insert into public.gastos (viaje_id, reserva_id, concepto, moneda) values (%L, %L, %L, %L)', :'v', :'r', 'Cochecito', 'USD'),
  '23514', null::text, 'un gasto de una reserva siempre tiene total');

select * from finish();
rollback;
