begin;
select plan(2);

select tests.crear_usuario('a@x.com', 'Ana') as a \gset
select gen_random_uuid() as v \gset

select tests.como(:'a');
insert into public.viajes (id, nombre, destino, inicio, fin) values (:'v', 'Orlando', 'Orlando', '2027-03-01', '2027-03-10');

select lives_ok(format($q$insert into public.reservas (viaje_id, tipo, titulo, inicio, fin) values ('%s','excursion','Everglades','2027-03-02 09:00','2027-03-02 00:00')$q$, :'v'), 'Mismo día con una sola hora');
select throws_ok(format($q$insert into public.reservas (viaje_id, tipo, titulo, inicio, fin) values ('%s','excursion','Everglades','2027-03-02 18:00','2027-03-02 09:00')$q$, :'v'), '23514');
reset role;

select * from finish();
rollback;
