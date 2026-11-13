-- Única función ejecutable por anon: la usa el cron para que el proyecto no se pause.
create function public.ping() returns integer
language sql stable set search_path = '' as $$ select 1 $$;

revoke execute on function public.ping() from public;
grant execute on function public.ping() to anon, authenticated;
