# Seguridad, tandas 2 y 3 (invitaciones y datos): plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** que un link no te sume a un viaje sin confirmarlo (#2), que a quien sacaste no le sirva el link viejo (#4), que el link solo lo genere la base (#5), que borrar un viaje no se trabe ni deje archivos (#8, #10), y topes para que una sola cuenta no llene el plan gratis (#9).

**Architecture:**
- Tres migraciones nuevas: invitaciones, borrado del viaje y topes. Las funciones definer van en `privado` con un wrapper invoker en `public`, como `unirse_a_viaje`.
- `/invitacion/<token>` deja de ser una ruta GET que une y pasa a ser una página con el botón "Unirme al viaje" (Server Action).
- `borrarViaje` borra lo que hay en Storage bajo la carpeta del viaje (lo lista la base), y recién después el viaje.
- Los topes viven en la base: `check` de largo por columna, un trigger `privado.tope()` para cantidades y una condición más en la política de subida a Storage.

**Tech Stack:** Next.js 16.4.6, React 19, @supabase/ssr 0.12.7 + supabase-js 2.119.0, Supabase CLI 3.1.0, Playwright, Vitest, pgTAP.

**Spec:** `docs/superpowers/specs/2026-11-19-seguridad-design.md`, secciones "Tanda 2" y "Tanda 3".

## Global Constraints

- Next.js 16: leer en `node_modules/next/dist/docs/` la guía de Server Actions y formularios antes de escribir la página de invitación (AGENTS.md).
- Base local con datos reales:
  - Nunca `supabase db reset`.
  - Migraciones con `supabase migration up`, en archivos creados a mano con timestamp posterior a `20261119120000`.
  - `supabase test db` solo en local.
- Después de cada migración: `pnpm tipos` (regenera `lib/supabase/tipos.ts`).
- Datos de prueba del Excel real; códigos de reserva solo `PRUEBA1` a `PRUEBA5`.
- Wording honesto: ningún texto puede sugerir que Talón reserva, paga, avisa o importa.
- Sin pantallas nuevas fuera de la de invitación. Quien choque un tope ve el error que ya existe.
- e2e: `pnpm dev -H 127.0.0.1 -p 3000` en segundo plano, `pnpm test:e2e --workers=1`, y después matar solo ese PID (el proceso ajeno en 0.0.0.0:3000 no se toca). Reiniciar Supabase (`supabase stop` sin `--no-backup`, `supabase start`) antes de una corrida completa.
- Rama `seguridad-invitaciones-y-datos`. Push a `main` solo con todo en verde y la aprobación del dueño.
- No commitear `skills-lock.json`, `.claude/skills/security-audit/` ni `grep.exe.stackdump`.

## Decisiones que se apartan del diseño

Las tomé al leer el código, y el dueño las puede cambiar:
- `gastos.concepto` con tope de 120 y no de 80: el trigger `reserva_cambio` copia ahí el título de la reserva, que llega a 120.
- `gastos_viaje` hasta 1.000 por viaje y no 300: un viaje de un mes con cuatro personas anotando lo del día pasa los 300. Son filas chicas: suman menos de 1 MB por viaje.
- `valija` y `equipaje` hasta 300 por integrante y no por viaje: son de cada persona, y un grupo de seis con listas largas pasaría los 300.
- Cinco columnas más que tampoco tenían tope: `reservas.grupo` (200), `reservas.incluye` (4 KB) y las rutas de Storage `adjuntos.ruta`, `viajes.portada_ruta` y `gastos_viaje.ticket_ruta` (1.024, el máximo de Storage).
- El tamaño de `jsonb` y del arreglo se mide con `octet_length(x::text)` en vez de `pg_column_size`, porque no depende de la compresión.
- Notas y link de una reserva de más de 2.000 caracteres dan un error en ese campo, como ya pasa en los planes, en vez del error genérico. Pegar un mail entero en las notas es el caso más probable de chocar un tope.
- Lo que la app no controla se recorta en vez de rechazarse: el nombre de un integrante al crear o unirse (la parte del mail antes de la arroba puede tener 64 letras) y el nombre del archivo al subir un voucher.

## Review Focus

