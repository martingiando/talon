-- #6 de la revisión de seguridad: alguien puede crear la cuenta con el mail de otra persona y una contraseña suya.
-- Cuando el dueño del mail entra con su código, Supabase confirma la cuenta y esa contraseña seguía sirviendo.
-- Talón no usa contraseñas: una puesta antes de confirmar el mail no sobrevive a la confirmación.
create function privado.sin_contrasena_previa() returns trigger language plpgsql set search_path = '' as $$
begin
  if old.email_confirmed_at is null and new.email_confirmed_at is not null then
    new.encrypted_password := '';
  end if;
  return new;
end $$;

revoke execute on function privado.sin_contrasena_previa() from public, anon, authenticated;

create trigger sin_contrasena_previa before update on auth.users
  for each row execute function privado.sin_contrasena_previa();
