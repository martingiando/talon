begin;
select plan(49);

select tests.crear_usuario('a@x.com', 'Caro') as a \gset
select tests.crear_usuario('b@x.com', 'Dani') as b \gset
select tests.crear_usuario('c@x.com', 'Chiara') as c \gset
select tests.crear_usuario('d@x.com', 'Juan') as d \gset
select gen_random_uuid() as v \gset
select gen_random_uuid() as w \gset
select gen_random_uuid() as x \gset
select gen_random_uuid() as y \gset
select gen_random_uuid() as t1 \gset
select gen_random_uuid() as t2 \gset

-- V: A lo crea, B y C se suman con el token
select tests.como(:'a');
insert into public.viajes (id, nombre, destino, inicio, fin) values (:'v', 'Orlando + Miami', 'Orlando', '2027-09-04', '2027-09-18');
reset role;
select token as tok0 from public.invitaciones where viaje_id = :'v' \gset
select tests.como(:'b');
select public.unirse_a_viaje(:'tok0');
select tests.como(:'c');
select public.unirse_a_viaje(:'tok0');
reset role;
select id as ia from public.integrantes where viaje_id = :'v' and usuario_id = :'a' \gset
select id as ib from public.integrantes where viaje_id = :'v' and usuario_id = :'b' \gset
select id as ic from public.integrantes where viaje_id = :'v' and usuario_id = :'c' \gset

-- B pagó algo en V y tiene una cosa en su valija
select gen_random_uuid() as g \gset
insert into public.gastos (id, viaje_id, concepto, total_cents, moneda) values (:'g', :'v', 'Hotel', 100000, 'USD');
insert into public.pagos (viaje_id, gasto_id, fecha, monto_cents, moneda, pagado_por) values (:'v', :'g', '2027-08-01', 50000, 'USD', :'ib');
insert into public.valija (viaje_id, integrante_id, seccion_id, texto)
select :'v', :'ib', id, 'Lentes' from public.equipaje where integrante_id = :'ib' and nombre = 'Valija';

-- T1 y T2: para elegir sucesor solo (A organiza; B y C se suman después)
insert into public.viajes (id, nombre, destino, inicio, fin, creado_por) values (:'t1', 'Salta', 'Salta', '2027-05-01', '2027-05-05', :'a');
insert into public.viajes (id, nombre, destino, inicio, fin, creado_por) values (:'t2', 'Bariloche', 'Bariloche', '2027-06-01', '2027-06-05', :'a');
insert into public.integrantes (viaje_id, usuario_id, nombre, creado_en) values (:'t1', :'b', 'Dani', now() + interval '1 hour'), (:'t1', :'c', 'Chiara', now() + interval '2 hours');
insert into public.integrantes (viaje_id, usuario_id, nombre, creado_en) values (:'t2', :'b', 'Dani', now() + interval '1 hour'), (:'t2', :'c', 'Chiara', now() + interval '1 hour');
select id as ia1 from public.integrantes where viaje_id = :'t1' and usuario_id = :'a' \gset
select id as ib1 from public.integrantes where viaje_id = :'t1' and usuario_id = :'b' \gset
select id as ia2 from public.integrantes where viaje_id = :'t2' and usuario_id = :'a' \gset
select id as ib2 from public.integrantes where viaje_id = :'t2' and usuario_id = :'b' \gset
select id as ic2 from public.integrantes where viaje_id = :'t2' and usuario_id = :'c' \gset

-- irse con sucesor elegido
select privado.irse(:'ia', :'ic');
select is((select rol::text from public.integrantes where id = :'ic'), 'organizador', 'el rol pasa a C');
select is((select rol::text || ' ' || (se_fue_en is not null) || ' ' || (usuario_id = :'a'::uuid) from public.integrantes where id = :'ia'),
  'integrante true true', 'A queda como ya no está, con su cuenta');
select throws_ok(format($q$select privado.irse('%s', null)$q$, :'ia'), 'P0001', 'ya_se_fue');

-- sucesor por defecto: el activo más viejo, y a igual creado_en el id menor
select privado.irse(:'ia1', null);
select is((select rol::text from public.integrantes where id = :'ib1'), 'organizador', 'sin sucesor, gana el más viejo');
select privado.irse(:'ia2', null);
select is((select id from public.integrantes where viaje_id = :'t2' and rol = 'organizador'),
  least(:'ib2'::text, :'ic2'::text)::uuid, 'si empatan, gana el id menor');