1. Un mail con más de 60 letras antes de la arroba que crea un viaje o se une a uno: tiene que entrar, con el nombre recortado a 60 (test en Task 4).
2. Una reserva con un título de 81 a 120 letras marcada como reservada y con precio: tiene que crear su gasto (test en Task 4).
3. Borrar un viaje que todavía tiene integrantes además del organizador: el trigger que rota el link no lo puede trabar (test en Task 1).
4. Pegar más de 2.000 caracteres en las notas o el link de una reserva: error en ese campo, sin perder lo escrito (test en Task 4).
5. Subir un voucher con un nombre de archivo de más de 200 letras: tiene que quedar guardado (test en Task 4).

---

### Task 1: invitaciones en la base (#4, #5)

**Files:**
- Create: `supabase/migrations/20261119130000_invitaciones.sql`
- Modify: `supabase/tests/database/010-viajes.sql`
- Modify: `lib/supabase/tipos.ts` (generado)

**Interfaces:**
- Produces:
  - `public.ver_invitacion(p_token uuid) returns table (viaje_id uuid, nombre text, ya_integrante boolean)`: ninguna fila si el token no existe. No te suma al viaje.
  - `public.regenerar_link(p_viaje uuid) returns void`: error `42501` con mensaje `solo_organizador` si quien llama no organiza.
  - Al borrar un integrante que no organiza, el token de su viaje cambia.

- [ ] **Step 1: tests pgTAP en `010-viajes.sql`** (actualizar `plan(N)`)
  - El `update public.invitaciones set token = …` como A (hoy en la línea ~51) pasa a `throws_ok(…, '42501')`, y la rotación se hace con `select public.regenerar_link(:'v')`. Sigue el `throws_ok` de B con el token viejo (`P0001`, `invitacion_invalida`).
  - Como B (integrante, no organiza): `throws_ok($$select public.regenerar_link(…)$$, '42501')`.
  - Con un tercer usuario C sin viaje: `ver_invitacion(tok)` devuelve `nombre = 'Japón 2'` (o el nombre vigente en ese punto) y `ya_integrante = false`; después, C sigue sin filas en `integrantes` de ese viaje.
  - Como B: `ver_invitacion` con el token vigente da `ya_integrante = true`.
  - `ver_invitacion(gen_random_uuid())` devuelve 0 filas.
  - Guardar el token vigente, que A saque a B, y comprobar que el token cambió y que `unirse_a_viaje(<token guardado>)` como B tira `P0001`.
  - Borrar un viaje que tiene un integrante además del organizador funciona: un viaje nuevo de A, C se une, A lo borra, y quedan 0 filas.
  - `has_function_privilege('anon', 'public.ver_invitacion(uuid)', 'execute')` y lo mismo para `public.regenerar_link(uuid)`: `false`.

- [ ] **Step 2: correr y ver que falla**

Run: `pnpm test:db`
Expected: FAIL en `010-viajes.sql` (no existen `regenerar_link` ni `ver_invitacion`, y el `update` directo anda).

- [ ] **Step 3: escribir la migración**
  - `privado.ver_invitacion` y `privado.regenerar_link`: `security definer`, `set search_path = ''`. `ya_integrante` sale de `privado.es_integrante`.
  - Sus wrappers `security invoker` en `public`.
  - `privado.rotar_link()`: función de trigger definer que pone `token = gen_random_uuid()` en la invitación de `old.viaje_id`. Va con `create trigger … after delete on public.integrantes for each row when (old.rol <> 'organizador')`.
  - `drop policy invitaciones_update on public.invitaciones` y `revoke update on public.invitaciones from authenticated`.
  - Grants como en `20261113200936_viajes.sql`: `revoke execute … from public`, y `grant execute` a `authenticated` en las funciones nuevas de `privado` y de `public`. La de trigger no necesita grant.

- [ ] **Step 4: aplicar y ver que pasa**

Run: `supabase migration up && pnpm tipos && pnpm test:db`
Expected: PASS en todos los archivos.

- [ ] **Step 5: commit**

```bash
git add supabase/migrations/20261119130000_invitaciones.sql supabase/tests/database/010-viajes.sql lib/supabase/tipos.ts
git commit -m "feat(db): el link de invitación lo genera la base y cambia al sacar a alguien (#4, #5)"
```

### Task 2: la página de invitación (#2)

