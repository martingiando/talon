begin;
select plan(23);

select tests.crear_usuario('a@x.com', 'Ana') as a \gset
select tests.crear_usuario('b@x.com', 'Beto') as b \gset
select gen_random_uuid() as v \gset
select gen_random_uuid() as r1 \gset
select gen_random_uuid() as r2 \gset
select gen_random_uuid() as r3 \gset
select gen_random_uuid() as r4 \gset
select gen_random_uuid() as h \gset
select gen_random_uuid() as h2 \gset
select gen_random_uuid() as vu \gset
select gen_random_uuid() as p1 \gset
select gen_random_uuid() as p2 \gset

select tests.como(:'a');
insert into public.viajes (id, nombre, destino, inicio, fin) values (:'v', 'Orlando', 'Orlando', '2027-03-01', '2027-03-10');
insert into public.reservas (id, viaje_id, tipo, titulo, grupo, precio_cents, moneda) values
  (:'r1', :'v', 'transporte', 'Vuelo A', 'ida', 10000, 'USD'),
  (:'r2', :'v', 'transporte', 'Vuelo B', 'ida', 20000, 'USD'),
  (:'r3', :'v', 'transporte', 'Vuelo C', 'vuelta', 30000, 'USD'),
  (:'r4', :'v', 'transporte', 'Vuelo D', 'vuelta', 40000, 'USD'),
  (:'h', :'v', 'alojamiento', 'Hotel', null, 50000, 'USD'),
  (:'h2', :'v', 'alojamiento', 'Hotel 2', null, 60000, 'USD');
insert into public.reservas (id, viaje_id, tipo, titulo, estado, sin_precio) values (:'vu', :'v', 'parque', 'Epcot', 'reservada', true);

select lives_ok(format($q$select public.reservar('%s', '{"forma":"pagado","fecha":"2026-11-14","pago_id":"%s"}')$q$, :'r1', :'p1'), 'Reservar pagado');
select is((select estado::text from public.reservas where id = :'r2'), 'descartada', 'La otra opción del grupo se descarta');
select is((select monto_cents from public.pagos where id = :'p1'), 10000::bigint, 'El pago es por el total');

select lives_ok(format($q$select public.reservar('%s', '{"forma":"programado","fecha":"2027-01-10","pago_id":"%s"}')$q$, :'h', :'p2'), 'Reservar programado');
select is((select programado from public.pagos where id = :'p2'), true, 'El pago queda programado');
select is((select pagado_por from public.pagos where id = :'p2'), null, 'El pago programado no tiene pagador');

select lives_ok(format($q$select public.reservar('%s', '{"forma":"alojamiento"}')$q$, :'h2'), 'Reservar en el alojamiento');
select is((select en_alojamiento from public.gastos where reserva_id = :'h2'), true, 'El gasto queda en el alojamiento');
select throws_ok(format($q$select public.reservar('%s', '{"forma":"alojamiento"}')$q$, :'r3'), 'P0001', 'no_es_alojamiento', 'Un vuelo no se paga en el alojamiento');

select throws_ok(format($q$select public.reservar('%s', '{"forma":"pagado","fecha":"2026-11-14","pago_id":"%s"}')$q$, :'r3', :'p1'), '23505', null, 'Un pago_id repetido falla');
select is((select estado::text from public.reservas where id = :'r3'), 'opcion', 'Si el cobro falla la opción sigue siendo opción');
select is((select estado::text from public.reservas where id = :'r4'), 'opcion', 'Y el resto del grupo queda como estaba');
select is((select count(*) from public.gastos where reserva_id = :'r3'), 0::bigint, 'Y no queda gasto');

select throws_ok(format($q$insert into public.pagos (viaje_id, gasto_id, fecha, monto_cents, moneda, extra) values ('%s', (select id from public.gastos where reserva_id = '%s'), '2027-01-01', 100, 'ARS', true)$q$, :'v', :'r1'), '23514', 'extra_otra_moneda', 'Un extra en otra moneda falla');
select throws_ok(format($q$update public.reservas set sin_precio = true where id = '%s'$q$, :'r4'), '23514', null, 'sin_precio con precio falla');

select lives_ok(format($q$select public.reservar('%s', '{"forma":"yo","fecha_limite":"2027-02-01"}', 7000, 'USD')$q$, :'vu'), 'Reservar con precio sobre una reserva sin gasto');
select is((select total_cents from public.gastos where reserva_id = :'vu'), 7000::bigint, 'Se crea el gasto con ese total');
select is((select sin_precio from public.reservas where id = :'vu'), false, 'Y la reserva deja de estar sin precio');
select lives_ok(format($q$select public.reservar('%s', '{"forma":"yo"}')$q$, :'vu'), 'Reservar de nuevo con yo y sin fecha');
select is((select fecha_limite from public.gastos where reserva_id = :'vu'), '2027-02-01'::date, 'No borra la fecha límite que ya tenía');
select throws_ok(format($q$select public.reservar('%s', '{"forma":"pagado","fecha":"2026-11-15","pago_id":"%s"}')$q$, :'r1', gen_random_uuid()), 'P0001', 'ya_tiene_pagos', 'No paga dos veces un gasto con pagos');
reset role;

select tests.como(:'b');
select throws_ok(format($q$select public.reservar('%s', '{"forma":"yo"}')$q$, :'r4'), 'P0001', 'reserva_no_encontrada', 'Quien no es integrante no puede reservar');
reset role;

select tests.como_anonimo();
select throws_ok(format($q$select public.reservar('%s', '{"forma":"yo"}')$q$, :'r4'), '42501', null, 'Anon no puede ejecutar');
reset role;

select * from finish();
rollback;
