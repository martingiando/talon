begin;
select plan(19);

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
select is((select count(*) from storage.objects), 1::bigint, 'A ve su objeto');
select is((select count(*) from public.adjuntos where viaje_id = :'v'), 1::bigint, 'A ve su adjunto');
select throws_ok(format($q$insert into public.adjuntos (viaje_id, reserva_id, ruta, nombre, tipo_mime) values ('%s','%s','%s/%s/y.pdf','y.pdf','application/pdf')$q$, :'v', :'r', gen_random_uuid(), :'r'), '23514');
select throws_ok(format($q$update public.viajes set portada_ruta = '%s/p.png' where id = '%s'$q$, gen_random_uuid(), :'v'), '23514');
reset role;

select tests.como(:'b');
select throws_ok(format($q$insert into storage.objects (bucket_id, name) values ('adjuntos', '%s/%s/x.pdf')$q$, :'v', :'r'), '42501');
select is((select count(*) from storage.objects), 0::bigint, 'B no ve objetos de V');
select is((select count(*) from public.adjuntos where viaje_id = :'v'), 0::bigint, 'B no ve adjuntos de V');
select throws_ok($q$insert into storage.objects (bucket_id, name) values ('adjuntos', 'sin-uuid/x.pdf')$q$, '42501');
reset role;

-- archivos_de_viaje: lo que hay en Storage bajo la carpeta del viaje, solo para quien organiza
select gen_random_uuid() as otro \gset
select tests.como(:'a');
insert into storage.objects (bucket_id, name) values ('portadas', :'v' || '/p.png');
insert into public.viajes (id, nombre, destino, inicio, fin) values (:'otro', 'Miami', 'Miami', '2027-03-01', '2027-03-10');
insert into storage.objects (bucket_id, name) values ('portadas', :'otro' || '/q.png');
select results_eq(
  format($q$select bucket, nombre from public.archivos_de_viaje('%s') order by 1, 2$q$, :'v'),
  format($q$values ('adjuntos'::text, '%s/%s/x.pdf'::text), ('portadas', '%s/p.png')$q$, :'v', :'r', :'v'),
  'A lista los archivos de su viaje y no los de otro');
reset role;
select token as tok from public.invitaciones where viaje_id = :'v' \gset
select tests.como(:'b');
select public.unirse_a_viaje(:'tok');
select throws_ok(format($q$select * from public.archivos_de_viaje('%s')$q$, :'v'), '42501');
reset role;

-- #8: un viaje no se puede volver a crear con el id de uno borrado que dejó archivos
select gen_random_uuid() as v2 \gset
select tests.como(:'a');
insert into public.viajes (id, nombre, destino, inicio, fin) values (:'v2', 'Tampa', 'Tampa', '2027-03-01', '2027-03-10');
insert into storage.objects (bucket_id, name) values ('portadas', :'v2' || '/p.png');
delete from public.viajes where id = :'v2';
select throws_ok(format($q$insert into public.viajes (id, nombre, destino, inicio, fin) values ('%s', 'x', 'y', '2027-01-01', '2027-01-02')$q$, :'v2'), '23505');
reset role;

-- #10: una fila de adjuntos sin su archivo no traba el borrado
select gen_random_uuid() as v3 \gset
select gen_random_uuid() as r3 \gset
select tests.como(:'a');
insert into public.viajes (id, nombre, destino, inicio, fin) values (:'v3', 'Naples', 'Naples', '2027-03-01', '2027-03-10');
insert into public.reservas (id, viaje_id, tipo, titulo) values (:'r3', :'v3', 'parque', 'Epcot');
insert into public.adjuntos (viaje_id, reserva_id, ruta, nombre, tipo_mime)
  values (:'v3', :'r3', :'v3' || '/' || :'r3' || '/fantasma.pdf', 'fantasma.pdf', 'application/pdf');
select is((select count(*) from public.archivos_de_viaje(:'v3')), 0::bigint, 'una fila sin archivo no aparece');
delete from public.viajes where id = :'v3';
reset role;
select is((select count(*) from public.viajes where id = :'v3'), 0::bigint, 'el viaje con una fila sin archivo se borra');

-- #9: hasta 100 MB subidos por cuenta (cuenta lo ya subido: el último archivo puede pasarse hasta 10 MB)
select tests.como(:'a');
select lives_ok(format($q$insert into storage.objects (bucket_id, name, owner_id, metadata) values ('adjuntos', '%s/%s/grande.pdf', '%s', '{"size": 104857600}')$q$, :'v', :'r', :'a'),
  'A sube hasta llegar a 100 MB');
select throws_ok(format($q$insert into storage.objects (bucket_id, name, owner_id, metadata) values ('adjuntos', '%s/%s/otro.pdf', '%s', '{"size": 1}')$q$, :'v', :'r', :'a'), '42501');
reset role;
select tests.como(:'b');
select lives_ok(format($q$insert into storage.objects (bucket_id, name, owner_id, metadata) values ('adjuntos', '%s/%s/b.pdf', '%s', '{"size": 1}')$q$, :'v', :'r', :'b'),
  'el tope de A no frena a B');
-- y hasta 2000 archivos por cuenta: miles de archivos vacíos también llenan la base
select lives_ok(format($q$insert into storage.objects (bucket_id, name, owner_id, metadata)
  select 'adjuntos', '%s/%s/b' || n || '.pdf', '%s', '{"size": 1}' from generate_series(1, 1999) n$q$, :'v', :'r', :'b'), 'B llega a 2000 archivos');
select throws_ok(format($q$insert into storage.objects (bucket_id, name, owner_id, metadata) values ('adjuntos', '%s/%s/b-2001.pdf', '%s', '{"size": 1}')$q$, :'v', :'r', :'b'), '42501');
reset role;

select * from finish();
rollback;