**Files:**
- Delete: `app/invitacion/[token]/route.ts`
- Create: `app/invitacion/[token]/page.tsx`, `app/invitacion/[token]/acciones.ts`
- Modify: `app/viajes/[viajeId]/integrantes/acciones.ts` (`regenerarLink`), `app/viajes/[viajeId]/integrantes/page.tsx` (texto del diálogo de sacar)
- Test: `e2e/invitacion.spec.ts`, `e2e/nombre.spec.ts:59`, `e2e/pagos.spec.ts:369`

**Interfaces:**
- Consumes: `public.ver_invitacion`, `public.regenerar_link` (Task 1); `unirse_a_viaje` ya existe.
- Produces: `unirme(token: string): Promise<void>` en `app/invitacion/[token]/acciones.ts` ('use server'): llama a `unirse_a_viaje` y hace `redirect` a `/viajes/<id>`, o a `/?invitacion=invalida` si falla.

- [ ] **Step 1: ajustar las e2e**
  - `invitacion.spec.ts`, después de `entrar(b, …, 'Dani')`:
    - Se ve el heading 'Te invitaron a un viaje' y el texto 'Bariloche'.
    - Antes de tocar el botón, `(await b.goto(`/viajes/${viajeId}`))?.status()` es 404: abrir el link no te suma.
    - Volver al link, tocar 'Unirme al viaje' y esperar `/viajes/<id>$`.
    - La segunda visita al link va directo a `/viajes/<id>$`.
  - Después de "Generá un link nuevo", guardar el valor nuevo del campo (`link2`). Al sacar a Beto:
    - El diálogo dice 'El link para invitar va a cambiar.'
    - El campo ya no tiene `link2`.
    - `b` (Beto) abre el path de `link2` y termina en `/\?invitacion=invalida$/`.
  - `nombre.spec.ts:59` y `pagos.spec.ts:369`: después de 'Seguí', tocar 'Unirme al viaje' antes de esperar `/viajes/<id>$`.

- [ ] **Step 2: correr y ver que falla**

Run: `pnpm test:e2e e2e/invitacion.spec.ts e2e/nombre.spec.ts e2e/pagos.spec.ts --workers=1`
Expected: FAIL: no aparece 'Te invitaron a un viaje' (la ruta vieja une directo).

- [ ] **Step 3: escribir la página y la acción**
  - `page.tsx`, componente de servidor:
    - Si el token no cumple `UUID` (de `lib/dias/leer.ts`), o `ver_invitacion` no da fila, `redirect('/?invitacion=invalida')`.
    - Si `ya_integrante`, `redirect('/viajes/<id>')`.
    - Si no, `<main className="entrada"><div className="pase-entrada">` con `<CabezaPase titulo="Te invitaron a un viaje" bajada={nombre} />`, y en `.pasos` un `<form action={unirme.bind(null, token)}>` con `<button className="btn solid wide alto">Unirme al viaje</button>`.
    - `metadata.title = 'Te invitaron a un viaje'`.
  - `regenerarLink` pasa a `supabase.rpc('regenerar_link', { p_viaje: viajeId })`. Con error devuelve el mismo mensaje de hoy.
  - El texto del diálogo de sacar pasa a ``¿Eliminamos a ${i.nombre} del viaje? El link para invitar va a cambiar.``

- [ ] **Step 4: correr y ver que pasa**

Run: `pnpm typecheck && pnpm test && pnpm test:e2e e2e/invitacion.spec.ts e2e/nombre.spec.ts e2e/pagos.spec.ts e2e/login.spec.ts --workers=1`
Expected: PASS.

- [ ] **Step 5: commit**

```bash
git add -A app/invitacion "app/viajes/[viajeId]/integrantes" e2e/invitacion.spec.ts e2e/nombre.spec.ts e2e/pagos.spec.ts
git commit -m "feat(invitacion): abrir el link muestra el viaje y unirse pide tocar el botón (#2)"
```

### Task 3: borrar el viaje desde lo que hay en Storage (#8, #10)

**Files:**
- Create: `supabase/migrations/20261119140000_borrado_de_viaje.sql`
- Modify: `app/viajes/acciones.ts` (`borrarViaje`), `supabase/tests/database/030-archivos.sql`, `e2e/adjuntos.spec.ts`, `e2e/ayudantes.ts`, `lib/supabase/tipos.ts`

