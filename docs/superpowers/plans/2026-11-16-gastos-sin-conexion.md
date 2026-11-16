# Gastos del día con o sin señal: plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Anotar gastos del día desde Hoy y desde Pagos, con señal o sin ella, con foto del ticket opcional y categoría obligatoria.

**Architecture:**
- Todo gasto nuevo pasa primero por una cola en IndexedDB (`idb-keyval`) y se sube desde el navegador con supabase-js.
- La subida no usa server actions, porque sus ids cambian con cada deploy. Se dispara al anotar, al navegar, al volver la red y al volver a la app.
- Editar y eliminar un gasto ya subido siguen como hoy, con server actions.
- Hoy y Pagos juntan las filas de la base con las de la cola por `id`.

**Tech Stack:** Next 16.4.6 (App Router, server actions), React 19, Supabase (Postgres + Storage + pgTAP), `idb-keyval`, Vitest, Playwright, CSS plano.

**Spec:** `docs/superpowers/specs/2026-11-16-gastos-del-dia-sin-conexion-design.md`, aprobado por el usuario el 2026-11-16. Cada tarea cita su sección (§N de "Cómo funciona"). Si el plan y el spec chocan, manda el spec. Las maquetas están en el tablero https://claude.ai/artifact/Nhgwydv7X8WbaTXaPraUT2, fila "Hoy: gastos del día, con o sin señal", opción C.

## Global Constraints

**Texto y diseño**
- Todo texto que ve el usuario va en castellano rioplatense, con voseo.
- Las frases fijas son exactamente estas:
  - "Se sube cuando haya señal"
  - "No se pudo subir"
  - "Hoy gastaron"
  - "Todavía no anotaron gastos hoy."
  - "Anotá un gasto"
  - "Anotá y seguí"
  - "Anotá el gasto"
  - "Sumá la foto del ticket"
  - "Foto del ticket (opcional)"
  - "Se sube junto con el gasto."
  - "Cambiala"
  - "Sacala"
  - "Gastos de hoy"
  - "Por subir"
  - "Elegí una categoría."
  - "Salí igual"
- Estilos: CSS plano en `app/talon.css`, con los tokens de DESIGN.md (`--ink`, `--ink2`, `--rule`, `--dash`, `--pass`, `--r`, `--font-cond`, `--font-body`, `--t-s`, `--t-m`). Nada de colores sueltos.
- Toda tarea que cambia una pantalla carga la skill `impeccable` y mira el resultado a 390, 768 y 1280px.

**Next y librerías**
- Next 16.4.6: antes de escribir código de Next, leer la guía que corresponda en `node_modules/next/dist/docs/` (AGENTS.md). Si `next dev` vuelve a escribir su bloque en AGENTS.md, no lo saques.
- Única dependencia nueva: `idb-keyval`, con `pnpm add idb-keyval`.

**Base de datos**
- La migración se escribe a mano y se aplica local con `supabase migration up`.
- Nunca `supabase db reset`. Nunca `supabase test db` contra la nube.
- Nada contra la nube hasta la Tarea 8, y ahí solo con el ok del usuario.
- El viaje "Prueba e2e" de la nube no se borra.

**Secretos y procesos**
- Nunca imprimir `CRON_SECRET`, la service role key ni `JWT_SECRET`.
- Nunca matar procesos node en general, ni el proceso ajeno que escucha en `0.0.0.0:3000`.

**e2e**
- Levantar `pnpm dev -H 127.0.0.1 -p 3000` en segundo plano.
- Correr `pnpm test:e2e --workers=1 --project=chromium <spec>`.
- El proyecto `sin-conexion` arma su propio build en `.next-e2e` y lo sirve en el 3100 (`playwright.config.ts`).
- Al terminar, apagar solo el PID que levantaste.

**Rama y commits**
- Se trabaja en la rama `gastos-sin-conexion`.
- Commits con mensaje en castellano, terminados con:
  ```
  Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
  Claude-Session: https://claude.ai/code/session_01UEXEjKXgqihsUs1RaSWKut
  ```
- Nada de push hasta la Tarea 8: un push a `main` publica en producción.

## Review Focus

