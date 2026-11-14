# Hoy y sin conexión (Plan 3): plan de implementación

> **Para agentes:** SUB-SKILL OBLIGATORIA: usá superpowers:subagent-driven-development (recomendada) o superpowers:executing-plans para ejecutar este plan tarea por tarea. Los pasos usan casillas (`- [ ]`).

**Objetivo:** la pestaña Hoy (solo lo de hoy, con lo que hay que tener a mano) y el modo sin conexión de solo lectura para Hoy, Días, el detalle de las reservas y sus adjuntos, probado en el iPhone por HTTPS en la red local.

**Arquitectura:**
- **Hoy:** es una página de servidor que arma todos los días del viaje con `armarHoy`, que reutiliza `armarDias`. El cliente elige el día según el reloj del dispositivo.
- **Sin conexión:** un service worker de Serwist contesta las navegaciones con la red primero (4 s) y, si no, con la copia de la caché `talon-viaje`. Esa caché la llena el cliente con el Cache API a partir de la lista que da `/api/guardar`.
- **Aviso de copia:** la página se da cuenta de que es una copia comparando cuándo se armó (`armadoEn`) con el inicio de la navegación (`performance.timeOrigin`).
- **iPhone:** Caddy pone HTTPS adelante del server de la red local y de Supabase.

**Tecnología:** Next 16.4.6 (App Router, Turbopack), React 19, Supabase local, Serwist 9.5.13 (`@serwist/turbopack`), Caddy, Vitest y Playwright.

**Spec:** `docs/superpowers/specs/2026-11-14-hoy-sin-conexion-design.md`. Quien ejecuta lee el spec y este plan.

## Restricciones globales

- **Antes de escribir código**, leer `node_modules/next/dist/docs/01-app/02-guides/progressive-web-apps.md`, `offline-support.md` y `preventing-flash-before-hydration.md` (AGENTS.md).
- **No activar `experimental.useOffline`.** Una navegación que falla por red tiene que caer a la navegación común del navegador.
- **Direcciones de la red local:**
  - App: `https://192.168.0.57:3443` → `192.168.0.57:3000`.
  - Supabase: `https://192.168.0.57:55443` → `127.0.0.1:55321`.
  - Certificado para el celu: `http://192.168.0.57:3480/root.crt`.
- **Base de datos:**
  - Sin cambios de esquema.
  - Nunca `supabase db reset`.
  - Para reiniciar, `supabase stop` (sin `--no-backup`) y `supabase start`, siempre con un dump hecho antes.
- **Procesos y contenedores:**
  - No tocar el proceso que escucha en `0.0.0.0:3000` ni los contenedores 543xx (SmartWine).
  - Nunca matar procesos node en general: solo un PID propio y puntual.
- **Build:**
  - `pnpm build` sin `TALON_DIST` pisa `.next`, que es lo que sirve el server de la red local. Se corre solo con permiso del usuario.
  - El build de los e2e va con `TALON_DIST=.next-e2e`.
- **Permisos:** reiniciar Supabase y reconstruir el server de la red local (Chiara puede estar usándolo) se hace solo con permiso del usuario, pedido en el momento.
- **Librerías:**
  - `@serwist/turbopack@9.5.13`, `serwist@9.5.13` y `esbuild` (dev).
  - Caddy con `scoop install caddy`.
  - No sumar ninguna otra dependencia.
- **Estilos:** CSS plano en `app/talon.css`, con los tokens que ya existen. Acciones en voseo e imperativo.
- **Diseño:** antes de tocar UI, correr el script `context` de la skill impeccable con `--target <archivo>` y leer `reference/craft-floor.md`. Es un pedido del usuario: "recuerda usar las skills".
- **"Hoy":** es la fecha del reloj del dispositivo (`hoyDispositivo()`), nunca `hoyISO()` de Buenos Aires. La única excepción es lo que arma el servidor como valor inicial.
- **Datos de prueba:** salen del viaje real ("Orlando + Miami 27’", id `0a4bcd7e-6f0f-4a05-a567-55fe1ddcdc83`) o del Excel. No se inventan. Los e2e usan los valores reales:
  - Riu Miami Beach: `PRUEBA5`, `3101 Collins Ave`, del 14/9 a las 14:00 al 18/9 a las 10:00.
  - Vuelos: `PRUEBA1`.
  - Universal Endless Summer: `PRUEBA4`.
  - Universal Endless Summer Resort - Surfside Inn and Suites: del 10/9 a las 15:00 al 14/9 a las 11:00.
  - "Caro y Dani" son los nombres de prueba para titulares.
- **Secretos:** nunca imprimir `CRON_SECRET` ni la service role key.
- **Commits:** terminan con:
  ```
  Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
  Claude-Session: https://claude.ai/code/session_01UEXEjJcG9X69MfsF8oEiAw
  ```
- **e2e de siempre:**
  1. Levantar `pnpm dev -H 127.0.0.1 -p 3000`.
  2. Correr `pnpm test:e2e --workers=1`.
  3. Apagar ese PID al terminar, y también su proceso hijo `next` si sigue escuchando.

  No mandar la salida a `| tail` en una tarea de fondo. El proyecto `sin-conexion` levanta solo su server de producción en el puerto 3100.

### Textos exactos

| Dónde | Texto |
| --- | --- |
| Pestaña durante el viaje | `Hoy` |
| Hoy, antes del viaje | `El viaje empieza el {diaCorto(inicio)}` ("sáb 4 de sep") |
| Hoy, después del viaje | `El viaje terminó el {diaCorto(fin)}` |
| Link al Resumen | `Ver el resumen del viaje` |
| Pase del día | `{diaLargo(fecha)}` ("Domingo 12 de septiembre"), y debajo `{ciudad ?? 'Sin alojamiento'} · día {n} de {total}` |
| Día sin ítems | `Día libre` |
| A mano | rótulo `Confirmación`; `A nombre de {titulares}`; PDF: `Abrí {nombre}` |
| Estado del adjunto | `Guardado en el teléfono: se abre sin conexión` / `Este archivo necesita conexión` |
| Esta noche | título `Esta noche`; hueco `Sin alojamiento para esta noche` |
| Maps sin conexión | `El mapa necesita conexión` |
| Pie de Hoy | `Guardado en este teléfono: {cuando}`; sin registro: `Todavía no se guardó en este teléfono.` |
| Aviso de copia | **`Sin conexión.`** `Ves lo que se guardó {cuando}. Para cargar o cambiar algo, necesitás conexión.` |
| `{cuando}` | `hoy a las 08:12` / `el lun 6 a las 21:40` |
| Página sin copia | título `Esto necesita conexión`; `Esta página no está guardada en el teléfono.`; links `Hoy`, `Días`, `Mis viajes` |
| Login | etiqueta `Código del mail`; botón `Entrá con el código`; ayuda `¿Estás en la app instalada? Escribí el código que viene en el mail.`; error `Ese código no anda. Pedí otro link.` |
| Mail | `¿Estás en la app instalada? Escribí este código: <b>{{ .Token }}</b>` |

### Decisiones de este plan (rulings)

1. **"Prueba Hoy" es un script de Node, no SQL.** `adjuntos.ruta` es única y tiene que empezar con `{viaje_id}/{reserva_id}/` (`20261113211255_archivos.sql`). Por eso el archivo se copia en Storage con `storage.copy`, y eso SQL no lo puede hacer.
2. **Hoy elige el día en el cliente.** Durante la hidratación no muestra ningún día (el valor del servidor es `null`), y nunca muestra un día equivocado.
3. **Una página sabe que es una copia** si `armadoEn < performance.timeOrigin - 30_000` (`esCopia`). Con eso alcanza para la navegación suave y para volver atrás, que no cambian `timeOrigin`.
4. **El guardado lo hace la ventana con el Cache API**, sin mensajes al service worker. El service worker solo lee esa caché y actualiza lo que ya está ahí.
5. **Adjunto:**
   - Tiene una página `/viajes/[id]/adjuntos/[adjuntoId]` con `Volver` al detalle de su reserva (la convención de `Volver`).
   - Una imagen se ve con `<img>` y un PDF con `<iframe>`.
   - El archivo se entrega en `…/archivo`.
6. **Se borra todo lo guardado** al cerrar sesión, al abrir `/login` (a esa página solo se llega sin sesión) y cuando el `usuarioId` de la lista no coincide con el del registro.
7. **Las capturas de Hoy** se hacen con los datos de los e2e. Las del viaje "Prueba Hoy" solo si el usuario deja entrar a su cuenta local por Mailpit.
8. **Se trabaja en la rama `hoy-sin-conexion` en esta misma carpeta, sin worktree.** Caddy, Supabase y el server de la red local corren desde acá.

## Review Focus

