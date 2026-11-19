# Seguridad, tanda 1 (login y red local): plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** que entrar a Talón pida un captcha de Cloudflare, que el mail traiga solo el código y que el pedido y la validación del código salgan del navegador. Además, bloquear la contraseña puesta antes de confirmar la cuenta, si se reproduce, y dar de baja la red local.

**Architecture:**
- Las dos Server Actions del login (`pedirLink`, `entrarConCodigo`) pasan a ser funciones del cliente que usan `crearClienteNavegador()`.
- El widget de Turnstile queda montado todo el tiempo en el formulario, en modo `interaction-only`, y da un token nuevo para cada pedido.
- Se borran `/auth/confirm` y el link de la plantilla.
- #6 se resuelve, si hace falta, con un trigger en `auth.users`.

**Tech Stack:** Next.js 16.4.6, React 19, @supabase/ssr 0.12.7 + supabase-js 2.119.0, `@marsidev/react-turnstile` 1.6.3, Supabase CLI 3.1.0, Playwright, Vitest, pgTAP.

**Spec:** `docs/superpowers/specs/2026-11-19-seguridad-design.md`, sección "Tanda 1".

## Global Constraints

- Next.js 16: leer la guía que toque en `node_modules/next/dist/docs/` antes de escribir código de Next (AGENTS.md).
- Claves de prueba de Cloudflare, solo para la compu:
  - Site Key `1x00000000000000000000AA`.
  - Secret `1x0000000000000000000000000000000AA`.
  - Token falso que el secreto de prueba acepta: `XXXX.DUMMY.TOKEN.XXXX`.
- La Secret Key real nunca pasa por el repo, el chat, Vercel ni los logs. La pega el dueño en el panel de Supabase.
- `[remotes.produccion.auth.captcha]` lleva `secret = ""`: la CLI no manda un secreto vacío, así que nunca pisa el real.
- Base local con datos reales:
  - Nunca `supabase db reset`.
  - Migraciones con `supabase migration up`.
  - Archivo de migración creado a mano con un timestamp posterior a `20261117130000`.
  - `supabase stop`, nunca con `--no-backup`, y `supabase start` están permitidos entre tareas.
- Nunca `supabase test db` ni `db reset` contra la nube.
  - Comandos a la nube: `export SUPABASE_ACCESS_TOKEN=$(sed -n 's/^SUPABASE_ACCESS_TOKEN=//p' .env.supabase.local)` y verificar con `supabase projects list` (solo "Talón", ref `ieiuzyeeoxczfecekemj`).
  - Nunca imprimir la llave ni ningún secreto.
- e2e:
  - `pnpm dev -H 127.0.0.1 -p 3000` en segundo plano, `pnpm test:e2e --workers=1 …`, y al terminar se detiene solo el PID que escucha en `127.0.0.1:3000`.
  - Nunca matar procesos node en general: hay uno ajeno en `0.0.0.0:3000`.
  - Local corta en 100 mails por hora: reiniciar Supabase antes de una corrida completa.
- Textos (wording honesto):
  - Nada que sugiera que Talón reserva, paga, avisa o importa.
  - Mensajes exactos:
    - "Escribí tu mail."
    - "Esperá un minuto y pedí otro código."
    - "No pudimos mandar el código. Probá de nuevo."
    - "No pudimos comprobar que no seas un robot. Probá de nuevo."
    - "Ese código no es o ya venció."
    - "No pudimos comprobar el código. Probá de nuevo."
- Nunca escribir un código de reserva real en ningún archivo. Los de prueba son `PRUEBA1` a `PRUEBA5`.
- Push a `main` publica. Antes de pushear, todos los tests en verde y la aprobación explícita del dueño.

## Review Focus