**Interfaces:**
- Produces:
  - `public.archivos_de_viaje(p_viaje uuid) returns table (bucket text, nombre text)`: los objetos de `adjuntos` y `portadas` con `name like p_viaje || '/%'`. Error `42501` (`solo_organizador`) si quien llama no organiza.
  - Trigger `before insert on public.viajes`: rechaza el alta con `23505` (`viaje_con_archivos`) si hay objetos bajo `new.id || '/'`.
  - En `e2e/ayudantes.ts`: `adjuntoSinArchivo(viajeId: string, reservaId: string): void`, que con `psql` inserta una fila en `adjuntos` cuya ruta no tiene objeto.

- [ ] **Step 1: tests pgTAP al final de `030-archivos.sql`** (actualizar `plan(N)`)
  - A (organiza) recibe de `archivos_de_viaje(v)` el objeto de `adjuntos` y uno de `portadas` que se suben en el test, y no el de otro viaje suyo.
  - B, unido con el token (leído como postgres), tira `42501` al llamarla.
  - Recrear: A crea `v2`, sube un objeto a `portadas` bajo `v2/`, borra `v2` con un `delete` directo y no puede volver a crear un viaje con id `v2` (`23505`).
  - Adjunto sin objeto: un viaje `v3` con una fila de `adjuntos` sin objeto da 0 filas en `archivos_de_viaje(v3)`, y A lo borra.

- [ ] **Step 2: e2e en `adjuntos.spec.ts`:** en el tramo "borrar el viaje limpia Storage" (línea ~99), antes de eliminar el viaje, `adjuntoSinArchivo(idViaje, <id de la reserva 'Otro'>)`. Se sigue esperando `/` y `objetosEnStorage` en 0.

- [ ] **Step 3: correr y ver que falla**

Run: `pnpm test:db` y `pnpm test:e2e e2e/adjuntos.spec.ts --workers=1`
Expected: FAIL. En pgTAP no existe `archivos_de_viaje`. En e2e el viaje no se borra, porque el remove devuelve menos archivos que filas.

- [ ] **Step 4: escribir la migración y `borrarViaje`**
  - Migración: las dos funciones definer en `privado` (la de listar y la del trigger), el wrapper invoker en `public` y los grants.
  - `borrarViaje(viajeId)`:
    1. Pide `archivos_de_viaje`. Si da error, devuelve 'Solo quien organiza el viaje puede eliminarlo.' Con eso autoriza por `es_organizador`, ya no por `creado_por`.
    2. Por bucket, `storage.from(bucket).remove(rutas)` de a 1.000 rutas, que es el máximo de Storage por pedido.
    3. Vuelve a pedir la lista. Si quedó algo, devuelve el error que ya existe: 'No pudimos eliminar los archivos del viaje. Probá de nuevo.'
    4. Borra el viaje como hoy.
    - Se van la lectura de `adjuntos` y de `portada_ruta`.

- [ ] **Step 5: aplicar y ver que pasa**

Run: `supabase migration up && pnpm tipos && pnpm typecheck && pnpm test:db && pnpm test:e2e e2e/adjuntos.spec.ts e2e/viajes.spec.ts e2e/pagos.spec.ts --workers=1`
Expected: PASS.

- [ ] **Step 6: commit**

```bash
git add supabase/migrations/20261119140000_borrado_de_viaje.sql supabase/tests/database/030-archivos.sql app/viajes/acciones.ts e2e/adjuntos.spec.ts e2e/ayudantes.ts lib/supabase/tipos.ts
git commit -m "fix(viajes): borrar un viaje borra todo lo que tiene en Storage y no se traba (#8, #10)"
```

### Task 4: topes (#9)

**Files:**
- Create: `supabase/migrations/20261119150000_topes.sql`, `supabase/tests/database/140-topes.sql`
- Modify:
  - `supabase/tests/database/030-archivos.sql` (tope de Storage)
  - `lib/reservas/leer.ts`, `lib/reservas/leer.test.ts`
  - `app/viajes/[viajeId]/integrantes/acciones.ts` (`cambiarMiNombre`), `app/viajes/[viajeId]/integrantes/FormularioNombre.tsx`
  - `app/viajes/[viajeId]/reservas/acciones.ts` (`registrarAdjunto`)
  - `e2e/adjuntos.spec.ts`

