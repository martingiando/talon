begin;
select plan(13);

select tests.crear_usuario('a@x.com', 'Ana') as a \gset
select tests.crear_usuario('b@x.com', 'Beto') as b \gset
select tests.crear_usuario('c@x.com', 'Ceci') as c \gset
select gen_random_uuid() as v \gset
select gen_random_uuid() as k1 \gset
select gen_random_uuid() as k2 \gset

-- A crea V y queda de organizadora
select tests.como(:'a');
insert into public.viajes (id, nombre, destino, inicio, fin) values (:'v', 'Orlando', 'Orlando', '2027-03-01', '2027-03-10');
reset role;
select id as ia from public.integrantes where viaje_id = :'v' and usuario_id = :'a' \gset
insert into public.integrantes (viaje_id, usuario_id, nombre) values (:'v', :'b', 'Beto');
select id as ib from public.integrantes where viaje_id = :'v' and usuario_id = :'b' \gset

select tests.como(:'a');
select lives_ok(format($q$insert into public.valija (id, viaje_id, integrante_id, texto) values ('%s','%s','%s','Lentes')$q$, :'k1', :'v', :'ia'), 'A agrega a su valija');
select throws_ok(format($q$insert into public.valija (viaje_id, integrante_id, texto) values ('%s','%s','Intruso')$q$, :'v', :'ib'), '42501', null, 'A no puede agregar a la valija de B');
select throws_ok(format($q$insert into public.valija (viaje_id, integrante_id, texto) values ('%s','%s','  ')$q$, :'v', :'ia'), '23514', null, 'El texto no puede quedar vacío');
select throws_ok(format($q$insert into public.valija (viaje_id, integrante_id, texto) values ('%s','%s','%s')$q$, :'v', :'ia', repeat('x', 81)), '23514', null, 'El texto tiene hasta 80 caracteres');
reset role;

select tests.como(:'b');
select lives_ok(format($q$insert into public.valija (id, viaje_id, integrante_id, texto) values ('%s','%s','%s','Remedios')$q$, :'k2', :'v', :'ib'), 'B agrega a su valija');
select is((select count(*) from public.valija where viaje_id = :'v'), 1::bigint, 'B ve solo lo suyo');
with x as (update public.valija set texto = 'Cambiado', hecho = true where id = :'k1' returning 1) select is(count(*), 0::bigint, 'B no cambia lo de A') from x;
with x as (delete from public.valija where id = :'k1' returning 1) select is(count(*), 0::bigint, 'B no borra lo de A') from x;
reset role;

select tests.como(:'a');
select is((select count(*) from public.valija where viaje_id = :'v'), 1::bigint, 'La organizadora no ve la valija de B');
select is((select texto || ':' || hecho from public.valija where id = :'k1'), 'Lentes:false', 'Lo de A sigue igual');
reset role;

select tests.como(:'c');
select throws_ok(format($q$insert into public.valija (viaje_id, integrante_id, texto) values ('%s','%s','Intruso')$q$, :'v', :'ia'), '42501', null, 'C, que no está en V, no puede agregar');
reset role;

select tests.como_anonimo();
select throws_ok($q$select * from public.valija$q$, '42501', null, 'Anónimo no tiene acceso');
reset role;

delete from public.integrantes where id = :'ib';
select is((select count(*) from public.valija where id = :'k2'), 0::bigint, 'Si sacan a B del viaje, su valija se borra');

select * from finish();
rollback;