1. **El script de Cloudflare no carga:** un bloqueador, un Wi-Fi con portal o señal floja. "Mandame el código" no puede quedar en "Mandando…" para siempre: a los 15 s avisa con el mensaje del robot y deja reintentar. El test va en la Task 1.
2. **Reenviar dos veces seguidas.** El token de Turnstile sirve una sola vez, así que cada reenvío necesita uno nuevo y nunca puede dar el mensaje del robot. El test va en la Task 1.
3. **Sin red a mitad del login.** supabase-js devuelve un error con `status: 0`. Al pedir el código, el mensaje es "No pudimos mandar…". Al validarlo, "No pudimos comprobar el código…", no "ya venció". El test unitario va en la Task 1.
4. **Límite al validar (429).** Dice "Esperá un minuto…", nunca "ya venció" (mejora menor de la revisión). El test unitario va en la Task 1.
5. **Un link armado a mano contra `/auth/v1/verify`, con la cuenta de otra persona,** no puede reemplazar la sesión que ya está abierta. El test va en la Task 2.

---

### Task 1: captcha y login desde el navegador

**Files:**
- Modify: `supabase/config.toml`:
  - Reemplazar el bloque comentado `# [auth.captcha]` (líneas ~220-224).
  - En `[remotes.produccion]` agregar `auth.captcha` y `auth.rate_limit`.
- Modify: `.env.example`, `.gitignore`. También `.env.local`, que está git-ignorado y no se commitea.
- Modify: `package.json` y `pnpm-lock.yaml` (`pnpm add @marsidev/react-turnstile@1.6.3`).
- Create: `lib/login.ts`, `lib/login.test.ts`.
- Create: `app/login/entrar.ts`. Delete: `app/login/acciones.ts`.
- Modify: `app/login/FormularioLogin.tsx`.
- Modify: `e2e/ayudantes.ts` (`entrar()`), `e2e/login.spec.ts`.

**Interfaces:**
- Produces:
  - `mensajeAuth(e: { status?: number; code?: string }, paso: 'pedir' | 'entrar'): string`, en `lib/login.ts`.
  - En `app/login/entrar.ts`, un módulo común sin `'use server'`, que solo importan componentes cliente:
    - `type EstadoPedido = { enviado: boolean; error?: string; email?: string; veces?: number }`
    - `pedirCodigo(prev: EstadoPedido, form: FormData, captchaToken: string | null): Promise<EstadoPedido>`
    - `type EstadoEntrada = { error?: string; destino?: string }`
    - `entrarConCodigo(prev: EstadoEntrada, form: FormData): Promise<EstadoEntrada>`
- Consumes: `crearClienteNavegador()` (`lib/supabase/client.ts`), `destinoSeguro` (`lib/destino`), `nombreDeCuenta` (`lib/nombre`).

- [ ] **Step 1: Prender el captcha local.**
  - En `config.toml`, el bloque comentado pasa a ser:
    ```toml
    [auth.captcha]
    enabled = true
    provider = "turnstile"
    # clave de prueba pública de Cloudflare: siempre pasa. La real se pega en el panel de la nube.
    secret = "1x0000000000000000000000000000000AA"
    ```
  - Al final del bloque de producción:
    ```toml
    [remotes.produccion.auth.captcha]
    enabled = true
    provider = "turnstile"
    secret = "" # vacío: config push no toca la Secret real del panel

    [remotes.produccion.auth.rate_limit]
    email_sent = 30
    ```
  - En `.env.local` y en `.env.example`: `NEXT_PUBLIC_TURNSTILE_SITE_KEY=1x00000000000000000000AA`. En `.env.example`, con un comentario de una línea que diga que en Vercel va la clave real.
  - `.gitignore`: sumar `.env`, `.env.production` y `supabase/.env` (mejora menor).
  - `supabase stop && supabase start`, con la salida a `/dev/null` porque imprime claves.

- [ ] **Step 2: Ver que el login actual falla.**
  - Con el dev server levantado, correr `pnpm test:e2e --workers=1 e2e/login.spec.ts -g "un mail nuevo entra"`.
  - Esperado: FAIL. "Mandame el código" muestra "No pudimos mandar el código…", porque Supabase pide `captcha_token`.

