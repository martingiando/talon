begin;
select plan(17);

select tests.crear_usuario('a@x.com', 'Ana') as a \gset
select tests.crear_usuario('b@x.com', 'Beto') as b \gset
select tests.crear_usuario('c@x.com', 'Ceci') as c \gset
select gen_random_uuid() as v \gset
select gen_random_uuid() as ski \gset

-- A crea V y queda de organizadora; B entra después
select tests.como(:'a');
insert into public.viajes (id, nombre, destino, inicio, fin) values (:'v', 'Orlando', 'Orlando', '2027-03-01', '2027-03-10');
reset role;
select id as ia from public.integrantes where viaje_id = :'v' and usuario_id = :'a' \gset
insert into public.integrantes (viaje_id, usuario_id, nombre) values (:'v', :'b', 'Beto');
select id as ib from public.integrantes where viaje_id = :'v' and usuario_id = :'b' \gset
select id as sa from public.equipaje where integrante_id = :'ia' and nombre = 'Valija' \gset
select id as sb from public.equipaje where integrante_id = :'ib' and nombre = 'Valija' \gset

select tests.como(:'a');
select is((select array_agg(nombre order by creado_en, id) from public.equipaje where viaje_id = :'v'),
  '{Documentación,"Bolso de mano","Carry on",Valija}'::text[], 'Las cuatro de entrada, en orden, al crear el viaje');
select is((select count(*) from public.equipaje where viaje_id = :'v'), 4::bigint, 'La organizadora no ve las secciones de B');
select lives_ok(format($q$insert into public.equipaje (id, viaje_id, integrante_id, nombre) values ('%s','%s','%s','Bolso de ski')$q$, :'ski', :'v', :'ia'), 'A suma una sección');
select is((select nombre from public.equipaje where viaje_id = :'v' order by creado_en desc, id desc limit 1), 'Bolso de ski', 'La sumada queda última');
select throws_ok(format($q$insert into public.equipaje (viaje_id, integrante_id, nombre) values ('%s','%s','Intrusa')$q$, :'v', :'ib'), '42501', null, 'A no puede sumar una sección a B');
select throws_ok(format($q$insert into public.equipaje (viaje_id, integrante_id, nombre) values ('%s','%s','  ')$q$, :'v', :'ia'), '23514', null, 'El nombre no puede quedar vacío');
select throws_ok(format($q$insert into public.equipaje (viaje_id, integrante_id, nombre) values ('%s','%s','%s')$q$, :'v', :'ia', repeat('x', 41)), '23514', null, 'El nombre tiene hasta 40 caracteres');
select lives_ok(format($q$insert into public.valija (viaje_id, integrante_id, seccion_id, texto) values ('%s','%s','%s','Lentes')$q$, :'v', :'ia', :'sa'), 'A agrega a su sección');
select throws_ok(format($q$insert into public.valija (viaje_id, integrante_id, seccion_id, texto) values ('%s','%s','%s','Lentes')$q$, :'v', :'ia', :'sb'), '23503', null, 'A no puede agregar en una sección de B');
reset role;

select tests.como(:'b');
select is((select array_agg(nombre order by creado_en, id) from public.equipaje where viaje_id = :'v'),
  '{Documentación,"Bolso de mano","Carry on",Valija}'::text[], 'B recibe las cuatro al entrar');
with x as (update public.equipaje set nombre = 'Cambiada' where id = :'ski' returning 1) select is(count(*), 0::bigint, 'B no cambia una sección de A') from x;
with x as (delete from public.equipaje where id = :'ski' returning 1) select is(count(*), 0::bigint, 'B no borra una sección de A') from x;
reset role;

select tests.como(:'a');
select is((select count(*) from public.equipaje where id = :'ski'), 1::bigint, 'La sección de A sigue');
delete from public.equipaje where id = :'sa';
select is((select count(*) from public.valija where viaje_id = :'v'), 0::bigint, 'Borrar una sección borra lo que tenía');
reset role;

select tests.como(:'c');
select throws_ok(format($q$insert into public.equipaje (viaje_id, integrante_id, nombre) values ('%s','%s','Intrusa')$q$, :'v', :'ia'), '42501', null, 'C, que no está en V, no puede sumar');
reset role;

select tests.como_anonimo();
select throws_ok($q$select * from public.equipaje$q$, '42501', null, 'Anónimo no tiene acceso');
reset role;

delete from public.integrantes where id = :'ib';
select is((select count(*) from public.equipaje where integrante_id = :'ib'), 0::bigint, 'Si sacan a B del viaje, sus secciones se borran');

select * from finish();
rollback;
