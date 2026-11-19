begin;
select plan(40);

select tests.crear_usuario('a@x.com', 'Martín') as a \gset
select tests.crear_usuario('b@x.com') as b \gset
select tests.crear_usuario('c@x.com', 'Cata') as c \gset
select gen_random_uuid() as v \gset

select tests.como(:'a');
insert into public.viajes (id, nombre, destino, inicio, fin) values (:'v', 'Japón', 'Tokio', '2027-01-01', '2027-01-10');
reset role;
select is((select rol::text from public.integrantes where viaje_id = :'v' and usuario_id = :'a'), 'organizador', 'creador es organizador');
select is((select nombre from public.integrantes where viaje_id = :'v' and usuario_id = :'a'), 'Martín', 'nombre del creador');
select is((select count(*) from public.invitaciones where viaje_id = :'v'), 1::bigint, 'existe invitación');
select token as tok from public.invitaciones where viaje_id = :'v' \gset

select tests.como(:'b');
select is((select count(*) from public.viajes where id = :'v'), 0::bigint, 'B no ve viajes');
select is((select count(*) from public.integrantes where viaje_id = :'v'), 0::bigint, 'B no ve integrantes');
select is((select count(*) from public.invitaciones where viaje_id = :'v'), 0::bigint, 'B no ve invitaciones');
reset role;

select tests.como(:'a');
select throws_ok(format($q$insert into public.viajes (nombre, destino, inicio, fin, creado_por) values ('x','y','2027-01-01','2027-01-02','%s')$q$, :'b'), '42501');
select throws_ok($q$insert into public.viajes (nombre, destino, inicio, fin) values ('x','y','2027-01-05','2027-01-02')$q$, '23514');
reset role;

select tests.como(:'b');
select is(public.unirse_a_viaje(:'tok'), :'v'::uuid, 'unirse devuelve el viaje');
select is((select count(*) from public.viajes where id = :'v'), 1::bigint, 'B ve el viaje');
select is((select rol::text from public.integrantes where viaje_id = :'v' and usuario_id = :'b'), 'integrante', 'B es integrante');
select is((select nombre from public.integrantes where viaje_id = :'v' and usuario_id = :'b'), 'b', 'B sin nombre usa el email');
select public.unirse_a_viaje(:'tok');
select is((select count(*) from public.integrantes where viaje_id = :'v' and usuario_id = :'b'), 1::bigint, 'unirse es idempotente');
select throws_ok($q$select public.unirse_a_viaje(gen_random_uuid())$q$, 'P0001', 'invitacion_invalida');

update public.viajes set nombre = 'Japón 2' where id = :'v';
select is((select nombre from public.viajes where id = :'v'), 'Japón 2', 'B edita el viaje');
delete from public.viajes where id = :'v';
select is((select count(*) from public.viajes where id = :'v'), 1::bigint, 'B no borra el viaje');
select is((select count(*) from public.invitaciones where viaje_id = :'v'), 0::bigint, 'B no ve invitaciones');

update public.integrantes set nombre = 'Bea' where usuario_id = :'b' and viaje_id = :'v';
select is((select nombre from public.integrantes where usuario_id = :'b' and viaje_id = :'v'), 'Bea', 'B cambia su nombre');
update public.integrantes set nombre = 'Hack' where usuario_id = :'a' and viaje_id = :'v';
select is((select nombre from public.integrantes where usuario_id = :'a' and viaje_id = :'v'), 'Martín', 'B no cambia el de A');
select throws_ok(format($q$update public.viajes set creado_por = '%s'$q$, :'a'), '42501');
select throws_ok(format($q$update public.integrantes set rol = 'organizador' where usuario_id = '%s'$q$, :'b'), '42501');
reset role;

select tests.como(:'a');
-- el link solo lo genera la base: nadie puede poner un token elegido
select throws_ok(format($q$update public.invitaciones set token = gen_random_uuid() where viaje_id = '%s'$q$, :'v'), '42501');
select public.regenerar_link(:'v');
select tests.como(:'b');
select throws_ok(format($q$select public.unirse_a_viaje('%s')$q$, :'tok'), 'P0001', 'invitacion_invalida');
select throws_ok(format($q$select public.regenerar_link('%s')$q$, :'v'), '42501');
reset role;
select token as tok2 from public.invitaciones where viaje_id = :'v' \gset

select tests.como(:'c');
select is((select nombre from public.ver_invitacion(:'tok2')), 'Japón 2', 'C ve el nombre del viaje');
select is((select ya_integrante from public.ver_invitacion(:'tok2')), false, 'C todavía no es integrante');
select is((select count(*) from public.ver_invitacion(gen_random_uuid())), 0::bigint, 'token desconocido: sin filas');
reset role;
select is((select count(*) from public.integrantes where viaje_id = :'v' and usuario_id = :'c'), 0::bigint, 'ver la invitación no suma');
select tests.como(:'b');
select is((select ya_integrante from public.ver_invitacion(:'tok2')), true, 'B ya es integrante');
reset role;

select tests.como(:'a');
select id as ia from public.integrantes where viaje_id = :'v' and usuario_id = :'a' \gset
select id as ib from public.integrantes where viaje_id = :'v' and usuario_id = :'b' \gset
select public.sacar_integrante(:'v', :'ib');
select is((select se_fue_en is not null from public.integrantes where id = :'ib'), true, 'A saca a B');
reset role;
select isnt((select token from public.invitaciones where viaje_id = :'v'), :'tok2'::uuid, 'sacar a B cambia el link');
select tests.como(:'b');
select throws_ok(format($q$select public.unirse_a_viaje('%s')$q$, :'tok2'), 'P0001', 'invitacion_invalida');
select tests.como(:'a');
select throws_ok(format($q$select public.sacar_integrante('%s', '%s')$q$, :'v', :'ia'), 'P0001', 'no_a_vos_mismo', 'A no se saca a sí mismo');
delete from public.viajes where id = :'v';
select is((select count(*) from public.viajes where id = :'v'), 0::bigint, 'A borra el viaje');
reset role;

-- borrar un viaje con alguien más adentro: rotar el link en el borrado en cascada no lo traba
select gen_random_uuid() as v2 \gset
select tests.como(:'a');
insert into public.viajes (id, nombre, destino, inicio, fin) values (:'v2', 'Salta', 'Salta', '2027-02-01', '2027-02-05');
reset role;
select token as tok3 from public.invitaciones where viaje_id = :'v2' \gset
select tests.como(:'c');
select public.unirse_a_viaje(:'tok3');
select tests.como(:'a');
delete from public.viajes where id = :'v2';
reset role;
select is((select count(*) from public.viajes where id = :'v2'), 0::bigint, 'A borra un viaje con integrantes');

select tests.como_anonimo();
select throws_ok('select * from public.viajes', '42501');
select throws_ok(format($q$select public.unirse_a_viaje('%s')$q$, :'tok'), '42501');
reset role;
select is(has_function_privilege('anon', 'public.unirse_a_viaje(uuid)', 'execute'), false, 'anon sin execute');
select is(has_function_privilege('anon', 'public.ver_invitacion(uuid)', 'execute'), false, 'anon no ve invitaciones');
select is(has_function_privilege('anon', 'public.regenerar_link(uuid)', 'execute'), false, 'anon no cambia links');
select tests.como_anonimo();
reset role;

select * from finish();
rollback;