1. **Respuesta perdida:** el insert llega a la base pero la respuesta no, y se reintenta. No queda repetido, y lo editado en el teléfono entre medio no se pierde. Test unit de `subirUno` en la Tarea 2: 23505 → `actualizar`.
2. **El mismo gasto se sube dos veces a la vez:** dos disparos, o dos pestañas. Termina en un solo gasto. Test unit en la Tarea 2: `subirUno` dos veces seguidas da `subido` las dos, y el doble toque en "Anotá el gasto" de la Tarea 3 deja una sola fila.
3. **Entre las 23 y la medianoche en Orlando:** el día de la hoja es el del teléfono, no el de Buenos Aires. Test e2e en la Tarea 4, con el reloj en 2027-09-14 23:30 de Nueva York.
4. **Un rechazo para siempre:** por ejemplo, a quien anotó lo sacaron del viaje. La fila dice "No se pudo subir" con el motivo, no se reintenta sola y se puede eliminar. Test unit de `motivoDe` y `subirUno` en la Tarea 2.
5. **Una foto grande de la cámara del iPhone** (12 MB, HEIC) se achica antes de subirse, o falla con un error claro. Solo se puede probar a mano en el iPhone: paso de la Tarea 7.

---

### Task 1: La columna de la foto (§1)

**Files:**
- Create: `supabase/migrations/20261116130000_ticket_gasto_viaje.sql`
- Create: `supabase/tests/database/100-ticket-gasto-viaje.sql`
- Modify: `lib/supabase/tipos.ts` (con `pnpm tipos`)

**Interfaces:**
- Produces: `gastos_viaje.ticket_ruta text null`. `GastoViajeRow['ticket_ruta']: string | null` en `lib/supabase/filas.ts`, que sale solo del tipo regenerado.

- [ ] **Step 1: Escribir el pgTAP**, siguiendo `080-gastos-viaje.sql`, con `plan(3)`:
  - `lives_ok`: un insert con `ticket_ruta = '<v>/gastos/<g>/<f>.jpg'`.
  - `throws_ok`: un insert con `ticket_ruta = '<w>/gastos/<g>/<f>.jpg'`, que es otro viaje, da `'23514'`.
  - `lives_ok`: un update que pone `ticket_ruta = null`.
- [ ] **Step 2: Correr `pnpm test:db`.** Esperado: FAIL, column "ticket_ruta" does not exist.
- [ ] **Step 3: Escribir la migración:**
  ```sql
  alter table public.gastos_viaje add column ticket_ruta text
    check (ticket_ruta like viaje_id::text || '/gastos/%');
  ```
- [ ] **Step 4: Aplicarla y regenerar los tipos.** Correr `supabase migration up` y `pnpm tipos`. Con `git diff lib/supabase/tipos.ts` revisar que solo cambie `ticket_ruta` en Row, Insert y Update.
- [ ] **Step 5: Verificar.** `pnpm test:db` y `pnpm typecheck` en verde.
- [ ] **Step 6: Commit** "feat(gastos): la columna de la foto del ticket".

### Task 2: Lógica pura y la cola en el teléfono (§2)

**Files:**
- Modify: `lib/gastosViaje.ts`, `lib/gastosViaje.test.ts`
- Create: `lib/colaGastos.ts`, `lib/colaGastos.test.ts`
- Create: `components/SubirGastos.tsx`
- Modify: `app/layout.tsx` (monta `<SubirGastos />` junto a `<Guardado />`)
- Modify: `package.json` (`idb-keyval`)