**Interfaces:**
- Produces: `privado.tope()`, trigger `before insert`, con `tg_argv[0]` = máximo y `tg_argv[1]` = columna uuid por la que se cuenta. Error `54000` (`tope_alcanzado`).

Topes de largo. Para las columnas que aceptan null va `x is null or …`.

| Columna | Tope |
|---|---|
| `reservas.codigo`, `ciudad`, `proveedor`, `grupo`; `viajes.destino`; `adjuntos.nombre` | `char_length <= 200` |
| `adjuntos.tipo_mime` | 100 |
| `gastos.concepto` | 120 |
| `integrantes.nombre` | 60 |
| `reservas.notas`, `reservas.link` | 2000 |
| `adjuntos.ruta`, `viajes.portada_ruta`, `gastos_viaje.ticket_ruta` | 1024 |
| `reservas.detalles`, `reservas.incluye` | `octet_length(x::text) <= 4096` |

Topes de cantidad:

| Tabla | Máximo | Se cuenta por |
|---|---|---|
| `viajes` | 20 | `creado_por` |
| `reservas`, `pagos`, `gastos`, `planes`, `adjuntos`, `integrantes` | 300 | `viaje_id` |
| `gastos_viaje` | 1000 | `viaje_id` |
| `valija`, `equipaje` | 300 | `integrante_id` |

Tope de Storage: `archivos_insert` suma `and privado.bytes_subidos() < 104857600`. `bytes_subidos()` es definer y suma `metadata->>'size'` de `storage.objects` con `owner_id = auth.uid()::text`. En la compu todos los objetos tienen `owner_id` y `size`.

- [ ] **Step 1: tests**
  - `140-topes.sql`:
    - A crea 20 viajes con `generate_series` y el 21 tira `54000`.
    - En un viaje entran 300 reservas y la 301 tira `54000`.
    - En `gastos_viaje` entran 1.000 y el 1.001 tira `54000`.
    - En la valija de A entran 300 y la 301 tira `54000`. B, en el mismo viaje, todavía puede agregar.
    - Tiran `23514`: `reservas.codigo` de 201, `reservas.notas` de 2001, `detalles` de más de 4 KB, `viajes.destino` de 201, `adjuntos.nombre` de 201, `gastos.concepto` de 121, y B cambiándose el nombre a 61 letras.
    - Entran en el tope justo: `codigo` de 200 y `notas` de 2000.
    - Review Focus 1: un usuario con 70 letras antes de la arroba y sin nombre crea un viaje y se une a otro. Queda organizador y integrante, con nombre de 60.
    - Review Focus 2: una reserva con título de 120 letras, `estado = 'reservada'` y precio crea su fila en `gastos`.
  - `030-archivos.sql`: A sube un objeto con `owner_id = A` y `metadata = '{"size": 104857600}'`. El siguiente objeto de A tira `42501`, y el de B, integrante del mismo viaje, entra.
  - `lib/reservas/leer.test.ts` (Review Focus 4): `notas` con 2001 caracteres da `errores.notas === 'Es muy largo: hasta 2000 caracteres.'`. `link` con `https://x.com/` más 2000 letras da el mismo texto en `errores.link`.
  - `e2e/adjuntos.spec.ts` (Review Focus 5): `setInputFiles({ name: 'a'.repeat(210) + '.pdf', mimeType: 'application/pdf', buffer: <voucher.pdf> })` muestra un link cuyo nombre empieza con muchas `a`.

- [ ] **Step 2: correr y ver que falla**

Run: `pnpm test:db` y `pnpm test lib/reservas/leer.test.ts`
Expected: FAIL. Faltan los topes y el error de largo.

La e2e del nombre largo no puede fallar antes de la migración, porque `adjuntos.nombre` todavía no tiene tope. Se corre entre el Step 3 y el Step 4: con la migración y sin el recorte, tiene que FALLAR ('No pudimos guardar el archivo').