1. **Sesión vencida en la app instalada:** el guardado no puede reemplazar las copias buenas con la página de `/login`. Se cubre con el test de `guardable` (Task 7).
2. **La app vuelve del fondo al día siguiente sin recargar:** Hoy tiene que mostrar el día nuevo. Se cubre con el e2e de `visibilitychange` (Task 6).
3. **Se toca una pestaña sin conexión:** es una navegación suave, el pedido RSC falla y tiene que abrir la copia, no un error. Se cubre con un e2e (Task 8).
4. **Un adjunto no se pudo bajar:** los demás quedan guardados y ese dice "Este archivo necesita conexión". Se cubre con un e2e con `route.abort` (Task 8).
5. **Señal débil:** la copia que sirve el service worker por el tope de 4 s se reconoce como copia y lleva el aviso. Se cubre con el test de `esCopia` (Task 7) y el aviso (Task 9).

---

### Task 1: HTTPS en la red local y reinicio de Supabase

La hace el controlador: tiene pasos que necesitan permiso del usuario.

**Archivos:**
- Crear: `docs/red-local/Caddyfile`, `docs/red-local.md`
- Modificar: `supabase/config.toml` (`[auth]`), `supabase/plantillas/link-magico.html`
- Fuera del repo: la memoria `entorno-local.md`

**Interfaces:**
- Produce las direcciones de las Restricciones globales.
- Produce el certificado raíz en `%APPDATA%\Caddy\pki\authorities\local\root.crt`.
- Produce `http://localhost:3100/**` en `additional_redirect_urls`, para los e2e de `sin-conexion`.

- [ ] **Paso 1: instalar Caddy.** `scoop install caddy`. Para verificar, correr `caddy version`.
- [ ] **Paso 2: escribir `docs/red-local/Caddyfile`:**

```
{
	# el iPhone no manda SNI cuando se entra por IP
	default_sni 192.168.0.57
	auto_https disable_redirects
	skip_install_trust
}

https://192.168.0.57:3443 {
	tls internal
	reverse_proxy 192.168.0.57:3000
}

https://192.168.0.57:55443 {
	tls internal
	reverse_proxy 127.0.0.1:55321
}

# solo el certificado raíz (público), para instalarlo en el celu
http://192.168.0.57:3480 {
	root * {$APPDATA}/Caddy/pki/authorities/local
	rewrite * /root.crt
	header Content-Type application/x-x509-ca-cert
	file_server
}
```

- [ ] **Paso 3: levantar Caddy** como tarea en segundo plano: `caddy run --config docs/red-local/Caddyfile --adapter caddyfile`. Después, verificar que exista `$env:APPDATA\Caddy\pki\authorities\local\root.crt`. Si está en otro lado, corregir la ruta en el Caddyfile y en los pasos que siguen.
- [ ] **Paso 4: verificar con el certificado** (el server de la red local tiene que estar arriba):
  - `curl.exe --cacert "$env:APPDATA\Caddy\pki\authorities\local\root.crt" -s -o NUL -w "%{http_code}" https://192.168.0.57:55443/auth/v1/health` da `200`.
  - Lo mismo con `https://192.168.0.57:3443/login` da `200`.
  - `curl.exe -sI http://192.168.0.57:3480/` muestra `Content-Type: application/x-x509-ca-cert`.
- [ ] **Paso 5: editar la configuración de Supabase.**
  - En `supabase/config.toml`: `site_url = "https://192.168.0.57:3443"`, y sumar `"http://localhost:3100/**"` a `additional_redirect_urls`. Actualizar el comentario `shortcut:` de arriba: ahora la dirección para el celu es la de Caddy.
  - En `supabase/plantillas/link-magico.html`, agregar después del link: `<p>¿Estás en la app instalada? Escribí este código: <b>{{ .Token }}</b></p>`.
- [ ] **Paso 6 (pedir permiso): reiniciar Supabase.**
  1. Avisarle al usuario que se reinicia Supabase y se cae el server de la red local un momento.
  2. Con el sí, hacer el dump: `docker exec supabase_db_TravelApp pg_dump -U postgres -d postgres --data-only --schema=public --schema=auth --schema=storage > "$HOME\talon-respaldos\2026-11-14-antes-de-https.sql"`. Crear la carpeta antes si no existe.
  3. Correr `supabase stop` y después `supabase start`, desde la carpeta del repo.
  4. Verificar que el viaje real siga entero: `docker exec supabase_db_TravelApp psql -U postgres -d postgres -Atc "select (select count(*) from reservas where viaje_id='0a4bcd7e-6f0f-4a05-a567-55fe1ddcdc83'), (select count(*) from planes where viaje_id='0a4bcd7e-6f0f-4a05-a567-55fe1ddcdc83'), (select count(*) from adjuntos where viaje_id='0a4bcd7e-6f0f-4a05-a567-55fe1ddcdc83')"` tiene que dar `10|9|1`.
- [ ] **Paso 7 (con el mismo permiso): reconstruir el server de la red local** para que use Supabase por HTTPS.
  1. Parar solo el PID que escucha en `192.168.0.57:3000` (`Get-NetTCPConnection -LocalAddress 192.168.0.57 -LocalPort 3000`).
  2. Hacer el build: `$env:NEXT_PUBLIC_SUPABASE_URL='https://192.168.0.57:55443'; pnpm build`.
  3. Arrancarlo en segundo plano: `$env:NEXT_PUBLIC_SUPABASE_URL='https://192.168.0.57:55443'; $env:NODE_EXTRA_CA_CERTS="$env:APPDATA\Caddy\pki\authorities\local\root.crt"; pnpm start -H 192.168.0.57 -p 3000`.
  4. Verificar: `https://192.168.0.57:3443/login` da 200, y `Select-String -Path .next\static\chunks\*.js -Pattern '192.168.0.57:55443' -List` encuentra al menos un archivo.
- [ ] **Paso 8: escribir `docs/red-local.md`** con tres secciones:
  - **"Levantar todo":** Caddy (el comando del paso 3) y el server (el paso 7, con las dos variables).
  - **"El certificado en el iPhone":** en Safari, abrir `http://192.168.0.57:3480`, permitir la descarga del perfil. Después, Ajustes → General → VPN y gestión de dispositivos → instalar. Y Ajustes → General → Información → Ajustes de confianza de certificados → activar la autoridad de Caddy. Se hace una vez por iPhone: el del usuario y el de Chiara.
  - **"Direcciones":** las tres de las Restricciones globales.
- [ ] **Paso 9: actualizar la memoria `entorno-local.md`:**
  - El comando nuevo del server de la red local.
  - Caddy: cómo levantarlo y que se cae con la sesión, igual que el server.
  - La ruta del `root.crt`.
  - Que `site_url` ahora es la de Caddy.
- [ ] **Paso 10: commit.**

```bash
git add docs/red-local/Caddyfile docs/red-local.md supabase/config.toml supabase/plantillas/link-magico.html
git commit -m "chore(red-local): HTTPS con Caddy para probar en el iPhone"
```

### Task 2: Entrar con código

**Archivos:**
- Modificar: `app/login/acciones.ts`, `app/login/FormularioLogin.tsx`, `e2e/ayudantes.ts`
- Test: `e2e/login.spec.ts`

**Interfaces:**
- Consume la plantilla con `{{ .Token }}` (Task 1, ya activa después del reinicio).
- Produce `codigoDelMail(email: string): Promise<string>` en `e2e/ayudantes.ts`. Busca igual que `linkDelMail` y saca los 6 dígitos de "Escribí este código:".
- Produce `entrarConCodigo(prev: { error?: string }, form: FormData): Promise<{ error?: string }>` en `app/login/acciones.ts`.

- [ ] **Paso 1: escribir los e2e que fallan**, en `e2e/login.spec.ts`:

```ts
test('con el código del mail entra y va al next', async ({ page }) => {
  const email = mailNuevo()
  await page.goto('/login?next=%2Fviajes%2Fnuevo')
  await page.getByLabel('Tu mail').fill(email)
  await page.getByRole('button', { name: 'Mandame el link' }).click()
  await page.getByLabel('Código del mail').fill(await codigoDelMail(email))
  await page.getByRole('button', { name: 'Entrá con el código' }).click()
  await expect(page).toHaveURL(/\/viajes\/nuevo$/)
})

test('un código equivocado dice que no anda', async ({ page }) => {
  const email = mailNuevo()
  await page.goto('/login')
  await page.getByLabel('Tu mail').fill(email)
  await page.getByRole('button', { name: 'Mandame el link' }).click()
  const c = await codigoDelMail(email)
  await page.getByLabel('Código del mail').fill(c.slice(0, 5) + ((Number(c[5]) + 1) % 10))
  await page.getByRole('button', { name: 'Entrá con el código' }).click()
  await expect(page.getByRole('alert')).toHaveText('Ese código no anda. Pedí otro link.')
})
```