- [ ] **Step 3: Test unitario de `mensajeAuth` en `lib/login.test.ts`.** Casos:
  ```ts
  expect(mensajeAuth({ status: 429, code: 'over_email_send_rate_limit' }, 'pedir')).toBe('Esperá un minuto y pedí otro código.')
  expect(mensajeAuth({ status: 429, code: 'over_request_rate_limit' }, 'entrar')).toBe('Esperá un minuto y pedí otro código.')
  expect(mensajeAuth({ code: 'over_email_send_rate_limit' }, 'pedir')).toBe('Esperá un minuto y pedí otro código.') // sin status
  expect(mensajeAuth({ status: 400, code: 'captcha_failed' }, 'pedir')).toBe('No pudimos comprobar que no seas un robot. Probá de nuevo.')
  expect(mensajeAuth({ status: 0 }, 'pedir')).toBe('No pudimos mandar el código. Probá de nuevo.')
  expect(mensajeAuth({ status: 0 }, 'entrar')).toBe('No pudimos comprobar el código. Probá de nuevo.')
  expect(mensajeAuth({ status: 502 }, 'entrar')).toBe('No pudimos comprobar el código. Probá de nuevo.')
  expect(mensajeAuth({ status: 403, code: 'otp_expired' }, 'entrar')).toBe('Ese código no es o ya venció.')
  ```
  Correr `pnpm test lib/login.test.ts`. Esperado: FAIL, porque el módulo no existe.

- [ ] **Step 4: Implementar `mensajeAuth` en `lib/login.ts`.** El orden de las reglas es este:
  1. 429 o un `code` que contenga `rate_limit`: mensaje de esperar.
  2. Solo en `pedir`: `captcha_failed` da el mensaje del robot, y cualquier otro error, "No pudimos mandar…".
  3. Solo en `entrar`: `status` 0 o mayor o igual a 500 da "No pudimos comprobar…", y cualquier otro error, "Ese código no es o ya venció."

  Correr `pnpm test lib/login.test.ts`. Esperado: PASS.

- [ ] **Step 5: Crear `app/login/entrar.ts`** con el comportamiento de `acciones.ts`, pero desde el navegador.
  - `pedirCodigo`:
    - Recorta el mail. Si queda vacío, devuelve "Escribí tu mail.".
    - Si `captchaToken` es `null`, devuelve `mensajeAuth({ code: 'captcha_failed' }, 'pedir')` sin llamar a Supabase.
    - Llama a `crearClienteNavegador().auth.signInWithOtp({ email, options: { captchaToken } })`, sin `emailRedirectTo`.
    - El cálculo de `mismo` y `veces`, y "si falla un reenvío, el paso 2 queda abierto", se copian tal cual de `acciones.ts:22-27`, con `mensajeAuth(error, 'pedir')`.
  - `entrarConCodigo`:
    - Los mismos pasos que en `acciones.ts:33-40`: el formato de 6 dígitos, `verifyOtp({ email, token: codigo, type: 'email' })` y el destino con `nombreDeCuenta`.
    - El error se arma con `mensajeAuth(error, 'entrar')`.
    - El comentario de "devuelve el destino en vez de redirect()" se conserva.
  - Borrar `app/login/acciones.ts`.

- [ ] **Step 6: Turnstile en `FormularioLogin.tsx`.**
  - `useRef<TurnstileInstance>(null)` y `<Turnstile ref siteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? ''} options={{ appearance: 'interaction-only', language: 'es' }} />` como último hijo de `.pasos`. Va fuera del `<form>` y del paso plegado, para que siga montado al reenviar.
  - `useActionState` recibe una función que:
    1. Obtiene el token con `getResponsePromise(15_000)` y, si eso falla, usa `null`.
    2. Llama a `pedirCodigo(prev, form, token)`.
    3. Hace `reset()` del widget.
    4. Devuelve el resultado.
  - Se va el `<input type="hidden" name="next">`, que ya no se usa al pedir, y el reenvío pasa a `datos({ email })`.
  - `PasoCodigo` usa el `entrarConCodigo` de `./entrar`.
  - Hay que actualizar el comentario del `<form>`: ahora necesita JS por el captcha.