- [ ] **Step 3: escribir la migración**
  - Los `check` de la tabla de arriba.
  - `privado.tope()`, definer, `set search_path = ''`:
    - Toma `pg_advisory_xact_lock(hashtextextended(tg_table_name || clave, 0))`, así dos altas a la vez no se pasan juntas.
    - Cuenta con `execute format('select count(*) from public.%I where %I = $1', tg_table_name, tg_argv[1]) using clave`, donde `clave := (to_jsonb(new) ->> tg_argv[1])::uuid`.
    - Si `count >= tg_argv[0]::int`, tira el error.
  - Un `create trigger tope before insert … for each row execute function privado.tope('<máx>', '<columna>')` por tabla.
  - `privado.bytes_subidos()`, y `archivos_insert` con `drop policy` y `create policy`. Comentario `shortcut:`: recorre los objetos de la cuenta en cada subida sin índice por `owner_id`; agregar uno si Storage pasa de unos miles de objetos.
  - `create or replace` de `privado.viaje_creado()` y `privado.unirse_a_viaje(uuid)`, iguales salvo `left(coalesce(…), 60)` en el nombre.

- [ ] **Step 4: los arreglos en la app**
  - `leerReserva`: `notas` de más de 2000 da `errores.notas = 'Es muy largo: hasta 2000 caracteres.'`. Lo mismo para el link, antes de `leerLink`.
  - `cambiarMiNombre` usa `leerNombre` de `lib/nombre.ts`, que ya trae el tope de 60 y el 'Poné tu nombre.', y devuelve su error en `errores.nombre`. El `Campo` de `FormularioNombre` suma `maxLength={60}`.
  - `registrarAdjunto` guarda `nombre: a.nombre.slice(0, 200)`.

- [ ] **Step 5: aplicar y ver que pasa**

Run: `supabase migration up && pnpm tipos && pnpm typecheck && pnpm test && pnpm test:db && pnpm test:e2e e2e/adjuntos.spec.ts e2e/invitacion.spec.ts --workers=1`
Expected: PASS.

Después, una consulta con `psql` local confirma que el objeto que subió la e2e tiene `owner_id` igual al id de su cuenta. Si `owner_id` viniera vacío, el tope de Storage no frenaría nada.

- [ ] **Step 6: commit**

```bash
git add supabase/migrations/20261119150000_topes.sql supabase/tests/database/140-topes.sql supabase/tests/database/030-archivos.sql lib/reservas "app/viajes/[viajeId]/integrantes" "app/viajes/[viajeId]/reservas/acciones.ts" e2e/adjuntos.spec.ts lib/supabase/tipos.ts
git commit -m "feat(db): topes de largo, de cantidad y de Storage por cuenta (#9)"
```

### Task 5: suite completa y publicación

- [ ] **Step 1: suite completa en la compu**

Reiniciar Supabase y correr `pnpm typecheck`, `pnpm test`, `pnpm test:db` y la e2e completa con `--workers=1`.
Expected: todo en verde (antes de esta rama: 241 unitarias y 110 e2e).

- [ ] **Step 2: revisión final de la rama** (executing-plans: un revisor nuevo sobre el diff entero)

- [ ] **Step 3: consulta de solo lectura en la nube**

Usar `POST /v1/projects/ieiuzyeeoxczfecekemj/database/query/read-only`, con la llave de `.env.supabase.local` y sin imprimirla.
- Devuelve solo números:
  - El largo máximo de cada columna con tope.
  - El máximo de filas por grupo de cada tabla con tope.
  - Los bytes máximos por `owner_id`.
- Ningún valor de dato.

Expected: todo por debajo de su tope. Si algo lo pasa, frenar y avisar al dueño.

- [ ] **Step 4: pedirle al dueño que apruebe publicar** (stop)

- [ ] **Step 5: publicar**
  1. `supabase db push --remote --dry-run`. Tiene que listar solo las tres migraciones nuevas. Después, `--remote --yes`.
  2. Verificar en la nube con SQL de solo lectura:
     - Existen `ver_invitacion`, `regenerar_link`, `archivos_de_viaje` y `bytes_subidos`.
     - Ya no está la política `invitaciones_update`.
     - `has_table_privilege('authenticated', 'public.invitaciones', 'update')` da `false`.
     - Están los triggers `tope`.
  3. Merge a `main`, `git push` y Vercel en verde (`gh api repos/martingiando/talon/commits/<sha>/status`).
  - Entre los pasos 1 y 3, "Generá un link nuevo" falla con el código viejo, porque ya no puede hacer `update`. Son unos minutos.

- [ ] **Step 6: prueba del dueño desde el celu.** Abrir Integrantes, "Generá un link nuevo", y abrir el link en otro teléfono: tiene que pedir "Unirme al viaje".