-- sucesores inválidos (ic organiza V): uno que ya se fue, la misma fila, uno de otro viaje
select throws_ok(format($q$select privado.irse('%s', '%s')$q$, :'ic', :'ia'), 'P0001', 'sucesor_invalido');
select throws_ok(format($q$select privado.irse('%s', '%s')$q$, :'ic', :'ic'), 'P0001', 'sucesor_invalido');
select throws_ok(format($q$select privado.irse('%s', '%s')$q$, :'ic', :'ib1'), 'P0001', 'sucesor_invalido');

-- B se va (no organiza): se borra lo suyo, el pago queda, el link cambia
select token as tok_antes from public.invitaciones where viaje_id = :'v' \gset
select privado.irse(:'ib', null);
select is((select count(*) from public.equipaje where integrante_id = :'ib'), 0::bigint, 'se borra el equipaje de B');
select is((select count(*) from public.valija where integrante_id = :'ib'), 0::bigint, 'se borra la valija de B');
select is((select pagado_por from public.pagos where gasto_id = :'g'), :'ib'::uuid, 'el pago de B sigue con su nombre');
select isnt((select token from public.invitaciones where viaje_id = :'v'), :'tok_antes'::uuid, 'irse cambia el link');
select token as tok1 from public.invitaciones where viaje_id = :'v' \gset

-- la última fila activa no se va
select throws_ok(format($q$select privado.irse('%s', null)$q$, :'ic'), 'P0001', 'solo_en_viaje');

-- quien se fue ya no ve nada ni cambia nada
select tests.como(:'b');
select is((select count(*) from public.viajes where id = :'v'), 0::bigint, 'B ya no ve el viaje');
select is((select count(*) from public.integrantes where viaje_id = :'v'), 0::bigint, 'B ya no ve integrantes');
select is((select count(*) from public.equipaje where viaje_id = :'v'), 0::bigint, 'B ya no ve equipaje');
with u as (update public.integrantes set nombre = 'Hack' where id = :'ib' returning 1) select is(count(*), 0::bigint, 'B no cambia su nombre') from u;
select is((select ya_integrante from public.ver_invitacion(:'tok1')), false, 'ver_invitacion: ya no es integrante');
reset role;

-- volver: misma fila, sin duplicar, con equipaje nuevo y el pago donde estaba
select tests.como(:'b');
select is(public.unirse_a_viaje(:'tok1'), :'v'::uuid, 'B vuelve al viaje');
reset role;
select is((select count(*) from public.integrantes where usuario_id = :'b' and viaje_id = :'v' and id = :'ib' and se_fue_en is null and rol = 'integrante'),
  1::bigint, 'vuelve en la misma fila, como integrante');
select is((select count(*) from public.integrantes where usuario_id = :'b' and viaje_id = :'v'), 1::bigint, 'no se duplica');
select is((select count(*) from public.equipaje where integrante_id = :'ib'), 4::bigint, 'B recibe las cuatro de entrada');
select is((select pagado_por from public.pagos where gasto_id = :'g'), :'ib'::uuid, 'el pago sigue en su fila');

-- sacar_integrante
select tests.como(:'b');
select throws_ok(format($q$select public.sacar_integrante('%s', '%s')$q$, :'v', :'ic'), '42501');
select tests.como(:'c');
select throws_ok(format($q$select public.sacar_integrante('%s', '%s')$q$, :'v', :'ic'), 'P0001', 'no_a_vos_mismo');
select throws_ok(format($q$select public.sacar_integrante('%s', '%s')$q$, :'v', :'ib1'), 'P0001', 'no_es_integrante');
select throws_ok(format($q$delete from public.integrantes where id = '%s'$q$, :'ib'), '42501', null, 'el organizador ya no borra filas directo');
select public.sacar_integrante(:'v', :'ib');
reset role;
select isnt((select se_fue_en from public.integrantes where id = :'ib'), null, 'C saca a B: queda ya no está');

-- salir_del_viaje
select tests.como(:'c');
select throws_ok(format($q$select public.salir_del_viaje('%s')$q$, :'v'), 'P0001', 'solo_en_viaje');
select tests.como(:'d');
select throws_ok(format($q$select public.salir_del_viaje('%s')$q$, :'v'), 'P0001', 'no_es_integrante');
reset role;
insert into public.viajes (id, nombre, destino, inicio, fin, creado_por) values (:'w', 'Salta 2027', 'Salta', '2027-10-01', '2027-10-05', :'a');
insert into public.integrantes (viaje_id, usuario_id, nombre) values (:'w', :'b', 'Dani'), (:'w', :'c', 'Chiara');
select id as icw from public.integrantes where viaje_id = :'w' and usuario_id = :'c' \gset
select id as ibw from public.integrantes where viaje_id = :'w' and usuario_id = :'b' \gset
select tests.como(:'a');
select public.salir_del_viaje(:'w', :'icw');
reset role;
select is((select rol::text from public.integrantes where id = :'icw'), 'organizador', 'al salir, el rol pasa al sucesor elegido');

