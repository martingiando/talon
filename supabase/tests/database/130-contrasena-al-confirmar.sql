begin;
select plan(3);

-- #6 de la revisión de seguridad: una contraseña puesta antes de que el dueño del mail lo confirme no sobrevive.
select tests.crear_usuario('previa@x.com') as previa \gset
select tests.crear_usuario('otra@x.com') as otra \gset
update auth.users set encrypted_password = extensions.crypt('del-atacante', extensions.gen_salt('bf'))
  where id in (:'previa', :'otra');

update auth.users set email_confirmed_at = now() where id = :'previa';
select is((select encrypted_password from auth.users where id = :'previa'), '',
  'al confirmar el mail se borra la contraseña puesta antes');

update auth.users set encrypted_password = 'puesta-ya-confirmado' where id = :'previa';
select is((select encrypted_password from auth.users where id = :'previa'), 'puesta-ya-confirmado',
  'con el mail ya confirmado, la contraseña se puede cambiar');

update auth.users set raw_user_meta_data = '{"full_name":"Ceci"}' where id = :'otra';
select isnt((select encrypted_password from auth.users where id = :'otra'), '',
  'otro cambio sin confirmar el mail no toca la contraseña');

select * from finish();
rollback;