**Interfaces:**
- Consumes: `GastoViajeRow` con `ticket_ruta` (Tarea 1).
- Produces, en `lib/gastosViaje.ts`:
  - `leerGastoViaje(form, monedaViaje): ResultadoFormulario<FilaGasto>`.
    - `type FilaGasto = { id: string; dia: string; concepto: string; monto_cents: number; moneda: string; pagado_por: string | null; categoria: CategoriaGastoViaje }`. La categoría ya no puede ser null.
  - `rutaTicket(viajeId: string, gastoId: string, fotoId: string): string`. Devuelve `${viajeId}/gastos/${gastoId}/${fotoId}.jpg`.
  - `type Pendiente = { id: string; usuarioId: string; viajeId: string; fila: FilaGasto & { ticket_ruta: string | null }; foto: Blob | null; error: string | null; subidoEn: number | null; creadoEn: number }`.
  - `type GastoVista = GastoViajeRow & { estado: 'subido' | 'pendiente' | 'error'; error: string | null }`.
  - `juntarGastos(filas: GastoViajeRow[], pendientes: Pendiente[]): GastoVista[]`:
    - Si una fila está en la base, gana la de la base.
    - Una entrada con `subidoEn` cuenta como `'subido'`, `error` como `'error'` y el resto como `'pendiente'`.
    - Una entrada de la cola lleva `creado_en = new Date(creadoEn).toISOString()`.
  - `armarGastosViaje(filas: GastoVista[], integrantes: Pick<IntegranteRow, 'id' | 'nombre'>[], yo, monedaViaje)`. Cada ítem suma `estado`, `error` y `ticket: boolean`.
  - `armarGastosHoy(filas: GastoVista[], integrantes, yo, hoy: string, monedaViaje)` devuelve `{ dia: ReturnType<typeof armarGastosViaje>; porSubir: ItemPorSubir[] }`.
    - `dia` es `armarGastosViaje` de las filas con `dia === hoy`.
    - `porSubir` son las filas de otros días con estado distinto de `'subido'`, del día más viejo al más nuevo, y dentro de un día por `creado_en`.
    - `type ItemPorSubir = { id; dia; concepto; montoCents; moneda; quien; estado: 'pendiente' | 'error'; error: string | null; ticket: boolean }`.
- Produces, en `lib/colaGastos.ts`:
  - `EVENTO_COLA = 'talon-gastos'`. Se dispara en `window` cada vez que la cola cambia.
  - Funciones de la cola, guardada en `createStore('talon', 'gastos')`, que se crea al primer uso y no al importar:
    - `guardarPendiente(p: Pendiente): Promise<void>`
    - `leerPendientes(): Promise<Pendiente[]>`
    - `quitarPendiente(id: string): Promise<void>`
    - `borrarPendientesDe(usuarioId: string): Promise<void>`
  - `type ApiSubida`, con estos métodos:
    - `subirFoto(ruta: string, foto: Blob): Promise<{ error: { statusCode?: string; message: string } | null }>`
    - `insertar(fila: Pendiente['fila'] & { viaje_id: string }): Promise<{ error: { code?: string; message: string } | null }>`
    - `actualizar(fila: Pendiente['fila'] & { viaje_id: string }): Promise<{ error: { code?: string; message: string } | null }>`
  - `subirUno(p: Pendiente, api: ApiSubida): Promise<{ tipo: 'subido' } | { tipo: 'reintentar' } | { tipo: 'rechazado'; motivo: string }>`
  - `motivoDe(e: { code?: string; statusCode?: string; message: string }): string | null`. Devuelve `null` si el error es pasajero.
  - `limpiarSubidos(ps: Pendiente[], copiaEn: number | null): string[]`. Devuelve los ids con `subidoEn !== null && copiaEn !== null && copiaEn > subidoEn`.
  - `subirPendientes(usuarioId: string): Promise<boolean>`. Devuelve `true` si subió al menos uno.
- Produces, en `components/SubirGastos.tsx`:
  - `usePendientes(viajeId: string, usuarioId: string): Pendiente[] | null`. Devuelve `null` mientras lee, y lee de nuevo con cada `EVENTO_COLA`.
  - `SubirGastos(): null`.

- [ ] **Step 1: Tests de `lib/gastosViaje.test.ts`:**
  - Sin `categoria`, `leerGastoViaje` da `errores.categoria === 'Elegí una categoría.'`. Con `categoria=toString` da `'Elegí una categoría de la lista.'`, el pendiente de `in` en `docs/pendientes.md` que se resuelve con `Object.hasOwn`.
  - `juntarGastos`:
    - con la misma fila en la base y en la cola, queda una sola, `'subido'`, con los datos de la base;
    - una entrada con `error: 'Quien pagó ya no está en el viaje.'` queda `estado 'error'`.
  - `armarGastosHoy`, con `hoy = '2027-09-14'`:
    - entradas del 14 (subida y pendiente), del 13 (pendiente) y del 12 (pendiente);
    - `dia.totales` suma solo las del 14;
    - `porSubir` va `[12, 13]`;
    - una del 13 ya subida no está en `porSubir`.
  - Un ítem con `ticket_ruta` lleva `ticket: true`.
