begin;
select plan(5);

select tests.crear_usuario('a@x.com', 'Ana') as a \gset
select tests.crear_usuario('b@x.com', 'Beto') as b \gset
select gen_random_uuid() as v \gset
select gen_random_uuid() as r \gset

select tests.como(:'a');
insert into public.viajes (id, nombre, destino, inicio, fin) values (:'v', 'Orlando', 'Orlando', '2027-03-01', '2027-03-10');
insert into public.reservas (id, viaje_id, tipo, titulo) values (:'r', :'v', 'parque', 'Epcot');
select lives_ok(format($q$insert into storage.objects (bucket_id, name) values ('adjuntos', '%s/%s/x.pdf')$q$, :'v', :'r'), 'A sube a su viaje');
insert into public.adjuntos (viaje_id, reserva_id, ruta, nombre, tipo_mime)
  values (:'v', :'r', :'v' || '/' || :'r' || '/x.pdf', 'x.pdf', 'application/pdf');
reset role;

select tests.como(:'b');
select throws_ok(format($q$insert into storage.objects (bucket_id, name) values ('adjuntos', '%s/%s/x.pdf')$q$, :'v', :'r'), '42501');
select is((select count(*) from storage.objects), 0::bigint, 'B no ve objetos de V');
select is((select count(*) from public.adjuntos where viaje_id = :'v'), 0::bigint, 'B no ve adjuntos de V');
select throws_ok($q$insert into storage.objects (bucket_id, name) values ('adjuntos', 'sin-uuid/x.pdf')$q$, '42501');
reset role;

select * from finish();
rollback;