- [ ] **Step 7: `entrar()` en `e2e/ayudantes.ts` usa el código.** Después de `waitFor('Te mandamos un código a')`:
  1. `page.getByLabel('El código que te llega').fill(await codigoDelMail(email))`.
  2. Después siguen igual `waitForURL(/\/nombre\?/)`, el nombre y "Seguí".
  3. Se actualiza el comentario de la función.

- [ ] **Step 8: Tests nuevos en `e2e/login.spec.ts`.**
  - `test('reenviar dos veces seguidas manda códigos nuevos y el último entra')`:
    1. Pedir el código y tomar `c1 = await codigoDelMail(email)`.
    2. "mandalo de nuevo" y tomar `c2 = await codigoDelMail(email, c1)`.
    3. "mandalo de nuevo" otra vez y tomar `c3 = await codigoDelMail(email, c2)`.
    4. `expect(page.getByRole('main').getByRole('alert')).toHaveCount(0)`.
    5. Cargar `c3` y esperar `/nombre?`.
  - `test('si Cloudflare no carga, avisa y deja reintentar')`:
    1. `page.route('https://challenges.cloudflare.com/**', (r) => r.abort())` antes del `goto('/login')`.
    2. Llenar el mail y tocar "Mandame el código".
    3. `expect(page.getByRole('main').getByRole('alert')).toHaveText('No pudimos comprobar que no seas un robot. Probá de nuevo.', { timeout: 25_000 })`.
    4. `expect(page.getByRole('button', { name: 'Mandame el código' })).toBeEnabled()`.

- [ ] **Step 9: Verificar.**
  - `pnpm typecheck` y `pnpm test`: los dos en verde.
  - Con el dev server, `pnpm test:e2e --workers=1 e2e/login.spec.ts e2e/nombre.spec.ts e2e/invitacion.spec.ts`. Esperado: PASS, salvo el test "el link abierto en otro contexto…", que se reemplaza en la Task 2.

- [ ] **Step 10: Commit.**
  ```bash
  git add supabase/config.toml .env.example .gitignore package.json pnpm-lock.yaml lib/login.ts lib/login.test.ts app/login e2e/ayudantes.ts e2e/login.spec.ts
  git commit -m "feat(login): captcha de Cloudflare y el código se pide y se valida desde el navegador"
  ```

### Task 2: el mail trae solo el código

**Files:**
- Modify: `supabase/plantillas/link-magico.html:4`.
- Modify: `supabase/config.toml`:
  - `[auth.email] otp_expiry`, línea ~246.
  - El comentario de la línea ~434.
- Delete: `app/auth/confirm/route.ts`.
- Modify: `lib/nombre.ts:4` (`PUBLICAS`) y `lib/nombre.test.ts:45`.
- Modify: `app/login/page.tsx` y `app/login/FormularioLogin.tsx`: se van `error` y `ERRORES`.
- Modify: `lib/supabase/client.ts`.
- Modify: `e2e/ayudantes.ts`: se borra `linkDelMail` y se suman `htmlDelMail` y `gotrue`.
- Modify: `e2e/login.spec.ts`.
- Modify: `docs/pendientes.md`:
  - Sacar la línea 13 (`/auth/confirm` castea `type`).
  - Sumar el pendiente del dominio propio y el proveedor de mails (texto en el spec, "No objetivos").

**Interfaces:**
- Produces, en `e2e/ayudantes.ts`:
  - `htmlDelMail(email: string): Promise<string>`: el HTML del último mail en Mailpit.
  - `gotrue(ruta: string, cuerpo: unknown): Promise<Response>`: hace `POST` a `${NEXT_PUBLIC_SUPABASE_URL}/auth/v1${ruta}` con el header `apikey`. Lee la URL y la clave de `.env.local` con `fs`, nunca las imprime.
  - `const TOKEN_PRUEBA = 'XXXX.DUMMY.TOKEN.XXXX'`.