- [ ] **Step 2: Tests de `lib/colaGastos.test.ts`, con una `ApiSubida` falsa que anota las llamadas:**
  - Con foto:
    - llama a `subirFoto(ruta, foto)` y después a `insertar`;
    - devuelve `{ tipo: 'subido' }`;
    - `subirFoto` con `{ statusCode: '409', message: 'The resource already exists' }` sigue con `insertar` y da `'subido'`.
  - `insertar` con `{ code: '23505' }` llama a `actualizar` con la misma fila y da `'subido'` (Review Focus 1).
  - Correr `subirUno` dos veces seguidas con la misma entrada, contra una api que la segunda vez contesta 23505 en `insertar` y 409 en `subirFoto`, da `'subido'` las dos (Review Focus 2).
  - `insertar` con `{ message: 'TypeError: Failed to fetch' }`, sin `code`, da `'reintentar'`.
  - `motivoDe` (Review Focus 4):
    - `{ code: '42501' }` y `{ statusCode: '403' }` → `'Ya no tenés permiso en este viaje.'`
    - `{ code: '23503' }` → `'Quien pagó ya no está en el viaje.'`
    - `{ code: '23514' }` y `{ code: '22P02' }` → `'Algún dato no es válido. Revisalo.'`
    - `{ statusCode: '413' }` → `'La foto es muy pesada.'`
    - `{ code: 'PGRST301' }` y sin código → `null`.
  - `limpiarSubidos`: con `copiaEn` 200 y `subidoEn` 100 se quita. Con `subidoEn` 300 o `copiaEn` null, no.
- [ ] **Step 3: Correr `pnpm test`.** Esperado: FAIL, porque faltan las funciones nuevas.
- [ ] **Step 4: Implementar en `lib/gastosViaje.ts`.** `pnpm add idb-keyval`.
  - La categoría pasa a ser obligatoria y se valida con `Object.hasOwn(CATEGORIAS_VIAJE, cat)`.
  - `pagos/page.tsx` pasa a llamar a `armarGastosViaje(juntarGastos(gastosViaje ?? [], []), …)` para que compile con el tipo nuevo. En la Tarea 3, Pagos lo llama del lado del cliente.
- [ ] **Step 5: Implementar `lib/colaGastos.ts`:**
  - **`subirUno`:**
    1. foto (409, o "already exists", cuenta como subida);
    2. `insertar`;
    3. con 23505, `actualizar`.
    - Cualquier error se clasifica con `motivoDe`: `null` → `'reintentar'`, texto → `'rechazado'`.
  - **`subirPendientes`:**
    - Corre dentro de `navigator.locks.request('talon-subir-gastos', { ifAvailable: true }, …)`. Si el candado está tomado, no hace nada. Sin `navigator.locks`, usa una promesa del módulo.
    - Toma las entradas de `usuarioId` con `subidoEn === null && error === null`.
    - La `ApiSubida` real usa `crearClienteNavegador()`, con `import()` diferido como en `SubirArchivo`:
      - foto: `storage.from('adjuntos').upload(ruta, foto, { contentType: foto.type })`;
      - `insertar`: `from('gastos_viaje').insert(...)`;
      - `actualizar`: `.update(...).eq('id', ...)`.
    - Con `'subido'` guarda `{ ...p, foto: null, subidoEn: Date.now() }`. Con `'rechazado'` guarda `{ ...p, error: motivo }`. Con `'reintentar'` corta la vuelta.
    - Al final quita lo que diga `limpiarSubidos(ps, registro?.en ?? null)`, con el registro de `CLAVE_REGISTRO`.
- [ ] **Step 6: Implementar `components/SubirGastos.tsx`:**
  - Corre `subirPendientes` al montar, con cada `pathname`, con `online`, con `visibilitychange` cuando la página queda visible y con `EVENTO_COLA`.
  - El usuario sale de `crearClienteNavegador().auth.getSession()`. Sin sesión o sin red, no hace nada.
  - Si subió algo, llama a `router.refresh()` y a `void guardarViaje()` (sin el freno de 10 minutos), para que la copia de Hoy tenga el gasto (§2, punto 3).
  - Montarlo en `app/layout.tsx`.
- [ ] **Step 7: Verificar.** `pnpm test` y `pnpm typecheck` en verde.
- [ ] **Step 8: Commit** "feat(gastos): la cola en el teléfono y la subida".

### Task 3: La hoja y Pagos (§3, §5)

