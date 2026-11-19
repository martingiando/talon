# Arreglos de seguridad antes de compartir Talón

Fecha: 2026-11-19. Base: la revisión de seguridad `run-1` (informe en `~/security-audit-skill/TravelApp/run-1/`, 12 pistas `needs_validation`). Main en `5fd12bc`.

## Por qué

El dueño quiere poder compartir Talón con cualquier persona. Hoy lo usan dos personas que se conocen, y en producción ya están los códigos de reserva reales del viaje. Esos códigos son lo más sensible de la app: con el código y el apellido se puede ver o cambiar una reserva en la web de la aerolínea o del hotel. La revisión encontró 12 pistas. El dueño pidió cerrarlas todas.

## Objetivos

- Que vaciar el cupo de mails de login cueste un captcha por mail, y que nadie pueda trabar el login de los demás desde el servidor de Talón (#1, #7).
- Que un link no pueda meterte en una cuenta ajena (#3) ni en un viaje ajeno sin que lo confirmes (#2).
- Que a quien sacaste de un viaje no pueda volver con el link viejo (#4), y que el link solo lo pueda generar la base (#5).
- Que una cuenta creada por otra persona con tu mail y una contraseña no sobreviva a tu primer login (#6), si se reproduce.
- Que borrar un viaje no se pueda trabar y no deje archivos que reaparezcan (#8, #10).
- Topes para que una sola cuenta no pueda ocupar más de un 15–20% de la base ni un 10% de Storage del plan gratuito, y que llenarlo exija muchas cuentas, cada una con su captcha y su mail real (#9). No es una garantía contra muchas cuentas.
- Dar de baja la red local (#11).

## No objetivos

- Cifrar o hashear los códigos de reserva: la app tiene que mostrarlos, también sin señal. Los protege RLS.
- El límite por IP de la renovación de sesión que hace `proxy.ts` desde el servidor (`token_refresh`, 150 cada 5 minutos). Sigue compartido entre todos; recién importa con muchos usuarios.
- `Sb-Forwarded-For`, MFA, borrar la cuenta, y el resto de las 49 mejoras menores que no tocan este código.
- Un proveedor de mails propio. El cupo es de 30 mails por hora para todo el proyecto, por Gmail. Con el captcha, vaciarlo exige resolver 30 captchas por hora a mano o pagando, pero sigue siendo posible. El arreglo de fondo necesita un dominio propio y un proveedor transaccional; queda anotado en `docs/pendientes.md`.
- Códigos de 8 dígitos: cambian la pantalla de seis casillas. En su lugar el código vence antes (tanda 1).
- Cualquier cambio de diseño visual fuera de las dos pantallas nuevas.

## Anti-objetivos

- Que entrar sea más difícil para ellos dos que hoy, salvo el captcha (que con el modo Managed casi nunca pide nada).
- Textos que sugieran que Talón reserva, paga, avisa o importa (ver "wording honesto").
- Que un código de reserva aparezca en el repo, en pruebas, en capturas o en cualquier cosa compartida.

## Restricciones

- Next.js 16.4.6: leer `node_modules/next/dist/docs/` antes de escribir código de Next (AGENTS.md).
- Plan gratuito (Nano) de Supabase: 500 MB de base y 1 GB de Storage. Pasarse no genera cobro: Supabase avisa y puede restringir el proyecto.
- Push a `main` publica en Vercel. Migraciones a la nube antes que el código (`supabase db push --remote --dry-run`, después `--yes`). Antes de cada `config push`, `supabase config diff` y revisar que no toque el SMTP ni el secreto del captcha.
- Nunca `supabase db reset` (la base local tiene datos reales). `supabase test db` solo en local.
- Datos de prueba: los del Excel real; los códigos de reserva en las pruebas son `PRUEBA1` a `PRUEBA5`, nunca reales.
- Cloudflare Turnstile ya está creado. La Site Key está en Vercel (`NEXT_PUBLIC_TURNSTILE_SITE_KEY`, Production). La Secret Key la tiene el dueño y la pega él en el panel de Supabase; nunca pasa por el repo, el chat ni Vercel.

## Enfoques considerados

**Link del mail (#3).**
- A: mantener el link y que `/auth/confirm` muestre "Vas a entrar como …" con un botón "Entrar" que valida por POST.
- B: que el mail traiga solo el código.

**Elegido: B (lo eligió el dueño).** Ellos usan el código. Además, en el iPhone el link abre Safari y no la app instalada, y algunos correos abren los links solos para revisarlos y gastan el código. B borra código en vez de agregarlo.

**Límite compartido por IP (#7).**
- Reenviar la IP del cliente con `Sb-Forwarded-For`, que necesita una clave secreta en el servidor.
- Pedir y validar el código desde el navegador.

**Elegido: el navegador.** Con B ya no hace falta el servidor para el login, el captcha se resuelve en el navegador de todos modos, y no se agrega ninguna clave secreta.

**Captcha (#1).** Turnstile (lo eligió el dueño) con `@marsidev/react-turnstile` 1.6.3, que acepta React 19. Es la librería conocida para esto y el dueño prefiere librerías a código propio.

**Cuenta creada antes con contraseña (#6).**
- Bloquear las cuentas con contraseña no sirve: GoTrue les pone una contraseña al azar también a las cuentas que se crean por código.
- Elegido, solo si se reproduce: al confirmar el mail por primera vez, borrar cualquier contraseña anterior.

**Link de invitación (#4, #5).** Se rota el token en la base: un trigger al sacar a alguien, y una función para "Cambiar link". La alternativa de hacerlo en la Server Action se descartó porque no cubre a quien llame a la API directo.

**Borrado del viaje (#8, #10).** Se borra lo que hay en Storage bajo la carpeta del viaje, en vez de lo que dice la tabla `adjuntos`. Con eso se resuelven a la vez las filas sin archivo (#10) y los archivos sin fila (#8).

**Historia de git (#12).** Hecho el 2026-11-19, ver al final.

## Tanda 1: login (#1, #3, #6, #7) y red local (#11)

### Qué ve la persona

- Paso 1: "Tu mail", el widget de Cloudflare y "Mandame el código". En modo Managed casi siempre se resuelve solo.
- Paso 2: el código de 6 dígitos, igual que hoy. Se manda solo al completar y tiene la opción de reenviar.
- El mail trae el código y ya no tiene link: "Tu código para entrar a Talón … Vale 15 minutos. Si no pediste entrar a Talón, ignorá este mail."

### Cómo

- `FormularioLogin` llama a `crearClienteNavegador().auth.signInWithOtp({ email, options: { captchaToken } })` y a `auth.verifyOtp({ email, token, type: 'email' })` desde el navegador. Si sale bien, hace `location.replace(destinoSeguro(next))`. `proxy.ts` ya manda a `/nombre?next=` a quien no tiene nombre, así que no hace falta repetir esa lógica.
- El token de Turnstile sirve una sola vez. Después de cada pedido, salga bien o mal, se reinicia el widget. "Reenviar" del paso 2 necesita un token nuevo, y cómo dárselo (el mismo widget o uno en el paso 2) queda a criterio del builder.
- Mensajes:
  - 429 o `over_email_send_rate_limit` al pedir: "Esperá un minuto y pedí otro código.", como hoy.
  - 429 al validar: el mismo mensaje, nunca "venció" (mejora menor).
  - Código incorrecto o vencido: el texto que ya existe.
  - Falla del captcha: "No pudimos comprobar que no seas un robot. Probá de nuevo."
- La validación del mail que hoy hace `pedirLink` pasa al cliente. Se borran `app/login/acciones.ts`, `app/auth/confirm/route.ts`, `'/auth/'` de `PUBLICAS` en `lib/nombre.ts` y el mensaje `ERRORES.link` del formulario.
- Plantilla `supabase/plantillas/link-magico.html`: se saca la frase del link y "Vale una hora" pasa a "Vale 15 minutos". La plantilla sirve para `magic_link` y para `confirmation`.
- Vencimiento del código: `[auth.email] otp_expiry = 900`. Rige en local y en producción.
  - Quien quiera adivinarlo no necesita la app: puede llamar a Supabase directo con la clave pública, desde muchas direcciones.
  - Con 15 minutos en vez de una hora tiene la cuarta parte del tiempo.
- `crearClienteNavegador` con `auth: { detectSessionInUrl: false }`.
  - Sin el link, ninguna sesión entra por la URL.
  - Así, un link armado a mano contra `/auth/v1/verify` de Supabase, con `redirect_to` a Talón, no deja una sesión ajena en el navegador.
- Bloque de producción en `config.toml`: fijar `[remotes.produccion.auth.rate_limit] email_sent = 30`, el valor que hoy tiene la nube. Así `config push` no le sube el cupo a 100, que es el valor local.
- Local:
  - `.env.local` lleva la Site Key de prueba de Cloudflare `1x00000000000000000000AA`, que siempre pasa.
  - `config.toml` lleva este bloque:
    ```toml
    [auth.captcha]
    enabled = true
    provider = "turnstile"
    secret = "1x0000000000000000000000000000000AA"  # clave de prueba pública de Cloudflare: siempre pasa
    ```
  - El bloque de producción repite el captcha con el secreto vacío. La CLI no manda un secreto vacío (`push.secrets.ts`: estado `not_set`), así que nunca pisa el real:
    ```toml
    [remotes.produccion.auth.captcha]
    enabled = true
    provider = "turnstile"
    secret = ""
    ```
  - Verificar con `supabase config diff` antes de cualquier push. Sin este bloque, el próximo `config push` mandaría la clave de prueba a producción y el captcha dejaría pasar a cualquiera.
- `.gitignore`: sumar `.env`, `.env.production` y `supabase/.env` (mejora menor).
- #6, primero en la compu: crear con `signUp` una cuenta con contraseña para un mail de prueba, entrar con el código de ese mail (desde Mailpit) y probar `signInWithPassword` con la contraseña.
  - Si entra, una migración agrega un trigger `before update` sobre `auth.users`, con la función en `privado`. Cuando `email_confirmed_at` pasa de null a un valor, pone `encrypted_password = ''`.
  - Un pgTAP o un script lo comprueba, y el e2e de cuenta nueva tiene que seguir andando.
  - Si no entra, no se cambia nada y se anota el resultado en `docs/pendientes.md`.
- #11:
  - Borrar `docs/red-local.md` y `docs/red-local/`.
  - En `config.toml`, `site_url` local pasa a `http://127.0.0.1:3000` y se saca el comentario de la red local.
  - En `docs/pendientes.md`, sacar las referencias a la red local.
  - Si Caddy está corriendo, se detiene solo ese PID.
  - El certificado raíz de Caddy sigue de confianza en los dos iPhones, y su llave privada está en `%APPDATA%\Caddy\pki`. Quien tuviera esa llave podría interceptar el HTTPS de esos teléfonos. Para cerrarlo:
    - Pasos del dueño:
      - En cada iPhone, borrar el perfil del certificado de Caddy (Ajustes → General → VPN y gestión de dispositivos).
      - Sacar las reglas de firewall de `caddy.exe` (hace falta ser administrador; se le da el comando).
    - En la compu: `caddy untrust`, que también puede pedir administrador, borrar `%APPDATA%\Caddy\pki` y desinstalar Caddy con scoop.

### Pruebas

- e2e:
  - `entrar()` en `e2e/ayudantes.ts` usa `codigoDelMail` y se borra `linkDelMail`.
  - El test "el link abierto en otro contexto…" de `login.spec.ts` pasa a comprobar que el mail no trae link.
  - Un test nuevo prueba que reenviar el código anda dos veces seguidas, porque el token de Turnstile se reinicia.
  - Un test nuevo pide un código para la cuenta A y arma a mano un link a `/auth/v1/verify` con `redirect_to` a Talón. Estando adentro como B, abrir ese link tiene que dejar la sesión de B.
- Las e2e corren con la Site Key de prueba y necesitan internet (el script sale de `challenges.cloudflare.com`). El build de `sin-conexion` toma la clave de `.env.local`.

### Publicación

1. Push del código. En producción el captcha todavía está apagado, así que Supabase ignora el token y el login sigue andando. El dueño prueba entrar desde el celu.
2. El dueño pega la Secret Key en Supabase (Attack Protection: Turnstile, la Secret y Save).
3. `supabase config diff` y después `config push --yes`. El diff tiene que mostrar solo la plantilla, `otp_expiry` y el captcha habilitado. No puede mostrar ni el secreto, ni el SMTP, ni los límites.
4. El dueño vuelve a entrar desde el celu.
5. Si algo falla, apagar el captcha en el panel deja el login andando.

## Tanda 2: invitaciones (#2, #4, #5)

### Qué ve la persona

`/invitacion/<token>` pasa a ser una página:

```
Te invitaron a un viaje
Orlando + Miami septiembre 2027
[ Unirme al viaje ]
```

- Usa el mismo encabezado de pase que el login (`CabezaPase`).
- Quien ya es integrante va directo al viaje.
- Un token desconocido va a `/?invitacion=invalida`, como hoy.

### Cómo

- Migración:
  - `privado.ver_invitacion(p_token uuid)`: definer, devuelve `viaje_id`, `nombre` y `ya_integrante`, o ninguna fila si el token no existe. Tiene su wrapper invoker en `public`, como `unirse_a_viaje`.
  - `privado.regenerar_link(p_viaje uuid)`: definer. Sale con error si quien llama no es `es_organizador`; si lo es, pone `token = gen_random_uuid()`. Wrapper en `public`.
  - `revoke update on public.invitaciones from authenticated` y `drop policy invitaciones_update`.
  - Trigger `after delete on public.integrantes for each row when (old.rol <> 'organizador')` con una función definer que rota el token del viaje. En el borrado en cascada de un viaje no hace nada.
- App:
  - `app/invitacion/[token]/route.ts` se reemplaza por `page.tsx` y una Server Action que llama a `unirse_a_viaje` y redirige a `/viajes/<id>`. Las Server Actions ya verifican el origen, así que un sitio ajeno no puede unirte.
  - `regenerarLink` llama a `rpc('regenerar_link')`.
  - El diálogo "¿Eliminamos a … del viaje?" suma una línea: "El link para invitar va a cambiar." Sin ella, quien tenga el link en un grupo y todavía no se haya unido se lo encuentra inválido sin saber por qué.
- El login con invitación queda así: `/login?next=/invitacion/<t>`, el código, `/nombre?next=…` si hace falta, la página de confirmación y "Unirme al viaje".

### Pruebas

- pgTAP en `010-viajes.sql`:
  - El `update` directo del token (línea ~51) ahora tiene que fallar.
  - El organizador rota el token con `regenerar_link` y un integrante no puede.
  - A quien sacaron no puede volver con el token viejo.
  - `ver_invitacion` devuelve el nombre del viaje con un token válido y ninguna fila con uno desconocido.
- e2e:
  - `invitacion.spec.ts`: después de entrar, tocar "Unirme al viaje". La segunda visita va directo al viaje. El link viejo da inválida. A Beto, después de sacarlo, el link que tenía le da inválida (chequeo nuevo).
  - Ajustar `pagos.spec.ts:369` y `nombre.spec.ts:59`.

### Publicación

Primero `db push` de la migración, después el push del código. Entre los dos pasos el link de invitación sigue andando con la página vieja.

## Tanda 3: datos (#8, #9, #10)

### Cómo

- `privado.archivos_de_viaje(p_viaje uuid)`: definer, solo para el organizador. Devuelve `(bucket, nombre)` de `storage.objects` en `adjuntos` y `portadas` con `name like p_viaje || '/%'`. Tiene su wrapper en `public`.
- `borrarViaje`:
  1. Autoriza por `es_organizador` y no por `creado_por` (mejora menor).
  2. Pide la lista a `archivos_de_viaje` y borra todo con `storage.remove`.
  3. Vuelve a pedir la lista, y si quedó algo devuelve el error que ya existe.
  4. Recién después borra el viaje.

  La política `archivos_delete` ya deja al organizador borrar los archivos de los demás integrantes.
- #8: trigger `before insert on public.viajes`. Rechaza el alta si existen objetos en `storage.objects` bajo `new.id || '/'`. Los archivos no pueden existir antes que el viaje, porque subirlos pide ser integrante.
- #9, topes. Hoy, en la base local con el viaje real, el máximo es de 2 viajes por cuenta, 15 reservas, 11 planes y 7 pagos por viaje. El `detalles` más grande ocupa 391 bytes.
  - Largo máximo en las 11 columnas de texto o `jsonb` que hoy no tienen `check`:
    - `reservas.codigo`, `reservas.ciudad`, `reservas.proveedor`, `viajes.destino` y `adjuntos.nombre`: 200.
    - `adjuntos.tipo_mime`: 100.
    - `gastos.concepto`: 80, como las otras columnas de concepto.
    - `integrantes.nombre`: 60. `cambiarMiNombre` también tiene que aplicar los 60 (mejora menor).
    - `reservas.notas` y `reservas.link`: 2000.
    - `reservas.detalles`: `pg_column_size(...) <= 4096`.
    - Ningún tope puede ser menor que el `maxLength` de su formulario.
    - Antes de la migración, una consulta de solo lectura en la nube confirma que ningún dato existente rompe los `check`.
  - Cantidades: una sola función `privado.tope()` para triggers `before insert`, con el máximo en `TG_ARGV`.
    - Hasta 20 viajes por cuenta (`creado_por`).
    - Hasta 300 filas por viaje en cada lista: `reservas`, `pagos`, `gastos`, `gastos_viaje`, `planes`, `adjuntos`, `integrantes`, `valija` y `equipaje`.
    - Peor caso por cuenta: unos 20 viajes × 4,5 MB, o sea alrededor de 90 MB, un 18% de los 500 MB.
  - Storage: hasta 100 MB por cuenta. A `archivos_insert` se le agrega que la suma de `metadata->>'size'` de los objetos con `owner_id = auth.uid()` sea menor que 100 MB. Como cada archivo pesa hasta 10 MB, el máximo real es 110 MB.
    - Cambio respecto de lo charlado: se había dicho "100 archivos por cuenta", pero con el plan gratuito eso podía llenar el GB entero con una sola cuenta.
    - Las fotos de vouchers ya se achican antes de subir (`2dd2f5f`), así que una persona normal usa mucho menos.
  - Sin pantallas nuevas: quien choque un tope ve el error genérico que ya existe.

### Pruebas

- pgTAP:
  - Borrar un viaje con una fila de `adjuntos` sin objeto.
  - Recrear un viaje con un id que tiene objetos.
  - Topes de texto y de cantidad (con un máximo chico en el test, o insertando hasta el tope).
  - Que el tope de Storage rechace al pasarse.
- e2e: el borrado de viaje con archivos sigue andando (ya existe; `objetosEnStorage` en `ayudantes.ts`).

### Publicación

Consulta de solo lectura en la nube, después `db push`, después el push del código.

## Ya hecho: historia de git (#12)

El 2026-11-19, `git filter-repo --replace-text` cambió en los 208 commits:
- Los 5 códigos de reserva por `PRUEBA1` a `PRUEBA5`.
- El mail de un tercero en `lib/nombre.test.ts` por uno de prueba.

Antes del push forzado pasaron 237 pruebas unitarias y 29 e2e. `main` pasó de `281cb1c` a `5fd12bc`. Las ramas remotas viejas no tenían esos commits y no cambiaron.

Lo que queda:
- GitHub puede seguir sirviendo los commits viejos por SHA directo hasta que limpie. El repo es privado y tiene un solo colaborador.
- Vercel conserva los deploys viejos, que solo ve el dueño.
- Hay un respaldo local de la historia vieja en `%USERPROFILE%\talon-respaldos\talon-historia-antes-de-limpiar-2026-11-19.bundle`, que el dueño puede borrar cuando quiera.

## Decisiones tomadas después de la revisión del diseño

Las decidí yo y el dueño puede cambiarlas:
- Los topes bajaron de 50 viajes y 1.000 filas a 20 viajes y 300 filas, y `jsonb` a 4 KB. Con los números anteriores, una cuenta sola podía superar los 500 MB.
- El código vence a los 15 minutos, no a la hora.
- `detectSessionInUrl: false` y el test del link armado a mano.
- El cupo de mails de producción queda fijo en 30 por hora.
- Dar de baja la red local incluye borrar el certificado de Caddy de los iPhones y de la compu.
- El diálogo de sacar a alguien avisa que el link cambia.

## Lo que queda a criterio del builder

- Cómo dar un token nuevo para "Reenviar" (el mismo widget o uno en el paso 2), y el tamaño y tema del widget.
- Nombres de funciones, triggers y migraciones, y el orden de las tareas dentro de cada tanda.
- Los topes exactos de cada columna, siempre que respeten las reglas de arriba.
- Si cada tanda va en una rama o directo en `main` (siempre con los tests en verde y la aprobación del dueño antes del push).
