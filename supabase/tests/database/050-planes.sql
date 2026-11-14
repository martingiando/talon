begin;
select plan(14);

select tests.crear_usuario('a@x.com', 'Ana') as a \gset
select tests.crear_usuario('b@x.com', 'Beto') as b \gset
select gen_random_uuid() as v \gset
select gen_random_uuid() as w \gset
select gen_random_uuid() as r \gset
select gen_random_uuid() as r2 \gset
select gen_random_uuid() as p1 \gset
select gen_random_uuid() as p2 \gset

select tests.como(:'b');
insert into public.viajes (id, nombre, destino, inicio, fin) values (:'w', 'Miami', 'Miami', '2027-05-01', '2027-05-05');
insert into public.reservas (id, viaje_id, tipo, titulo) values (:'r2', :'w', 'parque', 'Zoo');
reset role;

select tests.como(:'a');
insert into public.viajes (id, nombre, destino, inicio, fin) values (:'v', 'Orlando', 'Orlando', '2027-03-01', '2027-03-10');
insert into public.reservas (id, viaje_id, tipo, titulo) values (:'r', :'v', 'parque', 'Epcot');

select lives_ok(format($q$insert into public.planes (id, viaje_id, dia, titulo) values ('%s','%s','2027-03-02','Desayuno')$q$, :'p1', :'v'), 'A inserta un plan');
select lives_ok(format($q$update public.planes set titulo = 'Cena', dia = '2027-03-03', hora = '20:00', orden = 2, reserva_id = '%s' where id = '%s'$q$, :'r', :'p1'), 'A actualiza su plan');
select lives_ok(format($q$delete from public.planes where id = '%s'$q$, :'p1'), 'A borra su plan');
select lives_ok(format($q$insert into public.planes (id, viaje_id, dia, titulo, reserva_id) values ('%s','%s','2027-03-02','Parque','%s')$q$, :'p2', :'v', :'r'), 'A inserta un plan con reserva');
select throws_ok(format($q$update public.planes set reserva_id = '%s' where id = '%s'$q$, :'r2', :'p2'), '23503');
select throws_ok(format($q$update public.planes set viaje_id = '%s' where id = '%s'$q$, :'w', :'p2'), '42501');
select throws_ok(format($q$insert into public.planes (viaje_id, dia, titulo) values ('%s','2027-03-02','  ')$q$, :'v'), '23514');
reset role;

select tests.como(:'b');
select is((select count(*) from public.planes where viaje_id = :'v'), 0::bigint, 'B no ve planes de V');
select throws_ok(format($q$insert into public.planes (viaje_id, dia, titulo) values ('%s','2027-03-02','Intruso')$q$, :'v'), '42501');
select lives_ok(format($q$update public.planes set titulo = 'x' where id = '%s'$q$, :'p2'), 'B actualiza 0 filas');
select lives_ok(format($q$delete from public.planes where id = '%s'$q$, :'p2'), 'B borra 0 filas');
reset role;

select tests.como(:'a');
select is((select titulo from public.planes where id = :'p2'), 'Parque', 'El plan de A sigue intacto');
reset role;

select tests.como_anonimo();
select throws_ok($q$select * from public.planes$q$, '42501');
reset role;

select tests.como(:'a');
delete from public.reservas where id = :'r';
select results_eq(format($q$select reserva_id is null from public.planes where id = '%s'$q$, :'p2'), array[true], 'Borrar la reserva desvincula el plan y lo conserva');
reset role;

select * from finish();
rollback;
