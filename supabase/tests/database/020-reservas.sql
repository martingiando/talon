begin;
select plan(35);

select tests.crear_usuario('a@x.com', 'Ana') as a \gset
select tests.crear_usuario('b@x.com', 'Beto') as b \gset
select gen_random_uuid() as v \gset
select gen_random_uuid() as w \gset

select tests.como(:'a');
insert into public.viajes (id, nombre, destino, inicio, fin) values (:'v', 'Orlando', 'Orlando', '2027-03-01', '2027-03-10');
reset role;
select tests.como(:'b');
insert into public.viajes (id, nombre, destino, inicio, fin) values (:'w', 'Roma', 'Roma', '2027-04-01', '2027-04-10');
reset role;

select id as int_w from public.integrantes where viaje_id = :'w' \gset

select tests.como(:'a');

-- RIU reservada con precio: 1 gasto
insert into public.reservas (viaje_id, tipo, estado, titulo, precio_cents, moneda)
  values (:'v', 'alojamiento', 'reservada', 'Hotel RIU', 92023, 'USD');
select results_eq(
  $q$select total_cents, categoria::text, concepto, moneda from public.gastos where concepto = 'Hotel RIU'$q$,
  $q$values (92023::bigint, 'alojamiento', 'Hotel RIU', 'USD')$q$, 'RIU reservada crea su gasto');

-- opción con precio: sin gasto hasta reservar
insert into public.reservas (viaje_id, tipo, titulo, precio_cents, moneda)
  values (:'v', 'parque', 'Entrada Epcot', 5000, 'USD');
select is((select count(*) from public.gastos where concepto = 'Entrada Epcot'), 0::bigint, 'opción sin gasto');
update public.reservas set estado = 'reservada' where titulo = 'Entrada Epcot';
select is((select count(*) from public.gastos where concepto = 'Entrada Epcot' and categoria = 'parques'), 1::bigint, 'al reservar tiene gasto (parque -> parques)');

-- reservada sin precio: sin gasto hasta ponerle precio
insert into public.reservas (viaje_id, tipo, estado, titulo)
  values (:'v', 'excursion', 'reservada', 'Airboat');
select is((select count(*) from public.gastos where concepto = 'Airboat'), 0::bigint, 'reservada sin precio sin gasto');
update public.reservas set precio_cents = 120000, moneda = 'USD' where titulo = 'Airboat';
select results_eq($q$select count(*), max(categoria::text) from public.gastos where concepto = 'Airboat'$q$,
  $q$values (1::bigint, 'actividades')$q$, 'al ponerle precio tiene gasto (excursion -> actividades)');

-- gasto borrado a mano: una edición que no cambia estado/precio/paquete (aunque mande precio_cents) no lo resucita
delete from public.gastos where concepto = 'Airboat';
update public.reservas set notas = 'llevar protector', precio_cents = 120000, moneda = 'USD' where titulo = 'Airboat';
select is((select count(*) from public.gastos where concepto = 'Airboat'), 0::bigint, 'editar notas no recrea el gasto borrado');
-- cambiar el precio con gasto existente no toca el gasto (el monto vive en Pagos)
update public.reservas set precio_cents = 6000 where titulo = 'Entrada Epcot';
select is((select total_cents from public.gastos where concepto = 'Entrada Epcot'), 5000::bigint, 'cambiar el precio no pisa el gasto');

-- grupo de opciones
insert into public.reservas (viaje_id, tipo, titulo, grupo, precio_cents, moneda) values
  (:'v', 'alquiler_auto', 'A1', 'Auto Orlando → Miami', 10000, 'USD'),
  (:'v', 'alquiler_auto', 'A2', 'Auto Orlando → Miami', 20000, 'USD'),
  (:'v', 'alquiler_auto', 'A3', 'Auto Orlando → Miami', 30000, 'USD');
update public.reservas set estado = 'reservada' where titulo = 'A2';
select results_eq($q$select titulo, estado::text from public.reservas where grupo = 'Auto Orlando → Miami' order by titulo$q$,
  $q$values ('A1','descartada'),('A2','reservada'),('A3','descartada')$q$, 'reservar A2 descarta A1 y A3');
select results_eq($q$select concepto from public.gastos where concepto in ('A1','A2','A3')$q$,
  $q$values ('A2')$q$, 'solo A2 tiene gasto');

-- A2 con pago, se reserva A1
select id as g_a2 from public.gastos where concepto = 'A2' \gset
select id as r_a2 from public.reservas where titulo = 'A2' \gset
insert into public.pagos (viaje_id, gasto_id, fecha, monto_cents, moneda) values (:'v', :'g_a2', '2027-01-05', 5000, 'USD');
update public.reservas set estado = 'reservada' where titulo = 'A1';
select is((select estado::text from public.reservas where titulo = 'A2'), 'descartada', 'A2 queda descartada');
select is((select reserva_id from public.gastos where id = :'g_a2'), :'r_a2'::uuid, 'gasto de A2 sigue con su reserva');
select is((select count(*) from public.gastos where concepto = 'A1'), 1::bigint, 'A1 tiene su gasto');

-- A1 vuelve a opción; A3 vuelve a opción
update public.reservas set estado = 'opcion' where titulo = 'A1';
select is((select count(*) from public.gastos where concepto = 'A1'), 0::bigint, 'gasto sin pagos se borra al dejar de estar reservada');
update public.reservas set estado = 'opcion' where titulo = 'A3';
select results_eq($q$select titulo, estado::text from public.reservas where grupo = 'Auto Orlando → Miami' order by titulo$q$,
  $q$values ('A1','opcion'),('A2','descartada'),('A3','opcion')$q$, 'A3 vuelve a opción, las demás no cambian');