**Files:**
- Create: `lib/imagen.ts`. Se lleva `achicar(file: File): Promise<File>` desde `components/SubirArchivo.tsx`, sin cambios, y `SubirArchivo` lo importa.
- Create: `components/FilaGasto.tsx`
- Modify: `components/HojaGastoViaje.tsx`, `app/viajes/[viajeId]/pagos/GastosViaje.tsx`, `app/viajes/[viajeId]/pagos/page.tsx`, `app/viajes/[viajeId]/pagos/acciones.ts`, `app/talon.css`
- Test: `e2e/pagos.spec.ts`

**Interfaces:**
- Consumes: todo lo de la Tarea 2.
- Produces:
  - `FilaGasto({ g, onAbrir, puedeAbrir }: { g: { concepto: string; montoCents: number; moneda: string; quien: string; estado: GastoVista['estado']; error: string | null; ticket: boolean; dia?: string }; onAbrir: (ev: React.MouseEvent<HTMLElement>) => void; puedeAbrir: boolean })`.
    - Devuelve el `<li>` de `ul.hist`: "**Top Golf** · USD 120,00 · Vos".
    - Con `dia`, el día va adelante con `diaCorto` y un " · ".
    - El ícono del ticket es `role="img"`, con `aria-label="con foto del ticket"`.
    - Pendiente: `li.prog`, con "Se sube cuando haya señal" en un `span` de bloque.
    - Error: `li.prog.falla`, con "No se pudo subir: {motivo}".
    - Si `puedeAbrir` es false, el contenido va en un `span.pay` y no en un botón.
  - `HojaGastoViaje` suma las props `usuarioId: string` y `pendiente?: Pendiente`. `gasto` y `pendiente` no van juntos.

- [ ] **Step 1: e2e en `e2e/pagos.spec.ts`.** Test nuevo, 'la categoría es obligatoria, la foto del ticket y Anotá y seguí':
  - Anotar "Top Golf", 120, día 2027-09-11, sin categoría → "Elegí una categoría.".
  - Elegir Salidas y `setInputFiles('e2e/fixtures/portada.png')` en `getByLabel('Sumá la foto del ticket')`. Se ve "Se sube junto con el gasto.".
  - "Anotá y seguí":
    - `getByRole('status')` dice "Anotado: Top Golf, USD 120,00.";
    - "Qué fue" queda vacío y con el foco;
    - "Día" sigue en 11/09/2027.
  - Anotar "The Cheesecake Factory", 90, Comida, con "Anotá el gasto": la hoja se cierra y aparece la cinta "Gasto anotado: The Cheesecake Factory, USD 90,00.".
  - La fila de Top Golf tiene `getByRole('img', { name: 'con foto del ticket' })`, y `objetosEnStorage(viajeId + '/')` da 1.
  - Abrir Top Golf: se ve la miniatura. "Sacala", y después "Guardá los cambios": el ícono ya no está y `objetosEnStorage` da 0.
  - Doble toque (`dblclick`) en "Anotá el gasto" con un gasto nuevo: queda una sola fila (Review Focus 2).
  - El test existente 'anotar, editar y borrar un gasto del viaje' tiene que seguir pasando sin cambios.
- [ ] **Step 2: Correr el spec.** Esperado: FAIL, porque no existe "Sumá la foto del ticket".
- [ ] **Step 3: `HojaGastoViaje`**, según §3 y el tablero "La hoja, igual en las tres":
  - **Día por defecto:** `hoyDispositivo()` si cae dentro del viaje. Si no, vacío.
  - **Anotar:** `leerGastoViaje` en el cliente, y el primer error en `.err`, como hoy.
    - Foto: `achicar`, después `revisarArchivo(foto, 'adjunto')`.
    - Arma el `Pendiente`, con `fotoId = nuevoId()` y `ticket_ruta = rutaTicket(...)`, y llama a `guardarPendiente`.
    - El botón queda deshabilitado mientras guarda.
    - "Anotá el gasto" cierra la hoja y avisa con la cinta. Sin `navigator.onLine`, la cinta suma " Se sube cuando haya señal.".
      - Deshacer: si la entrada sigue con `subidoEn === null`, `quitarPendiente`. Si no, `borrarGastoViaje`.
    - "Anotá y seguí" deja la hoja abierta:
      - `id` nuevo;
      - conserva Día, Moneda y Pagó;
      - limpia Qué fue, Monto, Categoría y Foto;
      - foco en Qué fue;
      - muestra `<p role="status">Anotado: {concepto}, {formatMonto}.</p>`.
  - **Editar un pendiente:** la misma hoja, sin "Anotá y seguí".
    - "Guardá los cambios" valida y guarda la entrada con `error: null`.
    - "Eliminá el gasto" llama a `quitarPendiente`.
    - Funciona con o sin red.
  - **Editar un gasto subido:** usa `editarGastoViaje`, como hoy.
    - **Ver la foto:** la miniatura sale de `createSignedUrl(ruta, 600)`. Tocarla alterna `.mini.grande`, a todo el ancho.
    - **Cambiala:** sube la foto nueva a `rutaTicket(viajeId, gasto.id, nuevoId())` y manda `ticket_ruta` en el form.
    - **Sacala:** manda `ticket_ruta` vacío.
  - **El pie:** con tres botones lleva `.foot.tres`. En el celular, Cancelar y "Anotá y seguí" van arriba y el sólido abajo, a todo el ancho. Desde 768px van en una fila.
  - **La foto:**
    - Sin foto: un `label.btn` con un `input type=file accept="image/*"`, sin `capture`, oculto con `.vh`, con el texto "Sumá la foto del ticket".
    - Con foto: `.foto`, con la miniatura (`URL.createObjectURL` si es local), "Se sube junto con el gasto." y los botones-enlace "Cambiala" y "Sacala".
