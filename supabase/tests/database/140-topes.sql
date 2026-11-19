begin;
select plan(24);

select tests.crear_usuario('a@x.com', 'Ana') as a \gset
select tests.crear_usuario('b@x.com', 'Beto') as b \gset
-- 70 letras antes de la arroba y sin nombre: el nombre del integrante sale del mail
select tests.crear_usuario(repeat('m', 70) || '@x.com') as largo \gset
select gen_random_uuid() as v \gset
select gen_random_uuid() as v4 \gset
select gen_random_uuid() as r4 \gset

select tests.como(:'a');
insert into public.viajes (id, nombre, destino, inicio, fin) values (:'v', 'Orlando + Miami', 'Orlando', '2027-09-04', '2027-09-18');
reset role;
select token as tok from public.invitaciones where viaje_id = :'v' \gset
select tests.como(:'b');
select public.unirse_a_viaje(:'tok');
reset role;
select id as ia from public.integrantes where viaje_id = :'v' and usuario_id = :'a' \gset
select id as ib from public.integrantes where viaje_id = :'v' and usuario_id = :'b' \gset
select id as sa from public.equipaje where integrante_id = :'ia' limit 1 \gset
select id as sb from public.equipaje where integrante_id = :'ib' limit 1 \gset

-- cantidades
select tests.como(:'a');
select lives_ok($q$insert into public.viajes (nombre, destino, inicio, fin)
  select 'Viaje ' || n, 'Orlando', '2027-01-01', '2027-01-02' from generate_series(1, 19) n$q$, 'hasta 20 viajes por cuenta');
select throws_ok($q$insert into public.viajes (nombre, destino, inicio, fin) values ('Viaje 21', 'Orlando', '2027-01-01', '2027-01-02')$q$, '54000');
select lives_ok(format($q$insert into public.reservas (viaje_id, tipo, titulo)
  select '%s', 'parque', 'Parque ' || n from generate_series(1, 300) n$q$, :'v'), 'hasta 300 reservas por viaje');
select throws_ok(format($q$insert into public.reservas (viaje_id, tipo, titulo) values ('%s', 'parque', 'Parque 301')$q$, :'v'), '54000');
select lives_ok(format($q$insert into public.valija (viaje_id, integrante_id, seccion_id, texto)
  select '%s', '%s', '%s', 'Cosa ' || n from generate_series(1, 300) n$q$, :'v', :'ia', :'sa'), 'hasta 300 cosas en la valija');
select throws_ok(format($q$insert into public.valija (viaje_id, integrante_id, seccion_id, texto) values ('%s', '%s', '%s', 'Una más')$q$, :'v', :'ia', :'sa'), '54000');
reset role;
select tests.como(:'b');
select lives_ok(format($q$insert into public.valija (viaje_id, integrante_id, seccion_id, texto) values ('%s', '%s', '%s', 'Pasaporte')$q$, :'v', :'ib', :'sb'),
  'la valija llena de A no frena la de B');
reset role;

-- mover filas de otro viaje propio tampoco pasa el tope
select id as vx from public.viajes where creado_por = :'a' and nombre = 'Viaje 1' \gset
select id as iax from public.integrantes where viaje_id = :'vx' and usuario_id = :'a' \gset
select id as sax from public.equipaje where integrante_id = :'iax' limit 1 \gset
select tests.como(:'a');
insert into public.reservas (viaje_id, tipo, titulo) values (:'vx', 'parque', 'Para mover');
insert into public.valija (viaje_id, integrante_id, seccion_id, texto) values (:'vx', :'iax', :'sax', 'Para mover');
select throws_ok(format($q$update public.reservas set viaje_id = '%s' where viaje_id = '%s'$q$, :'v', :'vx'), '54000');
select throws_ok(format($q$update public.valija set viaje_id = '%s', integrante_id = '%s', seccion_id = '%s' where integrante_id = '%s'$q$, :'v', :'ia', :'sa', :'iax'), '54000');
select lives_ok(format($q$update public.reservas set titulo = 'Movida no' where viaje_id = '%s'$q$, :'vx'), 'cambiar otra columna no cuenta como alta');
reset role;

-- largos
select tests.como(:'a');
select throws_ok(format($q$update public.reservas set codigo = repeat('x', 201) where viaje_id = '%s' and titulo = 'Parque 1'$q$, :'v'), '23514');
select throws_ok(format($q$update public.reservas set notas = repeat('x', 2001) where viaje_id = '%s' and titulo = 'Parque 1'$q$, :'v'), '23514');
select throws_ok(format($q$update public.reservas set detalles = jsonb_build_object('x', repeat('a', 5000)) where viaje_id = '%s' and titulo = 'Parque 1'$q$, :'v'), '23514');
select lives_ok(format($q$update public.reservas set codigo = repeat('x', 200) where viaje_id = '%s' and titulo = 'Parque 1'$q$, :'v'), 'código de 200 entra');
select lives_ok(format($q$update public.reservas set notas = repeat('x', 2000) where viaje_id = '%s' and titulo = 'Parque 1'$q$, :'v'), 'notas de 2000 entran');
select throws_ok(format($q$update public.viajes set destino = repeat('x', 201) where id = '%s'$q$, :'v'), '23514');
select throws_ok(format($q$insert into public.adjuntos (viaje_id, reserva_id, ruta, nombre, tipo_mime)
  select '%1$s', id, '%1$s/' || id || '/x.pdf', repeat('x', 201), 'application/pdf' from public.reservas where viaje_id = '%1$s' and titulo = 'Parque 1'$q$, :'v'), '23514');
select throws_ok(format($q$insert into public.gastos (viaje_id, concepto, total_cents, moneda) values ('%s', repeat('x', 121), 100, 'USD')$q$, :'v'), '23514');
reset role;
select tests.como(:'b');
select throws_ok(format($q$update public.integrantes set nombre = repeat('b', 61) where usuario_id = '%s'$q$, :'b'), '23514');
reset role;

-- lo que la app no controla se recorta: un mail largo crea un viaje y se une a otro
select tests.como(:'largo');
insert into public.viajes (id, nombre, destino, inicio, fin) values (:'v4', 'Japón', 'Tokio', '2027-01-01', '2027-01-10');
select public.unirse_a_viaje(:'tok');
reset role;
select is((select char_length(nombre) from public.integrantes where viaje_id = :'v4' and usuario_id = :'largo'), 60, 'al crear: nombre recortado a 60');
select is((select char_length(nombre) from public.integrantes where viaje_id = :'v' and usuario_id = :'largo'), 60, 'al unirse: nombre recortado a 60');

-- el gasto de una reserva toma su título: uno de 120 letras tiene que entrar
select tests.como(:'largo');
insert into public.reservas (id, viaje_id, tipo, titulo, estado, precio_cents, moneda)
  values (:'r4', :'v4', 'parque', repeat('t', 120), 'reservada', 1000, 'USD');
select lives_ok(format($q$insert into public.gastos_viaje (viaje_id, dia, concepto, monto_cents, moneda)
  select '%s', '2027-01-02', 'Gasto ' || n, 100, 'USD' from generate_series(1, 1000) n$q$, :'v4'), 'hasta 1000 gastos del día por viaje');
select throws_ok(format($q$insert into public.gastos_viaje (viaje_id, dia, concepto, monto_cents, moneda) values ('%s', '2027-01-02', 'Uno más', 100, 'USD')$q$, :'v4'), '54000');
reset role;
select is((select count(*) from public.gastos where reserva_id = :'r4'), 1::bigint, 'una reserva con título de 120 crea su gasto');

select * from finish();
rollback;