-- paquete con incluidas
insert into public.reservas (id, viaje_id, tipo, estado, titulo, precio_cents, moneda)
  values (gen_random_uuid(), :'v', 'paquete', 'reservada', 'Disney', 230576, 'USD') returning id as pq \gset
insert into public.reservas (viaje_id, tipo, titulo, incluida_en) values
  (:'v', 'alojamiento', 'Hotel Disney', :'pq'),
  (:'v', 'parque', 'Magic Kingdom', :'pq');
select is((select count(*) from public.reservas where incluida_en = :'pq' and estado = 'reservada'), 2::bigint, 'incluidas quedan reservadas');
select results_eq($q$select count(*), max(categoria::text) from public.gastos where concepto in ('Disney','Hotel Disney','Magic Kingdom')$q$,
  $q$values (1::bigint, 'paquete')$q$, 'un solo gasto para el paquete');
update public.reservas set estado = 'opcion' where id = :'pq';
select is((select count(*) from public.reservas where incluida_en = :'pq' and estado = 'opcion'), 2::bigint, 'incluidas siguen al paquete a opción');
update public.reservas set estado = 'reservada' where id = :'pq';
select is((select count(*) from public.reservas where incluida_en = :'pq' and estado = 'reservada'), 2::bigint, 'incluidas siguen al paquete a reservada');

-- incluida con precio lo pierde
insert into public.reservas (viaje_id, tipo, titulo, incluida_en, precio_cents, moneda)
  values (:'v', 'excursion', 'Show', :'pq', 100, 'USD');
select is((select precio_cents from public.reservas where titulo = 'Show'), null::bigint, 'incluida queda sin precio');

-- reservada con gasto que pasa a ser incluida: pierde el gasto
insert into public.reservas (viaje_id, tipo, estado, titulo, precio_cents, moneda)
  values (:'v', 'excursion', 'reservada', 'Suelta', 700, 'USD');
update public.reservas set incluida_en = :'pq' where titulo = 'Suelta';
select is((select count(*) from public.gastos where concepto = 'Suelta'), 0::bigint, 'incluida sin gasto al adjuntarla');

-- inválidas
select id as hotel from public.reservas where titulo = 'Hotel RIU' \gset
select throws_ok(format($q$insert into public.reservas (viaje_id, tipo, titulo, incluida_en) values ('%s','parque','X','%s')$q$, :'v', :'hotel'),
  'P0001', 'incluida_sin_paquete');
select throws_ok(format($q$insert into public.reservas (viaje_id, tipo, titulo, incluida_en) values ('%s','paquete','X','%s')$q$, :'v', :'pq'), '23514');
select throws_ok(format($q$insert into public.reservas (viaje_id, tipo, titulo, precio_cents, moneda) values ('%s','parque','Cero',0,'USD')$q$, :'v'), '23514');

-- paquete de otro viaje
reset role;
select tests.como(:'b');
insert into public.reservas (id, viaje_id, tipo, titulo) values (gen_random_uuid(), :'w', 'paquete', 'Pack W') returning id as pqw \gset
reset role;
select tests.como(:'a');
select throws_ok(format($q$insert into public.reservas (viaje_id, tipo, titulo, incluida_en) values ('%s','parque','Y','%s')$q$, :'v', :'pqw'), '23503');

-- pagado_por de otro viaje
select throws_ok(format($q$insert into public.pagos (viaje_id, gasto_id, fecha, monto_cents, moneda, pagado_por) values ('%s','%s','2027-01-06',100,'USD','%s')$q$, :'v', :'g_a2', :'int_w'), '23503');

-- borrar gasto con pagos
select throws_ok(format($q$delete from public.gastos where id = '%s'$q$, :'g_a2'), '23503');

-- borrar reserva
insert into public.reservas (viaje_id, tipo, estado, titulo, precio_cents, moneda) values (:'v', 'transporte', 'reservada', 'Vuelo', 40000, 'USD');
select is((select count(*) from public.gastos where concepto = 'Vuelo'), 1::bigint, 'vuelo tiene gasto');
delete from public.reservas where titulo = 'Vuelo';
select is((select count(*) from public.gastos where concepto = 'Vuelo'), 0::bigint, 'borrar reserva borra gasto sin pagos');
delete from public.reservas where titulo = 'A2';
select results_eq(format($q$select count(*), count(reserva_id) from public.gastos where id = '%s'$q$, :'g_a2'),
  $q$values (1::bigint, 0::bigint)$q$, 'gasto con pagos queda sin reserva');

-- pago en moneda distinta: equivalente null
insert into public.pagos (viaje_id, gasto_id, fecha, monto_cents, moneda) values (:'v', :'g_a2', '2027-01-07', 100, 'ARS');
select is((select equivalente_cents from public.pagos where moneda = 'ARS'), null::bigint, 'equivalente null = todavía no lo sé');

-- RLS
reset role;
select tests.como(:'b');
select is((select count(*) from public.reservas where viaje_id = :'v'), 0::bigint, 'B no ve reservas de V');
select is((select count(*) from public.gastos where viaje_id = :'v'), 0::bigint, 'B no ve gastos de V');
select is((select count(*) from public.pagos where viaje_id = :'v'), 0::bigint, 'B no ve pagos de V');
select throws_ok(format($q$insert into public.pagos (viaje_id, gasto_id, fecha, monto_cents, moneda) values ('%s','%s','2027-01-08',100,'USD')$q$, :'v', :'g_a2'), '42501');
select throws_ok(format($q$insert into public.reservas (viaje_id, tipo, titulo) values ('%s','parque','Hack')$q$, :'v'), '42501');
reset role;

select * from finish();
rollback;