- [ ] **Step 1: Reemplazar el test del link.** Se va "el link abierto en otro contexto…" y entra `test('el mail trae el código y ningún link')`:
  1. Pedir el código desde `/login`.
  2. `const html = await htmlDelMail(email)`.
  3. `expect(html).not.toContain('href')`.
  4. `expect(html).toContain('Vale 15 minutos.')`.

  Esperado: FAIL, porque la plantilla todavía tiene el link.

- [ ] **Step 2: Test del link armado a mano.** `test('un link a /auth/v1/verify con otra cuenta no cambia la sesión abierta')`:
  1. `entrar(page, mailB, undefined, 'Beto')`.
  2. En otro contexto, `entrar(otra, mailA, undefined, 'Ana')`, y cerrar ese contexto.
  3. Pedirle a Supabase un código nuevo para A: `gotrue('/otp', { email: mailA, gotrue_meta_security: { captcha_token: TOKEN_PRUEBA } })`.
  4. Leer `codigo = await codigoDelMail(mailA, codigoAnterior)`.
  5. Calcular `hash = createHash('sha224').update(mailA + codigo).digest('hex')` (fórmula de GoTrue: `sha224(email + otp)`).
  6. Con la página de B, `goto(`${URL_SUPABASE}/auth/v1/verify?token=${hash}&type=magiclink&redirect_to=${encodeURIComponent('http://localhost:3000/')}`)`.
  7. `expect(page.url()).toContain('access_token=')`. Esto comprueba que el link era válido: si falla, revisar el `type` o la fórmula antes de seguir, y no dar el test por bueno.
  8. `page.goto('/')`: la barra muestra "Beto" y no "Ana".

  Correr el test. Si ya pasa (supabase-js con PKCE descarta el fragmento implícito), igual se hace el Step 4: es un candado de una línea.

- [ ] **Step 3: Plantilla y vencimiento.**
  - La línea 4 de `link-magico.html` pasa a ser `<p>Vale 15 minutos.</p>`.
  - En `config.toml`: `otp_expiry = 900`, y el comentario `# Link magico con token_hash (sirve abierto desde otro navegador)` pasa a `# El mail trae solo el código (sin link: no hay login por URL)`.
  - `supabase stop && supabase start`, con la salida a `/dev/null`.

- [ ] **Step 4: Sin login por URL.**
  - `createBrowserClient(…, { auth: { detectSessionInUrl: false } })` en `lib/supabase/client.ts`, con un comentario de una línea que diga por qué.
  - Borrar `app/auth/confirm/route.ts`.
  - Sacar `'/auth/'` de `PUBLICAS` y `'/auth/confirm'` de la lista de `lib/nombre.test.ts:45`.
  - Sacar `ERRORES`, el prop `error` de `FormularioLogin` y `error` de los `searchParams` de `app/login/page.tsx`.
  - Borrar `linkDelMail`.

- [ ] **Step 5: Verificar.**
  - `pnpm typecheck` y `pnpm test`: en verde.
  - `pnpm test:e2e --workers=1 e2e/login.spec.ts`: PASS.
  - `git grep -n "auth/confirm\|token_hash\|linkDelMail" -- ':!docs'`: no devuelve nada.

- [ ] **Step 6: Commit.**
  ```bash
  git add supabase/plantillas/link-magico.html supabase/config.toml app lib e2e docs/pendientes.md
  git commit -m "feat(login): el mail trae solo el código, vale 15 minutos, y no hay login por URL"
  ```

### Task 3: una contraseña puesta antes de confirmar no sobrevive (#6)