- [ ] **Step 4: `acciones.ts`:**
  - `editarGastoViaje`: si el form trae `ticket_ruta`, acepta `''` (null) o una ruta que empiece con `${viajeId}/gastos/${gastoId}/`. Si no cumple, error "No pudimos guardar los cambios. Probá de nuevo.". Después del update, si la ruta vieja era otra, `storage.from('adjuntos').remove([vieja])`.
  - `restaurarGastoViaje`: copia también `ticket_ruta`.
  - `anotarGastoViaje` ya no se usa: se borra.
- [ ] **Step 5: Pagos.**
  - `pagos/page.tsx` pasa a `GastosViaje` las filas crudas, `usuarioId` (de `usuarioActual()`), `yo`, `quienes` y la moneda.
  - `GastosViaje` arma la vista en el cliente: `armarGastosViaje(juntarGastos(filas, usePendientes(viajeId, usuarioId) ?? []), ...)`.
  - Cada renglón es un `FilaGasto`, con `puedeAbrir = useEnLinea() || g.estado !== 'subido'`.
- [ ] **Step 6: CSS en `talon.css`:**
  - `.pay .sin`, para la línea de abajo (15px, `--ink2`);
  - `.hist li.prog.falla{border-color:var(--ink)}`;
  - `.pay .tk`;
  - `.foto` y `.mini`, de 56×72 con `object-fit:cover`, y `.mini.grande`;
  - `.foot.tres`.
  - Valores del tablero "La hoja".
- [ ] **Step 7: Verificar.** Correr el spec, `pnpm test` y `pnpm typecheck`. Mirar la hoja a 390 y 1280.
- [ ] **Step 8: Commit** "feat(gastos): foto del ticket, categoría obligatoria y Anotá y seguí".

### Task 4: Hoy (§4, §6)

**Files:**
- Modify: `app/viajes/[viajeId]/hoy/page.tsx`, `app/viajes/[viajeId]/hoy/Hoy.tsx`, `components/SinRed.tsx`, `app/talon.css`
- Test: `e2e/sin-conexion.spec.ts`

**Interfaces:**
- Consumes: `armarGastosHoy`, `juntarGastos`, `usePendientes`, `FilaGasto`, `HojaGastoViaje`.
- Produces: `AvisoSinRed({ armadoEn, final }: { armadoEn: number; final?: string })`. El valor por defecto de `final` es "Para cargar o cambiar algo, necesitás conexión.".