-- borrar_mi_cuenta: B está solo en X, y la cuenta no se toca
insert into public.viajes (id, nombre, destino, inicio, fin, creado_por) values (:'x', 'Solo', 'Mendoza', '2027-11-01', '2027-11-05', :'b');
select tests.como(:'b');
select throws_ok($q$select public.borrar_mi_cuenta()$q$, 'P0001', 'solo_en_viaje');
reset role;
select is((select count(*) from auth.users where id = :'b'), 1::bigint, 'estando solo en un viaje, la cuenta sigue');
select is((select count(*) from public.integrantes where id = :'ibw' and se_fue_en is null), 1::bigint, 'y no se movió nada');
delete from public.viajes where id = :'x';

-- Y: B organiza con C y D; D se va. Un sucesor que ya se fue no vale y no cambia nada.
insert into public.viajes (id, nombre, destino, inicio, fin, creado_por) values (:'y', 'Bariloche 2027', 'Bariloche', '2027-12-01', '2027-12-05', :'b');
insert into public.integrantes (viaje_id, usuario_id, nombre) values (:'y', :'c', 'Chiara'), (:'y', :'d', 'Juan');
select id as iby from public.integrantes where viaje_id = :'y' and usuario_id = :'b' \gset
select id as icy from public.integrantes where viaje_id = :'y' and usuario_id = :'c' \gset
select id as idy from public.integrantes where viaje_id = :'y' and usuario_id = :'d' \gset
select privado.irse(:'idy', null);
select tests.como(:'b');
select throws_ok(format($q$select public.borrar_mi_cuenta('{"%s": "%s"}')$q$, :'y', :'idy'), 'P0001', 'sucesor_invalido');
reset role;
select is((select count(*) from auth.users where id = :'b'), 1::bigint, 'con un sucesor inválido, la cuenta sigue');
select is((select rol::text from public.integrantes where id = :'iby'), 'organizador', 'y el rol sigue igual');

-- ahora sí
select tests.como(:'b');
select public.borrar_mi_cuenta(jsonb_build_object(:'y', :'icy'));
reset role;
select is((select count(*) from auth.users where id = :'b'), 0::bigint, 'la cuenta se borra');
select is((select count(*) from public.integrantes where id in (:'ib', :'ibw', :'iby', :'ib1', :'ib2') and se_fue_en is not null and usuario_id is null),
  5::bigint, 'todas sus filas quedan como ya no está, también la de V donde ya no estaba');
select is((select count(*) from public.integrantes where viaje_id = :'t1' and rol = 'organizador' and se_fue_en is null and usuario_id is not null), 1::bigint, 'T1 sigue con un organizador activo');
select is((select count(*) from public.integrantes where viaje_id = :'t2' and rol = 'organizador' and se_fue_en is null and usuario_id is not null), 1::bigint, 'T2 sigue con un organizador activo');
select is((select count(*) from public.integrantes where viaje_id = :'w' and rol = 'organizador' and se_fue_en is null and usuario_id is not null), 1::bigint, 'W sigue con un organizador activo');
select is((select count(*) from public.integrantes where viaje_id = :'y' and rol = 'organizador' and se_fue_en is null and usuario_id is not null), 1::bigint, 'Y sigue con un organizador activo');
select is((select rol::text from public.integrantes where id = :'icy'), 'organizador', 'Y lo organiza el sucesor elegido');

-- permisos
select is(has_function_privilege('anon', 'public.sacar_integrante(uuid, uuid)', 'execute'), false, 'anon no saca gente');
select is(has_function_privilege('anon', 'public.salir_del_viaje(uuid, uuid)', 'execute'), false, 'anon no sale de viajes');
select is(has_function_privilege('anon', 'public.borrar_mi_cuenta(jsonb)', 'execute'), false, 'anon no borra cuentas');

select is(has_function_privilege('authenticated', 'privado.irse(uuid, uuid)', 'execute'), false, 'authenticated no llama a irse');
select is(has_function_privilege('authenticated', 'privado.sacar_integrante(uuid, uuid)', 'execute')
  and has_function_privilege('authenticated', 'privado.salir_del_viaje(uuid, uuid)', 'execute')
  and has_function_privilege('authenticated', 'privado.borrar_mi_cuenta(jsonb)', 'execute'), true, 'authenticated sigue llamando a las tres de privado');

select * from finish();
rollback;