- [ ] **Paso 2: correrlos y ver que fallan.** Comando: `pnpm test:e2e --workers=1 e2e/login.spec.ts`. Esperado: FAIL, porque no hay campo "Código del mail".
- [ ] **Paso 3: implementar.**
  - **`pedirLink`** devuelve también `email` en el estado.
  - **`entrarConCodigo`** lee `email`, `codigo` y `next`. Si el código no cumple `^\d{6}$`, o si `verifyOtp({ email, token: codigo, type: 'email' })` da error, devuelve `{ error: 'Ese código no anda. Pedí otro link.' }`. Si sale bien, hace `redirect(destinoSeguro(next))`.
  - **`FormularioLogin`:** cuando `estado.enviado`, debajo de "Listo. Revisá tu mail…" muestra la ayuda y un segundo `form` con:
    - `email` y `next` ocultos;
    - un `Campo` "Código del mail" con `name="codigo" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required`;
    - el botón "Entrá con el código";
    - el error con `className="err" role="alert"`.
- [ ] **Paso 4: correr `e2e/login.spec.ts` entero.** Esperado: PASS, incluidos los tests del link.
- [ ] **Paso 5: commit.** `feat(login): entrar con el código del mail`

### Task 3: La app se instala

**Archivos:**
- Crear: `app/manifest.ts`, `public/icon-192.png`, `public/icon-512.png`, `app/apple-icon.png` (180×180)
- Modificar: `app/layout.tsx` (metadata), `proxy.ts` (`PUBLICAS`)
- Test: `e2e/app.spec.ts`

**Interfaces:**
- Produce `/manifest.webmanifest`, accesible sin sesión.

- [ ] **Paso 1: escribir el test que falla**, en `e2e/app.spec.ts`:

```ts
test('el manifest y los íconos se ven sin sesión', async ({ request, page }) => {
  const m = await (await request.get('/manifest.webmanifest')).json()
  expect(m).toMatchObject({ name: 'Talón', short_name: 'Talón', start_url: '/', display: 'standalone', background_color: '#E3E6E4', theme_color: '#161616' })
  expect(m.icons.map((i: { sizes: string }) => i.sizes)).toEqual(['192x192', '512x512'])
  for (const i of m.icons) expect((await request.get(i.src)).status()).toBe(200)
  await page.goto('/login')
  await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveCount(1)
  await expect(page.locator('meta[name="apple-mobile-web-app-title"]')).toHaveAttribute('content', 'Talón')
})
```

- [ ] **Paso 2: correrlo.** Esperado: FAIL. Sin sesión, `/manifest.webmanifest` redirige a `/login`.
- [ ] **Paso 3: generar los íconos** con un script de Playwright descartable, en el scratchpad y sin commitear.
  - Renderiza `brand/talon-icon.svg` con `rx="112"` cambiado a `rx="0"`: el iPhone recorta las esquinas solo, y una esquina transparente sale negra.
  - Saca capturas de 512, 192 y 180 px.
- [ ] **Paso 4: implementar.**
  - **`app/manifest.ts`:** `name` y `short_name` "Talón", `start_url: '/'`, `display: 'standalone'`, `background_color: '#E3E6E4'` (hall), `theme_color: '#161616'` (tinta) y los dos íconos PNG.
  - **`metadata` del layout raíz:** sumar `appleWebApp: { capable: true, title: 'Talón', statusBarStyle: 'default' }`.
  - **`proxy.ts`:** sumar `'/manifest.webmanifest'` a `PUBLICAS`.
- [ ] **Paso 5: correr `e2e/app.spec.ts`.** Esperado: PASS.
- [ ] **Paso 6: commit.** `feat(app): manifest e íconos para instalarla en el iPhone`

### Task 4: Los adjuntos con dirección propia

**Archivos:**
- Crear: `app/viajes/[viajeId]/adjuntos/[adjuntoId]/page.tsx`, `app/viajes/[viajeId]/adjuntos/[adjuntoId]/archivo/route.ts`
- Modificar: `lib/archivos.ts`, `app/viajes/[viajeId]/reservas/[reservaId]/page.tsx`, `app/talon.css`, `e2e/ayudantes.ts`
- Test: `e2e/adjuntos.spec.ts`

**Interfaces:**
- Produce, en `lib/archivos.ts`:
  - `paginaAdjunto(viajeId: string, adjuntoId: string): string`, que da `/viajes/${viajeId}/adjuntos/${adjuntoId}`.
  - `archivoDe(viajeId: string, adjuntoId: string): string`, que da `${paginaAdjunto(…)}/archivo`.
- Produce `objetosEnStorage(prefijo: string): number` en `e2e/ayudantes.ts`:
  - Corre `docker exec supabase_db_TravelApp psql -U postgres -d postgres -Atc "select count(*) from storage.objects where bucket_id='adjuntos' and name like '<prefijo>%'"` con `execFileSync`.
  - Antes de armar el SQL, valida el prefijo con `/^[0-9a-f-]+\/$/`.

- [ ] **Paso 1: cambiar `e2e/adjuntos.spec.ts` para que falle.**
  - **Storage:** los `request.get(href)` del adjunto pasan a `objetosEnStorage(`${viajeId}/`)`: 1 después de subir, 0 después de "Borrá", 0 después de borrar la reserva y después de borrar el viaje. Lo de la portada no cambia (sigue con URL firmada).
  - **El link:** después de `subir`, el href coincide con `/\/viajes\/[0-9a-f-]{36}\/adjuntos\/[0-9a-f-]{36}$/`. Al tocarlo, se abre en la misma pestaña, muestra el link "Hotel RIU" (el Volver) y un `iframe` con `title` "voucher.pdf".
  - **La sesión:** `page.request.get(href + '/archivo')` da 200 con `content-type` `application/pdf`. Con el fixture `request`, que no tiene sesión, el `content-type` no contiene `application/pdf`.
  - **Imágenes:** subir `e2e/fixtures/portada.png` como adjunto. Su página muestra `getByRole('img', { name: 'portada.png' })`.
- [ ] **Paso 2: correrlo.** Esperado: FAIL, porque el href es la URL firmada de Supabase.
- [ ] **Paso 3: implementar.**
  - **`archivo/route.ts` (`GET`):**
    - Si `adjuntoId` no cumple `UUID` (`lib/dias/leer.ts`), da 404.
    - Busca `ruta, nombre, tipo_mime` con `.eq('id').eq('viaje_id')`. RLS se encarga de que sea de un integrante. Si no está, da 404.
    - Hace `storage.from('adjuntos').download(ruta)`. Si falla, da 404.
    - Responde los bytes con `Content-Type: tipo_mime`, `Content-Disposition: inline; filename*=UTF-8''{encodeURIComponent(nombre)}` y `Cache-Control: private, no-cache`.
  - **`page.tsx`:**
    - Busca el adjunto y el título de su reserva. Si no está, `notFound()`.
    - Arriba va `Volver` a `/viajes/[id]/reservas/[reserva_id]` con el título de la reserva, y un `h1` con el nombre.
    - Si `tipo_mime` empieza con `image/`, muestra `<img alt={nombre} src={archivoDe(…)}>`. Si no, `<iframe title={nombre} src={archivoDe(…)}>` a lo alto de la pantalla, con un comentario `shortcut:`: iOS puede mostrar solo la primera página de un PDF en un iframe; si pasa, hay que cambiar a pdf.js.
    - CSS en `talon.css`. El detalle visual se define con impeccable.
  - **El detalle de la reserva:**
    - El link del voucher pasa a `<Link href={paginaAdjunto(viajeId, a.id)}>`, sin `target="_blank"`.
    - Se borra el `createSignedUrls` de los adjuntos y su mapa `urls`.
- [ ] **Paso 4: correr `e2e/adjuntos.spec.ts` y `e2e/reservas.spec.ts`.** Esperado: PASS.
- [ ] **Paso 5: commit.** `feat(adjuntos): se abren en la app, con su propia dirección`

### Task 5: Armar Hoy

**Archivos:**
- Crear: `lib/hoy.ts`, `lib/hoy.test.ts`
- Modificar: `lib/ciudades.ts`, `lib/ciudades.test.ts`, `lib/fechas.ts`, `lib/fechas.test.ts`

**Interfaces:**
- Consume `armarDias`, `Item` y `Evento` de `lib/dias/armar.ts`, `armarPagos` y `cubierta` de `lib/pagos/armar.ts`, y `nochesDelViaje` y `ciudadDelDia`.
- Produce, en `lib/fechas.ts`:
  - `diaLargo(iso: string): string`, que da "Martes 7 de septiembre", sin el año.
  - `hoyDispositivo(ahora = new Date()): string`, que da `YYYY-MM-DD` con la fecha local del dispositivo.
- Produce, en `lib/ciudades.ts`: `Noche` pasa a ser `{ n: string; ciudad: string | null; reservaId: string | null }`.
- Produce, en `lib/hoy.ts`:

```ts
export type AdjuntoHoy = { id: string; nombre: string; imagen: boolean }
export type AMano = { codigo: string | null; titulares: string | null; adjuntos: AdjuntoHoy[] }
export type ItemHoy = {
  clave: string; hora: string | null; titulo: string; detalle: string | null; vinculo: string | null
  notas: string | null; donde: string | null
  href: string // relativo al viaje: '/reservas/<id>' o '/dias#d-<fecha>'
  aMano: AMano | null
}
export type EstaNoche = { reservaId: string; titulo: string; codigo: string | null; direccion: string | null }
export type VenceHoy = { id: string; concepto: string; faltaCents: number; moneda: string }
export type DiaHoy = {
  fecha: string; numero: number; ciudad: string | null; items: ItemHoy[]; vence: VenceHoy[]
  noche: EstaNoche | null // null: esa noche no tiene alojamiento
  ultimo: boolean // el último día no tiene noche: sin sección "Esta noche"
}
export function armarHoy(x: {
  viaje: { inicio: string; fin: string }; reservas: ReservaRow[]; planes: PlanRow[]
  adjuntos: { id: string; reserva_id: string; nombre: string; tipo_mime: string }[]
  gastos: (GastoRow & { pagos: PagoRow[] })[]
}): DiaHoy[] // un DiaHoy por día del viaje; los de afuera de las fechas no van
export function dondeDe(item: Item, reservas: Map<string, ReservaRow>, ciudad: string | null): string | null
export const linkMaps = (texto: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(texto)}`
```

Reglas que el spec fija y los tests no dejan adivinar:

- **El bloque "a mano"** va en el primer ítem del día cuya reserva (la del evento, o la del plan si esa reserva está `reservada`) todavía no tuvo bloque ese día.
  - Se arma con el `codigo`, el `detalles.titulares` y los adjuntos de esa reserva sola: nunca los del paquete.
  - Si no hay nada de eso, es `null`.
- **`dondeDe`:**
  - **Evento:** en un alojamiento, `detalles.direccion`. En una excursión, `detalles.punto_encuentro`. En un auto, `retiro_lugar` si `momento === 'retiro'` y `devolucion_lugar` si es la devolución. En un transporte, `null`.
  - **Plan:**
    1. Si tiene `lugar`, ese.
    2. Si no, y está vinculado a un parque o a un paquete reservado, `[plan.titulo, ciudad].filter(Boolean).join(', ')`.
    3. Si está vinculado a otro tipo, el lugar de esa reserva: la dirección del alojamiento, el punto de encuentro de la excursión o el `retiro_lugar` del auto.
    4. Si no, `null`.
- **`vence`:** para cada `fecha`, sale de `armarPagos({ …, yo: '', hoy: fecha, monedaViaje: '' }).vencen.filter((c) => c.fechaLimite === fecha)`.

- [ ] **Paso 1: escribir los tests que fallan.**

  Fixtures en `lib/hoy.test.ts`: los helpers `res`/`plan` de `lib/dias/armar.test.ts` (copiarlos) y un `gasto` con los campos de `GastoRow`. Viaje del 2027-09-04 al 2027-09-18. Reservas `reservada`, con los datos del viaje real:
  - **`vuelos`:** transporte, `codigo: 'PRUEBA1'`, `ida_y_vuelta: true`. Tramos: Buenos Aires→Miami, 2027-09-04T08:00 a 2027-09-04T16:15; Miami→Buenos Aires, 2027-09-18T18:25 a 2027-09-19T04:30.
  - **`auto`:** alquiler_auto, `codigo: 'PRUEBA2'`, del 2027-09-04T00:00:00 al 2027-09-18T00:00:00. `retiro_lugar` y `devolucion_lugar`: 'Aeropuerto Internacional de Miami'.
  - **`disney`:** paquete, `codigo: 'PRUEBA3'`, Orlando, del 06 al 10. Tiene un adjunto `{ id: 'a-disney', reserva_id: 'disney', nombre: 'disney.pdf', tipo_mime: 'application/pdf' }`.
  - **`aoa`:** alojamiento incluido en `disney`, Orlando, del 2027-09-06T15:00:00 al 2027-09-10T11:00:00.
  - **`entrada`:** parque incluido en `disney`, titulado 'Disneyworld', sin código.
  - **`universal`:** paquete, `codigo: 'PRUEBA4'`.
  - **`entradaU`:** parque incluido en `universal`, titulado 'Universal Studios + Island of Adventure', con `codigo: 'PRUEBA4'` y `detalles: { titulares: 'Caro y Dani' }`.
  - **`riu`:** alojamiento, Miami, del 2027-09-14T14:00:00 al 2027-09-18T10:00:00, `codigo: 'PRUEBA5'`, `detalles: { direccion: '3101 Collins Ave' }`.

  Planes:
  - `mk`: 'Magic Kingdom', el 07, vinculado a `entrada`.
  - `us`: 'Universal Studios', el 12, vinculado a `entradaU`.
  - `mall`: 'Aventura Mall', el 05, con `lugar: 'Aventura Mall'`.

  Gasto: `riu`, USD 92023, `fecha_limite: '2027-09-07'`, sin pagos.

  Assertions:

```ts
const hoy = armarHoy({ viaje, reservas, planes, adjuntos, gastos })
const d = (f: string) => hoy.find((x) => x.fecha === f)!
expect(hoy.map((x) => x.numero)).toEqual(Array.from({ length: 15 }, (_, i) => i + 1))
// mismo orden que Días; el bloque a mano va una vez por reserva
expect(d('2027-09-04').items.map((i) => [i.titulo, i.aMano?.codigo ?? null])).toEqual([
  ['Salida a Miami', 'PRUEBA1'], ['Llegada a Miami', null], ['Retiro del auto', 'PRUEBA2']])
