begin;
select plan(9);

select tests.crear_usuario('a@x.com', 'Ana') as a \gset
select tests.crear_usuario('b@x.com', 'Beto') as b \gset
select gen_random_uuid() as v \gset
select gen_random_uuid() as w \gset
select gen_random_uuid() as g1 \gset

select tests.como(:'b');
insert into public.viajes (id, nombre, destino, inicio, fin) values (:'w', 'Miami', 'Miami', '2027-05-01', '2027-05-05');
select id as ib from public.integrantes where viaje_id = :'w' \gset
reset role;

select tests.como(:'a');
insert into public.viajes (id, nombre, destino, inicio, fin) values (:'v', 'Orlando', 'Orlando', '2027-03-01', '2027-03-10');

select lives_ok(format($q$insert into public.gastos_viaje (id, viaje_id, dia, concepto, monto_cents, moneda, categoria) values ('%s','%s','2027-03-02','Top Golf',12000,'USD','salidas')$q$, :'g1', :'v'), 'A anota un gasto del viaje');
select lives_ok(format($q$update public.gastos_viaje set concepto = 'Cena', monto_cents = 9000, categoria = 'comida' where id = '%s'$q$, :'g1'), 'A edita su gasto');
select throws_ok(format($q$insert into public.gastos_viaje (viaje_id, dia, concepto, monto_cents, moneda, pagado_por) values ('%s','2027-03-02','Cena',100,'USD','%s')$q$, :'v', :'ib'), '23503', null, 'Un pagado_por de otro viaje da 23503');
select throws_ok(format($q$insert into public.gastos_viaje (viaje_id, dia, concepto, monto_cents, moneda) values ('%s','2027-03-02','  ',100,'USD')$q$, :'v'), '23514', null, 'El concepto no puede quedar vacío');
reset role;

select tests.como(:'b');
select is((select count(*) from public.gastos_viaje where viaje_id = :'v'), 0::bigint, 'B no ve los gastos de V');
select throws_ok(format($q$insert into public.gastos_viaje (viaje_id, dia, concepto, monto_cents, moneda) values ('%s','2027-03-02','Intruso',100,'USD')$q$, :'v'), '42501', null, 'B no puede anotar en V');
reset role;

select tests.como(:'a');
select lives_ok(format($q$delete from public.gastos_viaje where id = '%s'$q$, :'g1'), 'A borra su gasto');
reset role;

select tests.como_anonimo();
select throws_ok($q$select * from public.gastos_viaje$q$, '42501', null, 'Anónimo no tiene acceso');
reset role;

select tests.como(:'a');
select is((select count(*) from public.gastos_viaje), 0::bigint, 'No quedan gastos');
reset role;

select * from finish();
rollback;
