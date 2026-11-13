begin;
select plan(28);

select tests.crear_usuario('a@x.com', 'Martín') as a \gset
select tests.crear_usuario('b@x.com') as b \gset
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
update public.invitaciones set token = gen_random_uuid() where viaje_id = :'v';
select tests.como(:'b');
select throws_ok(format($q$select public.unirse_a_viaje('%s')$q$, :'tok'), 'P0001', 'invitacion_invalida');
reset role;

select tests.como(:'a');
delete from public.integrantes where usuario_id = :'b' and viaje_id = :'v';
select is((select count(*) from public.integrantes where usuario_id = :'b'), 0::bigint, 'A saca a B');
delete from public.integrantes where usuario_id = :'a' and viaje_id = :'v';
select is((select count(*) from public.integrantes where usuario_id = :'a'), 1::bigint, 'A no se saca a sí mismo');
delete from public.viajes where id = :'v';
select is((select count(*) from public.viajes where id = :'v'), 0::bigint, 'A borra el viaje');
reset role;

select tests.como_anonimo();
select throws_ok('select * from public.viajes', '42501');
select throws_ok(format($q$select public.unirse_a_viaje('%s')$q$, :'tok'), '42501');
reset role;
select is(has_function_privilege('anon', 'public.unirse_a_viaje(uuid)', 'execute'), false, 'anon sin execute');
select tests.como_anonimo();
reset role;

select * from finish();
rollback;