expect(d('2027-09-04').items.map((i) => i.clave)).toEqual(armarDias({ viaje, reservas, planes }).dias[0].items.map((i) => (i.tipo === 'evento' ? i.evento.clave : i.plan.id)))
// Disney: la entrada incluida no muestra nada del paquete
const mk = d('2027-09-07').items.find((i) => i.titulo === 'Magic Kingdom')!
expect([mk.aMano, mk.vinculo, mk.donde, mk.href]).toEqual([null, 'entrada Disneyworld', 'Magic Kingdom, Orlando', '/dias#d-2027-09-07'])
// Universal: su propio código y titulares
expect(d('2027-09-12').items[0].aMano).toEqual({ codigo: 'PRUEBA4', titulares: 'Caro y Dani', adjuntos: [] })
// Esta noche, sin alojamiento, último día y día libre
expect(d('2027-09-14').noche).toEqual({ reservaId: 'riu', titulo: 'Riu Miami Beach', codigo: 'PRUEBA5', direccion: '3101 Collins Ave' })
expect([d('2027-09-05').noche, d('2027-09-05').ultimo]).toEqual([null, false])
expect(d('2027-09-18').ultimo).toBe(true)
expect(d('2027-09-15').items).toEqual([])
// vence hoy: solo ese día
expect(d('2027-09-07').vence).toEqual([{ id: expect.any(String), concepto: 'Riu Miami Beach', faltaCents: 92023, moneda: 'USD' }])
expect(d('2027-09-06').vence).toEqual([])
// dónde por tipo
const checkin = d('2027-09-14').items.find((i) => i.titulo === 'Check-in Riu Miami Beach')!
expect([checkin.donde, checkin.href]).toEqual(['3101 Collins Ave', '/reservas/riu'])
expect(d('2027-09-04').items.map((i) => i.donde)).toEqual([null, null, 'Aeropuerto Internacional de Miami'])
expect(d('2027-09-05').items.find((i) => i.titulo === 'Aventura Mall')!.donde).toBe('Aventura Mall')
expect(linkMaps('Magic Kingdom, Orlando')).toBe('https://www.google.com/maps/search/?api=1&query=Magic%20Kingdom%2C%20Orlando')
```

  Además:
  - Un test de `dondeDe` para una excursión con `punto_encuentro`, y otro para un plan vinculado a un alojamiento sin `lugar`, que da la dirección.
  - En `fechas.test.ts`: `diaLargo('2027-09-07') === 'Martes 7 de septiembre'`, `diaLargo('2027-09-12') === 'Domingo 12 de septiembre'` y `hoyDispositivo(new Date(2027, 8, 7, 23, 30)) === '2027-09-07'`.
  - En `ciudades.test.ts`: las noches del hotel llevan su `reservaId`, y las noches sin alojamiento llevan `null`.

  Los títulos, el orden y las ciudades que salgan de `armarDias` mandan. Si la fixture da otra cosa, se ajusta la fixture, no la regla.

- [ ] **Paso 2: correrlos.** Comando: `pnpm test lib/hoy.test.ts lib/fechas.test.ts lib/ciudades.test.ts`. Esperado: FAIL, porque las funciones no existen.
- [ ] **Paso 3: implementar** `diaLargo`, `hoyDispositivo`, `reservaId` en `nochesDelViaje` y `lib/hoy.ts`.
- [ ] **Paso 4: correr `pnpm test` y `pnpm typecheck`.** Esperado: PASS.
- [ ] **Paso 5: commit.** `feat(hoy): armar el día de hoy a partir de Días`

### Task 6: La pantalla Hoy y la pestaña

**Archivos:**
- Crear: `app/viajes/[viajeId]/hoy/page.tsx`, `app/viajes/[viajeId]/hoy/Hoy.tsx`, `components/useHoy.ts`
- Modificar: `components/Barra.tsx`, `app/viajes/[viajeId]/layout.tsx`, `app/page.tsx`, `app/talon.css`, `DESIGN.md`
- Test: `e2e/hoy.spec.ts`

**Interfaces:**
- Consume `armarHoy`, `DiaHoy`, `linkMaps` y `diaLargo` (Task 5), y `paginaAdjunto` y `archivoDe` (Task 4).
- Produce:
  - `useHoy(servidor: string | null): string | null`, con `useSyncExternalStore`: suscripto a `visibilitychange` y `focus`, el valor del cliente es `hoyDispositivo()` y el del servidor es `servidor`.
  - `Barra({ viaje?: { id: string; nombre: string; inicio: string; fin: string }; hoy?: string })`.
  - `Hoy({ viajeId, viaje: { inicio: string; fin: string }, dias: DiaHoy[], colores: Record<string, string> })`. Las Tasks 8 y 9 le suman cosas adentro.

- [ ] **Paso 1: escribir los e2e que fallan**, en `e2e/hoy.spec.ts`, con `test.use({ timezoneId: 'America/New_York' })`.

  Preparación, en un helper `viajeConUniversal(page)`:
  1. `entrar` y `nuevoViaje` (del 4 al 18 de sep).
  2. Alojamiento reservado "Universal Endless Summer Resort - Surfside Inn and Suites", Orlando, del 10/9 a las 15:00 al 14/9 a las 11:00.
  3. Entradas a parque reservadas "Universal Studios + Island of Adventure", del 12/9 al 13/9, "Código de reserva" `PRUEBA4` y "Titulares" `Caro y Dani`.
  4. En Días, el plan "Universal Studios" el dom 12, vinculado en la hoja a esa entrada (como en `e2e/dias.spec.ts`).

```ts
test('durante el viaje la pestaña dice Hoy y Hoy muestra lo del día', async ({ page }) => {
  const viaje = await viajeConUniversal(page)
  await page.clock.setFixedTime(new Date('2027-09-12T10:00:00-04:00'))
  await page.goto(viaje)
  const pestanas = page.getByRole('navigation', { name: 'Secciones del viaje' })
  await expect(pestanas.getByRole('link', { name: 'Hoy' })).toHaveAttribute('href', `${new URL(viaje).pathname}/hoy`)
  await pestanas.getByRole('link', { name: 'Hoy' }).click()
  await expect(page.getByText('Domingo 12 de septiembre')).toBeVisible()
  await expect(page.getByText('Orlando · día 9 de 15')).toBeVisible()
  await expect(page.getByText('Universal Studios', { exact: true })).toBeVisible()
  await expect(page.getByText('entrada Universal Studios + Island of Adventure')).toBeVisible()
  await expect(page.getByText('PRUEBA4')).toBeVisible()
  await expect(page.getByText('A nombre de Caro y Dani')).toBeVisible()
  await expect(page.getByRole('link', { name: /Universal Studios, Orlando/ })).toHaveAttribute('href', /query=Universal%20Studios%2C%20Orlando/)
  await expect(page.getByRole('heading', { name: 'Esta noche' })).toBeVisible()
  await expect(page.getByText('Universal Endless Summer Resort - Surfside Inn and Suites').last()).toBeVisible()
  await expect(pestanas.getByRole('link', { name: 'Hoy' })).toHaveAttribute('aria-current', 'page')
})