**Files:**
- Create: `e2e/cuenta-previa.spec.ts`.
- Create, solo si se reproduce:
  - `supabase/migrations/20261119120000_contrasena_al_confirmar.sql`.
  - `supabase/tests/database/130-contrasena-al-confirmar.sql`.
- Modify, solo si no se reproduce: `docs/pendientes.md`.

**Interfaces:** Consumes `gotrue`, `TOKEN_PRUEBA`, `codigoDelMail` y `mailNuevo` de `e2e/ayudantes.ts` (Task 2).

- [ ] **Step 1: El test que reproduce el ataque.** `test('una contraseña puesta antes de que el dueño del mail entre no sirve después')`:
  1. `gotrue('/signup', { email, password: 'clave-del-atacante-123', gotrue_meta_security: { captcha_token: TOKEN_PRUEBA } })`.
  2. `const delAtacante = await codigoDelMail(email)`: es el mail de confirmación que le llega a la víctima.
  3. La víctima entra por la app: va a `/login`, pone el mail y toca "Mandame el código".
  4. Carga `await codigoDelMail(email, delAtacante)`, pone el nombre y espera `/`.
  5. `const r = await gotrue('/token?grant_type=password', { email, password: 'clave-del-atacante-123' })`.
  6. `expect(r.status).toBe(400)`.

- [ ] **Step 2: Correrlo.** `pnpm test:e2e --workers=1 e2e/cuenta-previa.spec.ts`.
  - **Si PASA:** GoTrue ya lo impide. Saltear los Steps 3 a 6, anotar el resultado en `docs/pendientes.md` ("#6 probado el 2026-11-19: GoTrue no conserva la contraseña"), commitear el test y terminar.
  - **Si FALLA** con status 200, el ataque anda: seguir.

- [ ] **Step 3: pgTAP `130-contrasena-al-confirmar.sql`.** Usa el estilo de `120-equipaje.sql` y `tests.crear_usuario`.
  - Un usuario sin confirmar, con `encrypted_password = extensions.crypt('x', extensions.gen_salt('bf'))`, al que se le hace `update auth.users set email_confirmed_at = now()`. Tiene que quedar `encrypted_password = ''`.
  - Un usuario ya confirmado al que se le cambia `encrypted_password`: conserva el valor nuevo.
  - Un `update` a un usuario sin confirmar que no toca `email_confirmed_at`: la contraseña no cambia.

  Correr `supabase test db`. Esperado: FAIL, porque no existe el trigger.

- [ ] **Step 4: La migración.**
  ```sql
  -- #6: una contraseña puesta antes de que el dueño del mail lo confirme no sobrevive a la confirmación.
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
  ```
  - No lleva `security definer`: solo toca `NEW`, y lo dispara `supabase_auth_admin`.
  - Aplicar con `supabase migration up`.

- [ ] **Step 5: Verificar.**
  - `supabase test db`: PASS.
  - `pnpm test:e2e --workers=1 e2e/cuenta-previa.spec.ts e2e/login.spec.ts`: PASS. El login de una cuenta nueva tiene que seguir andando con el trigger puesto.

- [ ] **Step 6: Commit.**
  ```bash
  git add e2e/cuenta-previa.spec.ts supabase/migrations/20261119120000_contrasena_al_confirmar.sql supabase/tests/database/130-contrasena-al-confirmar.sql
  git commit -m "fix(auth): una contraseña puesta antes de confirmar el mail no sobrevive (#6)"
  ```

### Task 4: dar de baja la red local (#11)

**Files:**
- Delete: `docs/red-local.md` y `docs/red-local/Caddyfile`.
- Modify: `supabase/config.toml`:
  - El comentario y `site_url` de las líneas ~160-165.
  - El comentario de `[remotes.produccion]`.
- Modify: `docs/pendientes.md`, líneas ~190 y ~209.