- [ ] **Step 1: e2e en `e2e/sin-conexion.spec.ts`.** Test nuevo, 'anotar sin conexión: Gastos de hoy, Por subir y se sube al volver', con `viajeConRiu` (reloj el 14/9 a las 10:00):
  - Guardar la copia como en el test de arriba. `setOffline(true)` y recargar `${viaje}/hoy`.
  - Se ve el aviso: "Los gastos que anotes se suben cuando vuelva la señal.".
  - En el pase del día dice "Todavía no anotaron gastos hoy.". Tocar "Anotá un gasto".
  - Anotar "Top Golf" 120 Salidas con "Anotá y seguí". Cambiar el Día a 2027-09-13. Anotar "The Cheesecake Factory" 90 Comida con "Anotá el gasto": la cinta contiene "Se sube cuando haya señal.".
  - "Hoy gastaron" muestra USD 120,00. En "Gastos de hoy", Top Golf dice "Se sube cuando haya señal".
  - La región "Por subir" tiene "lun 13 de sep · The Cheesecake Factory".
  - Recargar sin red: las dos siguen ahí.
  - Tocar la de "Por subir": abre la hoja con "The Cheesecake Factory". Cerrarla.
  - `setOffline(false)`: "Se sube cuando haya señal" desaparece, "Por subir" no está, y en `${viaje}/pagos` están las dos filas.
  - Review Focus 3: `page.clock.setFixedTime(new Date('2027-09-14T23:30:00-04:00'))`, recargar Hoy y abrir la hoja. "Día" muestra 14/09/2027.
- [ ] **Step 2: Correr `pnpm test:e2e --workers=1 --project=sin-conexion`.** Esperado: FAIL.
- [ ] **Step 3: `hoy/page.tsx`** suma `gastos_viaje`, `integrantes` y `usuarioActual()`, y calcula `yo` y `quienes` como en `pagos/page.tsx`. Le pasa a `Hoy` las props `gastos`, `quienes`, `yo`, `moneda` y `usuarioId`. A `AvisoSinRed` le pasa `final="Los gastos que anotes se suben cuando vuelva la señal."`.
- [ ] **Step 4: `Hoy.tsx`**, según §4 y el tablero C:
  - `Hoy` tiene el estado de la hoja y llama a `armarGastosHoy(juntarGastos(gastos, pendientes), …, hoy, moneda)`.
  - **El pase del día** suma `.dia-gasto` debajo del `.main`:
    - a la izquierda, "Hoy gastaron" (`.lbl`) y un `<b>` por moneda, o "Todavía no anotaron gastos hoy." (`.mute`);
    - a la derecha, el botón sólido "Anotá un gasto". No lleva `.solo-red`.
  - **"Gastos de hoy"** va al pie, después de "Esta noche":
    - una sección con su `.sec`, un pase con `ul.hist` de `FilaGasto` y, abajo, el desglose `.mute` "Salidas USD 120,00 · Comida USD 90,00";
    - solo si hay gastos ese día.
  - **"Por subir":** una sección `aria-labelledby` con el mismo pase y `FilaGasto` con `dia`, solo si `porSubir.length`.
  - En `.cols`, las dos secciones van en la columna de "Esta noche" desde 768px. El último día, sin noche, van al pie de lo del día.
  - Cada `FilaGasto` lleva `puedeAbrir = !sinRed || g.estado !== 'subido'`.
- [ ] **Step 5: `SinRed.tsx`:** la última frase del aviso sale de `final`.
- [ ] **Step 6: CSS.** `.dia-gasto`: `grid-column:1/-1`, flex y `space-between`, `border-top:1px dashed var(--rule)`, `padding:10px 16px 14px`. El monto en `700 var(--t-m)` con `--font-body`.
- [ ] **Step 7: Verificar.** Correr el spec, `pnpm test:e2e --workers=1 --project=chromium e2e/hoy.spec.ts` y `pnpm typecheck`. Mirar Hoy a 390, 768 y 1280 contra los tableros C y "C en la compu".
- [ ] **Step 8: Commit** "feat(hoy): gastos del día en el pase, Gastos de hoy y Por subir".

### Task 5: Salir con gastos sin subir (§7)

**Files:**
- Modify: `components/Salir.tsx`
- Test: `e2e/pagos.spec.ts`

**Interfaces:**
- Consumes: `subirPendientes`, `leerPendientes` y `borrarPendientesDe` (Tarea 2), y `borrarGuardado` (existe).

- [ ] **Step 1: e2e en `e2e/pagos.spec.ts`.** Test nuevo, 'Salí de tu cuenta con gastos sin subir pregunta antes':
  - Con `context.route('**/rest/v1/gastos_viaje*', (r) => r.request().method() === 'POST' ? r.abort() : r.continue())`, anotar un gasto en Pagos.
  - Ir a `/` y tocar "Salí de tu cuenta". El diálogo dice "Tenés 1 gasto que todavía no se subió. Si salís, se pierde.".
  - "Cancelar": sigue en `/`.
  - Tocar de nuevo y elegir "Salí igual": va a `/login`.
  - `page.evaluate` sobre `indexedDB.open('talon')` cuenta 0 en `gastos`.