test('antes del viaje dice Resumen, y Hoy avisa cuándo empieza', async ({ page }) => {
  const viaje = await viajeConUniversal(page)
  await page.clock.setFixedTime(new Date('2027-09-01T10:00:00-04:00'))
  await page.goto(viaje)
  await expect(page.getByRole('navigation', { name: 'Secciones del viaje' }).getByRole('link', { name: 'Resumen' })).toBeVisible()
  await page.goto(`${viaje}/hoy`)
  await expect(page.getByText('El viaje empieza el sáb 4 de sep')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Ver el resumen del viaje' })).toHaveAttribute('href', new URL(viaje).pathname)
})

test('si la app vuelve otro día, Hoy cambia de día sin recargar', async ({ page }) => {
  const viaje = await viajeConUniversal(page)
  await page.clock.setFixedTime(new Date('2027-09-12T23:50:00-04:00'))
  await page.goto(`${viaje}/hoy`)
  await expect(page.getByText('Domingo 12 de septiembre')).toBeVisible()
  await page.clock.setFixedTime(new Date('2027-09-13T08:00:00-04:00'))
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await expect(page.getByText('Lunes 13 de septiembre')).toBeVisible()
})
```

- [ ] **Paso 2: correrlos.** Comando: `pnpm test:e2e --workers=1 e2e/hoy.spec.ts`. Esperado: FAIL, porque no existe `/hoy`.
- [ ] **Paso 3: diseñar con impeccable.** Correr `context` con `--target app/viajes/[viajeId]/hoy/Hoy.tsx`, leer `craft-floor.md` y partir de `docs/design/maquetas/hoy.html` sin el QR y sin "Mañana".
  - **Orden de arriba abajo:**
    1. El pase con la banda de la ciudad (`.pass.banded`, `--c` del color de la ciudad, como en Días).
    2. Las tiras `TiraVence` de `vence`, con `href` a `${base}/pagos#${id}` y `plazo="Vence hoy"`.
    3. Los ítems.
    4. "Esta noche", salvo el último día.
    5. El pie con "Ver el resumen del viaje".
  - **Cada ítem:** la hora en negrita, el título, `· detalle`, `· vinculo`, las notas en texto chico y el link a Maps (`linkMaps(donde)`, `target="_blank"`, con un texto oculto "(se abre en Maps)").
  - **El bloque a mano**, debajo de su ítem:
    - el rótulo "Confirmación" y el código en `.code` grande;
    - "A nombre de …";
    - las imágenes con `<img src={archivoDe}>` y los PDF como link "Abrí {nombre}" a `paginaAdjunto`.
  - **Un evento** lleva a `${base}${href}`, y un plan a su día en Días.
  - **Sin ítems:** el hueco `.free` "Día libre".
  - **Sin alojamiento esta noche:** el hueco "Sin alojamiento para esta noche".
  - **Mientras `useHoy(null)` es `null`**, el lugar del día queda vacío, con su alto reservado si hace falta para que no salte.
  - **Fuera del viaje:** la frase de antes o de después y el link al Resumen.
  - Se diseña para 390, 768 y 1280px.
- [ ] **Paso 4: implementar.**
  - **`page.tsx`:**
    - Trae en paralelo `viajeDe`, las reservas, los planes, los adjuntos (`id, reserva_id, nombre, tipo_mime`) y los gastos con sus pagos.
    - Arma `armarHoy` y los colores como `dias/page.tsx`.
    - Lleva `<h1 className="vh">Hoy</h1>` y `generateMetadata` con `tituloViaje(viajeId, 'Hoy')`.
  - **`LayoutViaje`:** le pasa a `Barra` el viaje con `inicio` y `fin`, y `hoy={hoyISO()}`.
  - **`Barra`:** durante el viaje (`inicio <= hoy && hoy <= fin`, con `useHoy(hoy)`), la primera pestaña es `{ ruta: '/hoy', texto: 'Hoy' }`.
  - **Mis viajes:** en la sección "En curso", la tarjeta lleva a `/viajes/${id}/hoy`.
- [ ] **Paso 5: correr `e2e/hoy.spec.ts`, `e2e/dias.spec.ts` y `e2e/resumen.spec.ts`.** Esperado: PASS.
- [ ] **Paso 6: mirarlo.**
  - Sacar capturas con el reloj del 12/9 (día con parque) y del 15/9 (día libre: sumar al viaje de prueba de la captura el alojamiento Riu Miami Beach del 14 al 18), a 390, 768 y 1280px, en el scratchpad.
  - Mirarlas, arreglar lo que se vea mal en una sola pasada y verificar que no haya scroll horizontal a 390.
- [ ] **Paso 7: actualizar `DESIGN.md`.**
  - En "Layout → Hoy": sin QR y sin "Mañana", con el orden del paso 3.
  - Reemplazar "Voucher con QR" por "Lo que hay que tener a mano", con la forma que quedó.
- [ ] **Paso 8: commit.** `feat(hoy): la pestaña Hoy durante el viaje`

### Task 7: Qué se guarda en el teléfono

**Archivos:**
- Crear: `lib/sinConexion.ts`, `lib/sinConexion.test.ts`, `app/api/guardar/route.ts`

**Interfaces:**
- Consume `clasificarViajes` (`lib/viajes.ts`), `esDia` (`lib/dias/leer.ts`), `paginaAdjunto` y `archivoDe` (Task 4), y `usuarioActual` y `crearClienteServidor`.
- Produce, en `lib/sinConexion.ts` (sin nada de servidor, porque lo importa el service worker):

```ts
export const CACHE_VIAJE = 'talon-viaje'
export const CLAVE_REGISTRO = 'talon-guardado' // localStorage
export const EVENTO_GUARDADO = 'talon-guardado' // evento de window
export type Registro = { usuarioId: string; viajeId: string | null; en: number }
export type ListaGuardar = { usuarioId: string; viajeId: string | null; urls: string[] }
export function viajeAGuardar(viajes: { id: string; inicio: string; fin: string }[], hoy: string): string | null
export function urlsAGuardar(viajeId: string | null, reservas: { id: string; estado: string }[], adjuntos: { id: string; reserva_id: string }[]): string[]
export function cuandoSeGuardo(en: number, ahora?: Date): string
export const guardable = (r: { ok: boolean; redirected: boolean }): boolean => r.ok && !r.redirected
export const esCopia = (armadoEn: number, origen: number): boolean => armadoEn < origen - 30_000
```

- Produce `GET /api/guardar?hoy=YYYY-MM-DD`, que devuelve `ListaGuardar`:
  - Si `hoy` no cumple `esDia`, da 400. Sin usuario, da 401.
  - El `viajeId` sale de `viajeAGuardar` entre los viajes del usuario. Las URLs salen de sus reservas (`id, estado`) y sus adjuntos.
  - Va con `Cache-Control: no-store`.

- [ ] **Paso 1: escribir los tests que fallan:**

```ts
const a = { id: 'a', inicio: '2027-09-04', fin: '2027-09-18' }, b = { id: 'b', inicio: '2027-07-10', fin: '2027-07-20' }
expect(viajeAGuardar([a, b], '2027-09-12')).toBe('a') // en curso
expect(viajeAGuardar([a, b], '2027-06-01')).toBe('b') // el próximo en empezar
expect(viajeAGuardar([a, b], '2027-12-01')).toBeNull()
expect(urlsAGuardar('v', [{ id: 'r1', estado: 'reservada' }, { id: 'r2', estado: 'opcion' }], [{ id: 'a1', reserva_id: 'r1' }, { id: 'a2', reserva_id: 'r2' }]))
  .toEqual(['/', '/viajes/v/hoy', '/viajes/v/dias', '/viajes/v/reservas/r1', '/viajes/v/adjuntos/a1', '/viajes/v/adjuntos/a1/archivo'])
expect(urlsAGuardar(null, [], [])).toEqual(['/'])
expect(cuandoSeGuardo(new Date(2027, 8, 7, 8, 12).getTime(), new Date(2027, 8, 7, 20, 0))).toBe('hoy a las 08:12')
expect(cuandoSeGuardo(new Date(2027, 8, 6, 21, 40).getTime(), new Date(2027, 8, 7, 9, 0))).toBe('el lun 6 a las 21:40')
expect(guardable({ ok: true, redirected: false })).toBe(true)
expect(guardable({ ok: true, redirected: true })).toBe(false) // sesión vencida: es /login
expect(guardable({ ok: false, redirected: false })).toBe(false)
const t = 1_900_000_000_000
expect([esCopia(t - 31_000, t), esCopia(t - 5_000, t), esCopia(t + 1_000, t)]).toEqual([true, false, false])
```

- [ ] **Paso 2: correrlos.** Comando: `pnpm test lib/sinConexion.test.ts`. Esperado: FAIL.
- [ ] **Paso 3: implementar** `lib/sinConexion.ts` y la ruta.
  - Las reservas "reservadas" ya incluyen las incluidas: heredan el estado del paquete por un trigger.
  - `cuandoSeGuardo` usa la hora local del dispositivo (los getters de `Date`).
- [ ] **Paso 4: correr `pnpm test` y `pnpm typecheck`.** Esperado: PASS.
- [ ] **Paso 5: commit.** `feat(sin-conexion): qué se guarda y la lista para guardarlo`

### Task 8: El service worker y el guardado

**Archivos:**
- Crear: `app/sw.ts`, `app/serwist/[path]/route.ts`, `components/Guardado.tsx`, `components/Salir.tsx`, `app/sin-conexion/page.tsx`
- Modificar: `package.json`, `next.config.ts`, `app/layout.tsx`, `proxy.ts`, `app/page.tsx`, `app/login/FormularioLogin.tsx`, `app/viajes/[viajeId]/hoy/Hoy.tsx`, `playwright.config.ts`, `.gitignore` y `tsconfig.json` (si `next build` le suma el include de `.next-e2e`)
- Test: `e2e/sin-conexion.spec.ts`

**Interfaces:**
- Consume todo lo de Task 7.
- Produce, en `components/Guardado.tsx` (`'use client'`):

```ts
export async function guardarViaje(): Promise<void>
export async function borrarGuardado(): Promise<void> // borra la caché talon-viaje y el registro, y avisa con EVENTO_GUARDADO
export function useRegistro(): Registro | null | undefined // undefined mientras hidrata
export function useGuardados(urls: string[]): Set<string> | null // cuáles están en talon-viaje; null mientras mira
export function Guardado(): null // va en el layout raíz
```

- [ ] **Paso 1: leer antes** las guías de Next de las Restricciones globales y la guía de Serwist para Turbopack (`https://serwist.pages.dev/docs/next/turbo`).
- [ ] **Paso 2: instalar.** `pnpm add -D @serwist/turbopack@9.5.13 serwist@9.5.13 esbuild`. Si pnpm bloquea el postinstall de esbuild, igual anda: el binario viene en `@esbuild/win32-x64`.
- [ ] **Paso 3: escribir el e2e que falla**, en `e2e/sin-conexion.spec.ts`.
  - **Proyecto de Playwright:** `sin-conexion`, con `baseURL: 'http://localhost:3100'`, `timezoneId: 'America/New_York'`, `serviceWorkers: 'allow'` y `testMatch: /sin-conexion\.spec\.ts/`. Los otros dos proyectos lo ignoran.
  - **Server:** un segundo `webServer`: `command: 'pnpm build && pnpm start -p 3100'`, `env: { TALON_DIST: '.next-e2e' }`, `url: 'http://localhost:3100/api/ping'`, `reuseExistingServer: true` y `timeout: 600_000`.
  - **El ping:** `/api/ping` puede dar 401 sin `CRON_SECRET`. Si Playwright no lo toma como listo, usar `url: 'http://localhost:3100/login'`.

  Preparación, en el helper `viajeConRiu(page)`:
  1. `entrar` y `nuevoViaje`.
  2. Alojamiento reservado "Riu Miami Beach", Miami, del 14/9 a las 14:00 al 18/9 a las 10:00, código `PRUEBA5`, dirección `3101 Collins Ave`.
  3. En su detalle, subir `voucher.pdf` y `portada.png`.
  4. En Días, el plan "Viaje a Miami" el mar 14.
  5. `page.clock.setFixedTime(new Date('2027-09-14T10:00:00-04:00'))`.

  Devuelve los `pathname` (sin el origen) del viaje, del detalle y de las páginas de los dos adjuntos: `{ viaje, reserva, pdf, png }`.

```ts
test('Hoy, Días, el detalle y un adjunto se abren sin conexión', async ({ page, context }) => {
  const v = await viajeConRiu(page)
  // context.route y no page.route: el pedido del archivo puede salir del service worker
  await context.route(`**${v.png}/archivo`, (r) => r.abort()) // un adjunto que no baja (Review Focus 4)
  await page.evaluate((k) => localStorage.removeItem(k), 'talon-guardado') // que guarde ya, sin esperar 10 minutos
  await page.goto(`${v.viaje}/hoy`)
  await expect(page.getByText(/^Guardado en este teléfono: hoy a las/)).toBeVisible({ timeout: 30_000 })
  await expect(page.getByText('Este archivo necesita conexión')).toHaveCount(1)
  await expect(page.getByText('Guardado en el teléfono: se abre sin conexión')).toBeVisible()
  await context.unrouteAll()
  await page.evaluate(() => navigator.serviceWorker.ready)
  if (!(await page.evaluate(() => !!navigator.serviceWorker.controller))) await page.reload()

  await context.setOffline(true)
  await page.reload()
  await expect(page.getByText('Martes 14 de septiembre')).toBeVisible()
  await expect(page.getByText('PRUEBA5')).toBeVisible()
  await page.getByRole('navigation', { name: 'Secciones del viaje' }).getByRole('link', { name: 'Días' }).click() // navegación suave (Review Focus 3)
  await expect(page).toHaveURL(`${v.viaje}/dias`)
  await expect(page.getByText('Viaje a Miami')).toBeVisible()
  await page.goto(v.reserva)
  await expect(page.getByRole('heading', { name: 'Riu Miami Beach' })).toBeVisible()
  await page.getByRole('link', { name: 'voucher.pdf' }).click()
  await expect(page.locator('iframe[title="voucher.pdf"]')).toBeVisible()
  expect(await page.evaluate((u) => fetch(u).then((r) => r.status), `${v.pdf}/archivo`)).toBe(200)
  await page.goto(`${v.viaje}/pagos`)
  await expect(page.getByRole('heading', { name: 'Esto necesita conexión' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Hoy' })).toBeVisible()
})

test('Salí de tu cuenta borra lo guardado', async ({ page }) => {
  const v = await viajeConRiu(page)
  await page.evaluate((k) => localStorage.removeItem(k), 'talon-guardado')
  await page.goto(`${v.viaje}/hoy`)
  await expect(page.getByText(/^Guardado en este teléfono: hoy a las/)).toBeVisible({ timeout: 30_000 })
  await page.goto('/')
  await page.getByRole('button', { name: 'Salí de tu cuenta' }).click()
  await expect(page).toHaveURL(/\/login$/)
  expect(await page.evaluate(async () => (await (await caches.open('talon-viaje')).keys()).length)).toBe(0)
  expect(await page.evaluate(() => localStorage.getItem('talon-guardado'))).toBeNull()
})
```

  Si `context.setOffline` no le llega al service worker en esta versión de Playwright, cortar la red con `context.route('**/*', (r) => r.abort('internetdisconnected'))` y dejarlo anotado en el test.
- [ ] **Paso 4: correrlo.** Comando: `pnpm test:e2e --workers=1 --project=sin-conexion`. Esperado: FAIL, porque no hay service worker ni "Guardado en este teléfono".
- [ ] **Paso 5: implementar el service worker.**
  - **`next.config.ts`:** `export default withSerwist({ distDir: process.env.TALON_DIST || '.next' })`.
  - **`app/serwist/[path]/route.ts`:** `createSerwistRoute({ swSrc: 'app/sw.ts', useNativeEsbuild: true, additionalPrecacheEntries: [{ url: '/sin-conexion', revision }] })`, con `revision` de `git rev-parse HEAD` como en la guía.
  - **`app/sw.ts`:** `new Serwist({ precacheEntries: self.__SW_MANIFEST, skipWaiting: true, clientsClaim: true, navigationPreload: true, runtimeCaching, fallbacks })`. Importa `CACHE_VIAJE` con ruta relativa (`../lib/sinConexion`). Las reglas, en este orden:
    1. **Navegaciones:** `({ request, sameOrigin }) => sameOrigin && request.mode === 'navigate'` va a `NetworkFirst({ cacheName: CACHE_VIAJE, networkTimeoutSeconds: 4, matchOptions: { ignoreVary: true }, plugins: [soloLoGuardado] })`.
    2. **Archivos de adjuntos:** `({ url, sameOrigin }) => sameOrigin && /^\/viajes\/[^/]+\/adjuntos\/[^/]+\/archivo$/.test(url.pathname)` va a `CacheFirst({ cacheName: CACHE_VIAJE, matchOptions: { ignoreVary: true }, plugins: [soloLoGuardado] })`.
    3. **Nada más:** sin `defaultCache`. Los pedidos RSC y todo lo demás van a la red, y sin conexión fallan como error de red.
  - **`soloLoGuardado`:** `{ cacheWillUpdate: async ({ request, response }) => (response.ok && (await (await caches.open(CACHE_VIAJE)).match(request, { ignoreVary: true })) ? response : null) }`. Solo actualiza lo que ya estaba guardado.
  - **`fallbacks`:** `{ entries: [{ url: '/sin-conexion', matcher: ({ request }) => request.destination === 'document' }] }`.
  - **El tipado:** si `pnpm typecheck` choca entre `webworker` y `dom`, sacar `app/sw.ts` del tsconfig principal con `exclude` y dejarlo anotado.
  - **Layout raíz:** envolver los hijos en `<SerwistProvider swUrl="/serwist/sw.js" disable={process.env.NODE_ENV === 'development'} cacheOnNavigation={false} reloadOnOnline={false}>` y sumar `<Guardado />`.
    - `reloadOnOnline` recargaría la página y perdería lo que se está escribiendo.
    - `cacheOnNavigation` guardaría páginas que no van sin conexión.
  - **`proxy.ts`:** sumar `'/serwist/'` y `'/sin-conexion'` a `PUBLICAS`.
- [ ] **Paso 6: implementar el guardado** en `components/Guardado.tsx`.
  - **`guardarViaje`:**
    1. Si no hay `caches` o no hay conexión, no hace nada.
    2. Pide `navigator.storage?.persist?.()`.
    3. Pide `/api/guardar?hoy=${hoyDispositivo()}`. Si no da 200 con JSON, sale (sesión vencida: no se toca nada).
    4. Si el registro es de otro `usuarioId`, borra `CACHE_VIAJE` entera.
    5. Borra de la caché las claves cuyo `pathname` no está en `urls`.
    6. Para cada URL, en orden: un `/archivo` que ya está en la caché se saltea, porque no cambia. Lo demás se baja con `fetch(url)` y, si cumple `guardable`, va a `cache.put(url, res)`. Un fallo saltea esa URL y no corta las demás.
    7. Escribe el `Registro` con `en: Date.now()` y despacha `EVENTO_GUARDADO`.
    8. Una sola ejecución a la vez: si ya hay una en marcha, se espera esa.
  - **`Guardado`:** se desactiva en desarrollo. En un efecto que depende de `usePathname()` y en el evento `online`, corre `guardarViaje()` si hay conexión y el registro no existe o tiene 10 minutos o más.
  - **`Salir`:** `form` POST a `/salir`. En el `onSubmit`, hace `preventDefault`, espera `borrarGuardado()` y después `form.submit()`. El botón "Salí de tu cuenta" mantiene el estilo actual. Reemplaza al `form` de `app/page.tsx`.
  - **`FormularioLogin`:** `useEffect(() => { void borrarGuardado() }, [])`.
  - **`app/sin-conexion/page.tsx`:**
    - Lleva `Barra` sin viaje, el `h1` "Esto necesita conexión" y la frase de la tabla.
    - Un componente cliente lee `useRegistro()` y, si hay `viajeId`, muestra los links "Hoy", "Días" y "Mis viajes". Si no, solo "Mis viajes".
    - `metadata.title`: 'Sin conexión'.
  - **`Hoy.tsx`:**
    - El pie muestra "Guardado en este teléfono: {cuandoSeGuardo(reg.en)}", o "Todavía no se guardó en este teléfono." cuando `useRegistro()` es `null`. Mientras es `undefined`, nada.
    - Debajo de los adjuntos del bloque a mano: con `useGuardados(archivos del día)`, si al menos uno está guardado, "Guardado en el teléfono: se abre sin conexión". Cada uno que no está, "Este archivo necesita conexión", al lado de su link.
  - **`.gitignore`:** sumar `.next-e2e/`.
- [ ] **Paso 7: correr todo.**
  - `pnpm test`, `pnpm typecheck` y `pnpm test:e2e --workers=1`, con `pnpm dev -H 127.0.0.1 -p 3000` levantado: corre `chromium`, `iphone` y `sin-conexion`.
  - Esperado: PASS. Revisar que `login.spec` siga verde, porque usa "Salí".
  - Apagar el dev y el server del 3100 (PIDs propios).
- [ ] **Paso 8: commit.** `feat(sin-conexion): service worker y guardado del viaje en el teléfono`

### Task 9: El aviso y la edición escondida

**Archivos:**
- Crear: `components/SinRed.tsx`
- Modificar:
  - `app/layout.tsx`, `app/talon.css`, `app/page.tsx`
  - `app/viajes/[viajeId]/hoy/page.tsx` y `Hoy.tsx`
  - `app/viajes/[viajeId]/dias/page.tsx` y `Dias.tsx`
  - `app/viajes/[viajeId]/reservas/[reservaId]/page.tsx`
  - `DESIGN.md`
- Test: `e2e/sin-conexion.spec.ts`

**Interfaces:**
- Consume `esCopia` y `cuandoSeGuardo` (Task 7).
- Produce, en `components/SinRed.tsx` (`'use client'`):

```ts
export function useEnLinea(): boolean // useSyncExternalStore con online/offline; true en el servidor
export function useSinRed(armadoEn: number): boolean // !enLinea || esCopia(armadoEn, performance.timeOrigin); false en el servidor
export function AvisoSinRed({ armadoEn }: { armadoEn: number }): React.ReactNode // el aviso y data-sin-red en <html>
```

- Produce la clase `solo-red` (se esconde con `[data-sin-red] .solo-red{display:none}`) y el atributo `data-sin-red` en `<html>`.

- [ ] **Paso 1: sumar al e2e lo que falla.**
  - En el test de sin conexión, después de `setOffline(true)`:
    - En Hoy, Días, el detalle y `/` se ve el texto `Sin conexión.`.
    - En Hoy se ve "El mapa necesita conexión".
    - En Días, `getByRole('button', { name: /^Agregá un plan/ })` da 0, y tocar "Viaje a Miami" no abre el `dialog`.
    - En el detalle, `getByRole('link', { name: 'Editá la reserva' })` está escondido y `getByLabel('Subí un voucher o QR')` no está visible.
  - Un test nuevo:

```ts
test('si se corta la conexión con Hoy abierto, el aviso aparece y se va sin recargar', async ({ page, context }) => {
  const v = await viajeConRiu(page)
  await page.goto(`${v.viaje}/hoy`)
  await expect(page.getByText('Martes 14 de septiembre')).toBeVisible()
  await expect(page.getByText('Sin conexión.')).toHaveCount(0)
  await context.setOffline(true)
  await expect(page.getByText('Sin conexión.')).toBeVisible()
  await context.setOffline(false)
  await expect(page.getByText('Sin conexión.')).toHaveCount(0)
})
```

- [ ] **Paso 2: correrlo.** Comando: `pnpm test:e2e --workers=1 --project=sin-conexion`. Esperado: FAIL, porque no hay aviso.
- [ ] **Paso 3: diseñar el aviso con impeccable** (`context --target components/SinRed.tsx` y `craft-floor.md`). Sale del `.offline` de la maqueta: punteado en `dash`, con el ícono y **Sin conexión.** en negrita. Lleva `role="status"`.
- [ ] **Paso 4: implementar.**
  - **Layout raíz:** `<html … suppressHydrationWarning>` y, en `<head>`, el script de la sección Themes de `preventing-flash-before-hydration.md` con `(function(){try{if(!navigator.onLine)document.documentElement.setAttribute("data-sin-red","")}catch(e){}})()`.
  - **`AvisoSinRed`:** en un efecto, pone o saca `data-sin-red` según `useSinRed`, y lo saca al desmontarse.
  - **Cada página guardada** (Hoy, Días, el detalle y Mis viajes) calcula `const armadoEn = Date.now()` en el servidor y pone `<AvisoSinRed armadoEn={armadoEn} />` arriba de su contenido. Hoy y Días reciben además `armadoEn` como prop.
  - **Días** (`useSinRed(armadoEn)`): sin `Carga`, sin el agarre, sin `onAction` (la hoja no abre) y sin `dragAndDropHooks`.
  - **El detalle:** `solo-red` en:
    - el link del gasto ("Editá el gasto" / "Agregá la fecha límite");
    - `PagosCompra`, "Agregá el costo" y "Agregá algo incluido";
    - `BorrarAdjunto` y `SubirArchivo`;
    - el bloque `det-acciones`.
  - **Hoy:** con `useSinRed`, al lado de cada link a Maps va "El mapa necesita conexión".
  - **Mis viajes:** `solo-red` en "Creá un viaje" y en `Salir`, y `[data-sin-red] .portada{display:none}`, porque la portada es una URL firmada de Supabase y sin conexión sale rota.
- [ ] **Paso 5: correr `pnpm typecheck` y los e2e de `sin-conexion`, `dias` y `reservas`.** Esperado: PASS.
- [ ] **Paso 6: actualizar `DESIGN.md`:** en Tiras → "Sin conexión", el aviso como quedó, y que sin conexión se esconde todo lo que edita.
- [ ] **Paso 7: commit.** `feat(sin-conexion): aviso de copia guardada y sin edición sin conexión`

### Task 10: El viaje de prueba, la documentación y el server de la red local

**Archivos:**
- Crear: `scripts/prueba-hoy.mjs`
- Modificar: `docs/red-local.md`, `docs/pendientes.md`
- Fuera del repo: las memorias `entorno-local.md` y `plan3-pendiente.md`

**Interfaces:**
- Produce `node scripts/prueba-hoy.mjs crear|borrar`:
  - Usa `@supabase/supabase-js` con la URL y la service role key que saca de `supabase status -o env` (`API_URL`, `SERVICE_ROLE_KEY`). Nunca las imprime.
  - El viaje real es una constante: `0a4bcd7e-6f0f-4a05-a567-55fe1ddcdc83`.

- [ ] **Paso 1: escribir `crear`.**
  1. Si ya existe un viaje "Prueba Hoy", corta con "Ya existe: corré borrar primero".
  2. Calcula el corrimiento en días para que `inicio` quede en la fecha local de hoy menos 2 (hoy es el tercer día).
  3. Inserta el viaje con `creado_por` igual al del real. El trigger suma al organizador y la invitación. Después le copia el nombre del real e inserta los otros integrantes con los mismos `usuario_id`, `nombre` y `rol`.
  4. Inserta las reservas con ids nuevos, corridas:
     - Se corren `inicio`, `fin`, `detalles.tramos[].salida` y `llegada`, y cualquier `detalles.*` con forma `YYYY-MM-DD…`.
     - Se remapean `incluida_en`.
     - Van primero las que no tienen `incluida_en`, con las `reservada` adelante, y después las incluidas.
     - Al final se comprueba que los estados sean los del real.
  5. Inserta los planes con `dia` corrido y `reserva_id` remapeado.
  6. Para cada adjunto: ruta nueva `${viaje}/${reserva}/${id}-${resto}`, donde `resto` es lo que sigue al `{id}-` de la ruta vieja. Copia el archivo con `storage.from('adjuntos').copy(vieja, nueva)` e inserta la fila.
  7. Imprime la URL `https://192.168.0.57:3443/viajes/<id>/hoy`.
- [ ] **Paso 2: escribir `borrar`.**
  1. Busca los viajes "Prueba Hoy" con `id <> REAL`.
  2. Junta las rutas de sus adjuntos y comprueba que todas empiecen con el id de ese viaje.
  3. Las borra de Storage y borra el viaje (cascada).
- [ ] **Paso 3: probar los dos.** Correr `crear` y verificar con psql que el viaje de prueba tenga `10|9|1` reservas, planes y adjuntos, y que el detalle del adjunto exista en Storage. Correr `borrar` y verificar:
  - que ya no haya "Prueba Hoy";
  - que el real siga en `10|9|1`;
  - que `select count(*) from storage.objects where name like '0a4bcd7e-6f0f-4a05-a567-55fe1ddcdc83/%'` dé lo mismo que antes.

  Dejarlo borrado: el usuario lo crea con el primer paso de la lista.
- [ ] **Paso 4: completar `docs/red-local.md`** con "Probar Hoy sin conexión en el iPhone", los 9 pasos del spec:
  1. `node scripts/prueba-hoy.mjs crear`.
  2. Instalar el certificado (la sección de arriba).
  3. Abrir `https://192.168.0.57:3443`.
  4. Agregar la app a la pantalla de inicio (Compartir → Agregar a inicio).
  5. Entrar con el código.
  6. Abrir "Prueba Hoy" con señal y esperar "Guardado en este teléfono".
  7. Poner modo avión.
  8. Abrir la app y revisar Hoy, Días, un detalle y el PDF. Revisar que el PDF se vea entero: si solo se ve la primera página, avisar (es el `shortcut:` de la Task 4).
  9. `node scripts/prueba-hoy.mjs borrar`.
- [ ] **Paso 5: actualizar `docs/pendientes.md`.**
  - En "Lo próximo usa la hora de Buenos Aires": durante el viaje, Hoy reemplaza al Resumen. "Lo próximo" pesa antes de salir, cuando están en Buenos Aires: queda como pendiente menor.
  - En "Renglones de la carga rápida": el Plan 3 no lo resuelve, porque no hay edición sin conexión.
- [ ] **Paso 6 (pedir permiso): reconstruir el server de la red local** con el comando de `docs/red-local.md` (parar su PID, `pnpm build` con la variable y arrancar con las dos variables). Verificar `https://192.168.0.57:3443/login` 200 y `https://192.168.0.57:3443/serwist/sw.js` 200.
- [ ] **Paso 7 (pedir permiso): capturas con "Prueba Hoy".** Si el usuario deja entrar a su cuenta local por Mailpit, sacarlas a 390, 768 y 1280px con el reloj en un día con parque y en un día libre. Si no, quedan las de la Task 6.
- [ ] **Paso 8: actualizar la memoria.** `plan3-pendiente.md` pasa a decir que el Plan 3 está hecho en la rama `hoy-sin-conexion` y que falta la prueba del iPhone. Actualizar también su puntero en `MEMORY.md`.
- [ ] **Paso 9: commit.** `docs(red-local): viaje de prueba y cómo probar Hoy en el iPhone`