- [ ] **Step 1: El repo.**
  - Borrar los dos archivos de la red local.
  - `site_url = "http://127.0.0.1:3000"`, y el comentario de 5 líneas pasa a una línea: "la app local de los e2e".
  - El comentario de `[remotes.produccion]` dice "esta compu: un mail por segundo para los e2e", sin "la red local".
  - En `docs/pendientes.md`:
    - La línea ~190 se borra.
    - La ~209 apunta a "la prueba manual en el iPhone, en la app publicada".

- [ ] **Step 2: La compu.**
  - `Get-Process caddy -ErrorAction SilentlyContinue`: si corre, se detiene ese PID.
  - `caddy untrust` saca el certificado del almacén de Windows. Si pide administrador, se le da el comando al dueño para que lo corra con `!`.
  - Recién después, borrar `%APPDATA%\Caddy` y `scoop uninstall caddy`.
  - Las reglas de firewall necesitan administrador. Al dueño se le pasa este comando:
    `Get-NetFirewallRule | Where-Object DisplayName -like '*caddy*' | Remove-NetFirewallRule`

- [ ] **Step 3: Verificar.**
  - `git grep -n "red-local\|192.168.0.57" -- ':!docs/superpowers'`: no devuelve nada.
  - `Get-Command caddy` falla.
  - `supabase stop && supabase start` y `pnpm test:e2e --workers=1 e2e/login.spec.ts`: PASS.

- [ ] **Step 4: Commit.**
  ```bash
  git add -A docs/red-local.md docs/red-local supabase/config.toml docs/pendientes.md
  git commit -m "chore: se da de baja la red local (#11)"
  ```

- [ ] **Step 5: Pasos del dueño, para el resumen final.** En cada iPhone, el suyo y el de Chiara: Ajustes → General → VPN y gestión de dispositivos → el perfil de Caddy → Eliminar perfil.

### Task 5: verificación completa y publicación

- [ ] **Step 1: Todo en verde en la compu.**
  1. `supabase stop && supabase start`: resetea el cupo de mails.
  2. `pnpm typecheck`.
  3. `pnpm test`.
  4. `supabase test db`.
  5. Con el dev server levantado, `pnpm test:e2e --workers=1`. Corre los tres proyectos y tienen que pasar todos.

- [ ] **Step 2: La migración a la nube, solo si la Task 3 la creó.**
  1. `supabase db push --remote --dry-run`: muestra solo `20261119120000_contrasena_al_confirmar`.
  2. `supabase db push --remote --yes`.

- [ ] **Step 3: Pedir aprobación al dueño, pushear y comprobar el deploy.** Con la aprobación, `git push origin main`. Esperar `gh api repos/martingiando/talon/commits/<sha>/status` = success.

- [ ] **Step 4: El dueño entra desde el celu.** El captcha de la nube todavía está apagado: Supabase ignora el token y el login tiene que andar.

- [ ] **Step 5: El dueño prende el captcha.** Supabase → Authentication → Attack Protection:
  - Enable Captcha protection.
  - Turnstile.
  - Pega la Secret.
  - Save changes.

- [ ] **Step 6: Subir la configuración.**
  1. Revisar con `supabase config --help` cómo se previsualiza (`config diff` o `config push` sin `--yes`).
  2. La vista previa tiene que mostrar solo:
     - La plantilla de `magic_link` y la de `confirmation`.
     - `otp_expiry` de 3600 a 900.
     - El captcha `enabled`/`provider`, si difiere.
  3. No puede tocar el SMTP, ni `security_captcha_secret`, ni los `rate_limit`. Si aparece cualquier otra cosa, frenar y fijar ese valor en `[remotes.produccion]`.
  4. Recién después, `config push --yes`.

- [ ] **Step 7: El dueño vuelve a entrar desde el celu.**
  - El mail dice "Vale 15 minutos." y no tiene link.
  - Si algo falla, apagar el captcha en el panel deja el login andando.

- [ ] **Step 8: Memoria.** En `deploy.md` y `seguridad.md`: tanda 1 publicada (sha), captcha prendido en la nube, y si #6 se reprodujo o no.