- [ ] **Step 2: Correr el spec.** Esperado: FAIL.
- [ ] **Step 3: Implementar en `Salir.tsx`:**
  1. Al enviar, toma el usuario de `getSession()` y corre `await subirPendientes(id)`.
  2. Cuenta las entradas de ese usuario con `subidoEn === null`.
  3. Si hay, abre un `<dialog className="sheet">`, armado como `Confirmar`, con estos textos:
     - "Tenés {n} gastos que todavía no se subieron. Si salís, se pierden."
     - "Tenés 1 gasto que todavía no se subió. Si salís, se pierde."
  4. "Salí igual" corre `borrarPendientesDe(id)`, `borrarGuardado()` y `form.submit()`. Sin pendientes, sigue como hoy.
- [ ] **Step 4: Verificar.** El spec y `pnpm typecheck` en verde.
- [ ] **Step 5: Commit** "feat(gastos): avisar antes de salir con gastos sin subir".

### Task 6: Documentación (§8)

**Files:** `DESIGN.md`, `docs/superpowers/specs/2026-11-13-travelapp-fase1-design.md`, `docs/pendientes.md`

- [ ] **Step 1: DESIGN.md.**
  - **Hoy:** el pase del día con "Hoy gastaron" y "Anotá un gasto", y las secciones "Gastos de hoy" y "Por subir", en el orden y con las columnas de la Tarea 4.
  - **Gastos del viaje:**
    - la hoja: la categoría obligatoria, la foto del ticket, "Anotá y seguí" y el pie `.tres`;
    - los renglones pendiente y con error;
    - el ícono del ticket.
  - **Sin conexión:** el aviso de Hoy y que "Anotá un gasto" queda visible sin red.
  - **Chips:** "Categoría" ya no es opcional.
- [ ] **Step 2: El §9 del spec de la Fase 1** anota que "gastos del día con foto del ticket" y "anotar gastos del día sin conexión" se trajeron al MVP el 2026-11-16.
- [ ] **Step 3: `docs/pendientes.md`.**
  - Sacar el renglón de la categoría validada con `in`.
  - Sumar este `shortcut`: al eliminar un gasto con foto, el archivo queda en Storage para que Deshacer lo recupere. Limpiarlo si molesta.
- [ ] **Step 4: Commit** "docs: gastos del día con o sin señal".

### Task 7: Pasada completa y prueba en el iPhone

**Files:**
- Modify: `docs/red-local.md`, con la lista de la prueba a mano.

- [ ] **Step 1: Correr todo.** `pnpm test`, `pnpm typecheck`, `pnpm test:db` (local) y `pnpm test:e2e --workers=1`, con los tres proyectos. Todo verde. Si algo falla, se arregla antes de seguir.
- [ ] **Step 2: Sumar a `docs/red-local.md`** la prueba en el iPhone (Review Focus 5):
  1. en modo avión, anotar un gasto con una foto sacada con la cámara;
  2. anotar otro con el día de ayer;
  3. cerrar la app;
  4. abrirla con señal y ver que los dos se subieron y que la foto se ve en la hoja;
  5. revisar que se vean en el teléfono de Chiara.

  Hace falta un viaje con hoy dentro de sus fechas: proponerle uno al usuario y borrarlo solo con su permiso.
- [ ] **Step 3: Commit** "docs: prueba en el iPhone de los gastos sin señal".

### Task 8: Publicar (solo con el ok del usuario)

- [ ] **Step 1: Pedir el ok del usuario** para subir la migración y publicar.
- [ ] **Step 2: Revisar la sesión de la CLI.** `supabase orgs list` tiene que mostrar "Talón". Si no, pedirle al usuario que corra `supabase login` en una terminal propia.
- [ ] **Step 3: Subir la migración.** `supabase db push --remote --dry-run`: esperado, solo `20261116130000_ticket_gasto_viaje.sql`. Después, `supabase db push --remote --yes`.
- [ ] **Step 4: Publicar.** Merge de `gastos-sin-conexion` a `main` y push. Vercel publica. Abrir https://talon-sigma.vercel.app, anotar un gasto con foto en un viaje propio y eliminarlo.
