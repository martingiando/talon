begin;
select plan(3);

select tests.crear_usuario('a@x.com', 'Ana') as a \gset
select gen_random_uuid() as v \gset
select gen_random_uuid() as w \gset
select gen_random_uuid() as g1 \gset

select tests.como(:'a');
insert into public.viajes (id, nombre, destino, inicio, fin) values (:'v', 'Orlando', 'Orlando', '2027-03-01', '2027-03-10');

select lives_ok(format($q$insert into public.gastos_viaje (id, viaje_id, dia, concepto, monto_cents, moneda, ticket_ruta) values ('%s','%s','2027-03-02','Top Golf',12000,'USD','%s/gastos/%s/f.jpg')$q$, :'g1', :'v', :'v', :'g1'), 'El ticket de su mismo viaje se guarda');
select throws_ok(format($q$insert into public.gastos_viaje (viaje_id, dia, concepto, monto_cents, moneda, ticket_ruta) values ('%s','2027-03-02','Cena',100,'USD','%s/gastos/%s/f.jpg')$q$, :'v', :'w', :'g1'), '23514', null, 'Un ticket de otro viaje da 23514');
select lives_ok(format($q$update public.gastos_viaje set ticket_ruta = null where id = '%s'$q$, :'g1'), 'Se puede quitar el ticket');
reset role;

select * from finish();
rollback;
