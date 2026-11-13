begin;
select plan(2);

select tests.como_anonimo();
select is((select public.ping()), 1, 'anon ejecuta ping');
select throws_ok($q$select * from public.viajes$q$, '42501');
reset role;

select * from finish();
rollback;
