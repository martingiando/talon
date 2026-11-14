# Correcciones antes del Plan 3: plan de implementación

> **Para agentes:** SUB-SKILL REQUERIDA: usar superpowers:subagent-driven-development (recomendado) o superpowers:executing-plans para implementar este plan tarea por tarea. Los pasos usan casillas (`- [ ]`) para el seguimiento.

**Objetivo:** que cargar el viaje real desde el iPhone sea más fácil que el Excel. Se arregla la hora en iOS, se separan fecha y hora, el transporte pasa a ida o ida y vuelta, se elige "cómo se paga" al reservar, aparecen los cobros programados, los extras con concepto y la lista de pagos plegada, "Sacá" pasa a "Borrá", y Pagos suma los gastos del viaje.

**Arquitectura:**
- **Esquema:**
  - Pocas columnas nuevas: `reservas.sin_precio`, `gastos.en_alojamiento`, y `pagos.concepto`, `pagos.extra` y `pagos.programado`.
  - Una tabla nueva, `gastos_viaje`.
  - El check de rango de `reservas`, reescrito.
- **Reservar y cobrar es atómico** con una función de la base, `public.reservar(...)`. Pone la reserva en `reservada` (el trigger existente crea el gasto) y aplica "cómo se paga" en la misma transacción.
- **Las cuentas de plata pasan a código compartido** en `lib/plata.ts`: lo pagado no cuenta los cobros programados futuros, y el total suma los extras. Las usan Pagos, el Resumen, el detalle y la lista de Reservas.

**Tecnologías:** Next 16.4.6 (App Router, Server Actions), React 19, `react-aria-components` 1.22, Supabase local (Postgres 17, pgTAP), Vitest 5 y Playwright 1.65, con un proyecto WebKit nuevo.

**Spec:** `docs/superpowers/specs/2026-11-14-correcciones-design.md`. Quien ejecuta lee el spec y este plan.

## Restricciones globales

- **Next 16.4.6:** antes de escribir código, leer la guía que toca en `node_modules/next/dist/docs/` (lo pide AGENTS.md).
- **Pantallas:** DESIGN.md manda. Antes de tocar UI, leer DESIGN.md y `C:\Users\User\.claude\skills\impeccable\reference\craft-floor.md` (pedido del usuario: usar la skill de diseño). CSS plano en `app/talon.css` con los tokens de `:root`, sin Tailwind, y cada sección nueva con su comentario `/* … */`.
  - Áreas tocables de 44px como mínimo, y campos de 48px.
  - El cuerpo no baja de 16px: 15px queda para datos secundarios y 13px solo para rótulos.
  - Foco: contorno de tinta de 2px, separado 2px.
  - Respetar `prefers-reduced-motion`.
  - Mayúsculas sostenidas solo en títulos de sección, pestañas, el mes del calendario y el wordmark.
- **Textos:** voseo en imperativo ("Anotá un gasto", "Borrá el gasto", "Reservá"). Fechas naturales con `diaCorto`/`fechaNatural` de `lib/fechas.ts`. Montos siempre con moneda y con `formatMonto`.
- **Mismos patrones que ya existen:**
  - Las hojas copian `components/HojaPago.tsx`: `dialog.sheet`, un cuerpo que se monta al abrir, Cancelar / Borrá / botón sólido, y el foco vuelve a quien la abrió.
  - Los avisos usan `components/Aviso.tsx`, con Deshacer.
  - Los chips son `label.chip` con un radio adentro.
  - Las fechas usan `CampoFecha`/`CampoRango` (`components/Fecha.tsx`) y las horas, `CampoHora` (`components/Hora.tsx`).
  - Los ids generados en el cliente salen de `nuevoId()` (`lib/id.ts`). Un `23505` con el mismo id cuenta como guardado.
- **Datos:**
  - Las Server Actions usan `crearClienteServidor()`: decide RLS. Nunca la `service_role`.
  - Las migraciones se crean con `supabase migration new <nombre>`, se escriben a mano y hacen `revoke all … from anon, authenticated` antes de sus grants.
  - Se aplican con `supabase migration up`. **Nunca `supabase db reset` ni `db diff -f`**: la base local tiene el viaje real.
  - Después de cada migración: `pnpm tipos`.
- **Horas:** locales y sin zona horaria. En `reservas`, `00:00` es "sin hora". En la app, las horas van como `'HH:MM'` y los días como `'YYYY-MM-DD'`.
- **Procesos:**
  - **Nunca correr `pnpm build`:** reescribe lo que sirve el server de la red local.
  - **Nunca matar procesos node** en general, solo un PID puntual.
  - **Para los e2e,** quien coordina levanta `pnpm dev -H 127.0.0.1 -p 3000` y lo apaga al final. Si `http://localhost:3000` no responde, reportar NEEDS_CONTEXT.
- **Comandos:**
  - Unit: `pnpm test`.
  - Typecheck: `pnpm typecheck`.
  - pgTAP: `pnpm test:db`.
  - e2e: `pnpm test:e2e <spec> --workers=1`.
- **Librerías:** si una librería conocida resuelve bien algo no trivial, se usa antes que código propio (pedido del usuario).
- **Commits:** en la rama `correcciones`. Cada commit termina con:
  ```
  Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
  Claude-Session: https://claude.ai/code/session_01UEXEjJcG9X69MfsF8oEiAw
  ```

## Qué mirar en la revisión

1. **Reservas ya guardadas que se editan sin tocar nada:** un alojamiento con 00:00, un vuelo de 2 tramos que es una conexión, un paquete con incluidas. Se guardan iguales. Lo fijan un test de `leerReserva` en Task 2 y uno de `sentidoDe` en Task 4.
2. **Cobro programado con fecha igual a hoy:** cuenta como pagado hoy, no mañana. Lo fija un test de `pagadoDe` en Task 7.
3. **Borrar un pago extra o desmarcarle "extra":** el total vuelve al de antes y el talón no muestra pagado de más. Lo fija un test de `armarPagos` en Task 7.
4. **"Reservá" con cobro que falla a mitad de camino:** la opción sigue siendo opción y las otras del grupo siguen como estaban. Lo fija el pgTAP de Task 5 (un `pago_id` repetido hace fallar el insert del pago).
5. **"Todavía no tiene precio" marcado y un precio escrito a la vez:** gana la casilla y el precio se ignora. Lo fija un test de `leerReserva` en Task 6.

---

### Task 1: La hora y la fecha en el iPhone

**Archivos:**
- Modificar: `components/Fecha.tsx` (`tocarAbre`, `alSalir`), `components/Hora.tsx` (onBlur)
- Modificar: `playwright.config.ts`
- Crear: `e2e/iphone.spec.ts`

**Interfaces:**
- Produce: el proyecto Playwright `iphone`, que corre solo `e2e/iphone.spec.ts`. El proyecto `chromium` lo ignora.

- [ ] **Paso 1: Proyecto WebKit.** En `playwright.config.ts`:
  - Agregar `{ name: 'iphone', use: { ...devices['iPhone 13'] }, testMatch: /iphone\.spec\.ts/ }`.
  - En `chromium`, poner `testIgnore: /iphone\.spec\.ts/`.
  - Correr `pnpm exec playwright install webkit`. Es una descarga única.

- [ ] **Paso 2: Escribir el test que falla** en `e2e/iphone.spec.ts`:
  - Un `test.beforeEach` hace `page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'platform', { get: () => 'iPhone' }))`. Sin esto, React Aria no entra en su camino de iOS.
  - **`test('tocar el día de una fecha lo deja escribir y no abre el calendario')`:**
    - Entra con `entrar`, crea un viaje con `nuevoViaje` y abre la hoja de pago de una compra cargada por la página de alta de gasto.
    - Hace `tap` en el segmento del día del campo "Fecha": `getByRole('group', { name: 'Fecha' }).locator('[data-type=day]')`.
    - Comprueba que `getByRole('dialog').locator('.cal')` no es visible.
    - Escribe `15` y comprueba que el segmento dice `15`.
  - **`test('en la hoja del plan, una hora a medio escribir se manda vacía')`:**
    - En Días, abre un plan, escribe solo `1` en la hora y sale con Tab.
    - Comprueba que el input oculto `[name=hora]` vale `''`.

- [ ] **Paso 3: Correr los tests y ver que fallan.** `pnpm test:e2e e2e/iphone.spec.ts --project=iphone --workers=1`. Esperado: FAIL, porque el calendario se abre.

- [ ] **Paso 4: Arreglar los selectores.** El motivo está en el spec §1: en iOS, `role` es `textbox` y `aria-valuenow` es null.
  - En `Fecha.tsx` y `Hora.tsx`, los segmentos se buscan por `[data-type]:not([data-type=literal])`, y los vacíos por `[data-placeholder]`.
  - `alSalir` lee el número de cada segmento con `textContent`, no con `aria-valuenow`.
  - `tocarAbre` considera dentro de un segmento cualquier `closest('[data-type]:not([data-type=literal]), button')`.

- [ ] **Paso 5: Correr de nuevo.** `pnpm test:e2e e2e/iphone.spec.ts --project=iphone --workers=1` y `pnpm test:e2e e2e/calendario.spec.ts --workers=1`. Esperado: PASS en los dos.

- [ ] **Paso 6: Commit** con el mensaje `fix(fechas): en el iPhone se puede escribir la fecha y la hora`.

---

### Task 2: Fecha y hora en campos separados

**Archivos:**
- Crear: `lib/reservas/fechahora.ts`
- Modificar: `lib/reservas/tipos.ts`, `lib/reservas/leer.ts`, `app/viajes/[viajeId]/reservas/FormularioReserva.tsx`, `components/Hora.tsx`
- Crear: `supabase/migrations/<ts>_reservas_rango_sin_hora.sql`, `supabase/tests/database/060-rango.sql`
- Test: `lib/reservas/leer.test.ts`, `e2e/reservas.spec.ts`

**Interfaces:**
- Produce, en `lib/reservas/fechahora.ts` (archivo nuevo: `leer.ts` y `tipos.ts` lo importan, y así no se importan entre sí):
  - `juntar(fecha: string, hora: string): string`. Devuelve `''` sin fecha y `'YYYY-MM-DDTHH:MM'` con fecha, con `'00:00'` si no hay hora.
  - `separar(ts: string | null): { fecha: string; hora: string }`. La `hora` es `''` cuando es 00:00.
  - `fueraDeOrden(inicio: string, fin: string): boolean`. Compara solo las fechas si una de las dos horas es 00:00.
- Produce, en `lib/reservas/tipos.ts`:
  - `ETIQUETAS_FECHAS: Record<TipoReserva, [string, string]>`.
  - `HORAS: Partial<Record<TipoReserva, [string, string]>>`, con los rótulos del spec §2. El paquete y el parque no tienen.
  - `TIPOS.paquete.fechas` pasa a `'fecha'`.
- Produce, en `CampoHora`: la prop opcional `defaultValue?: string`. Sin `value`, el campo maneja su propio estado.
- Produce, en el formulario: los nombres `inicio` y `fin` (fechas) y `inicio_hora` y `fin_hora`.

- [ ] **Paso 1: Tests que fallan** en `lib/reservas/leer.test.ts`:
  - **`juntar`:** `juntar('2027-09-04','15:00')` da `'2027-09-04T15:00'`, `juntar('2027-09-04','')` da `'2027-09-04T00:00'` y `juntar('','10:00')` da `''`.
  - **`separar`:** `separar('2027-09-04T00:00:00')` da `{fecha:'2027-09-04',hora:''}`.
  - **Un alojamiento** con `inicio=2027-09-04`, `inicio_hora=15:00`, `fin=2027-09-06` y `fin_hora=11:00` se guarda con `inicio:'2027-09-04T15:00:00'` y `fin:'2027-09-06T11:00:00'`.
  - **Una excursión** con `inicio=2027-09-07`, `inicio_hora=09:00`, `fin=2027-09-07` y sin `fin_hora` es válida.
  - **Una excursión** con `inicio_hora=18:00` y `fin_hora=09:00` el mismo día da `errores.fin === 'Termina antes de empezar. Revisá las fechas.'`.
  - **Editar sin tocar nada:** `aValores` de un alojamiento guardado con 00:00, leído otra vez con `leerReserva`, devuelve los mismos `inicio` y `fin`.

- [ ] **Paso 2: Correr los tests.** `pnpm test lib/reservas/leer.test.ts`. Esperado: FAIL.

- [ ] **Paso 3: Implementar.**
  - **En `leerReserva`,** para los tipos `'fechahora'` que no son transporte, `inicio = juntar(t('inicio').slice(0,10), t('inicio_hora'))` (igual para `fin`), y la validación usa `fueraDeOrden`.
  - **`aValores`** devuelve `inicio`, `inicio_hora`, `fin` y `fin_hora` usando `separar`.
  - **En `FormularioReserva`,** el `CampoRango` va sin hora y lleva los rótulos de `ETIQUETAS_FECHAS`. Debajo, si `HORAS[tipo]` existe, van dos `CampoHora` con `defaultValue` dentro de `div.pair.dos`.
  - **Las partes de un paquete** (`Filas` de `incluidas`) quedan con `conHora: false`.

- [ ] **Paso 4: Migración.**
  - Crearla con `supabase migration new reservas_rango_sin_hora`.
  - Buscar el nombre del check `fin >= inicio` con `docker exec supabase_db_TravelApp psql -U postgres -c "\d reservas"`.
  - Borrarlo y crear `reservas_fin_despues_de_inicio check (fin is null or inicio is null or fin >= inicio or ((inicio::time = '00:00' or fin::time = '00:00') and fin::date >= inicio::date))`.
  - Aplicarla con `supabase migration up`.

- [ ] **Paso 5: pgTAP** en `060-rango.sql`, con los ayudantes `tests.crear_usuario` y `tests.como` (ver `050-planes.sql`):
  - `lives_ok`: una reserva con `inicio '2027-03-02 09:00'` y `fin '2027-03-02 00:00'`.
  - `throws_ok`: una con `inicio '2027-03-02 18:00'` y `fin '2027-03-02 09:00'`, error `'23514'`.

- [ ] **Paso 6: e2e** en `reservas.spec.ts`, `test('alojamiento con hora de check-in y de checkout')`:
  - Carga Check-in 04/09/2027, Checkout 06/09/2027 y las horas 15:00 y 11:00.
  - El detalle dice `Check-in el sáb 4 de sep a las 15:00`.
  - Arreglar los e2e que escribían la hora dentro de la fecha de un rango.

- [ ] **Paso 7: Correr todo.** `pnpm test`, `pnpm typecheck`, `pnpm test:db` y `pnpm test:e2e e2e/reservas.spec.ts --workers=1`. Esperado: PASS.

- [ ] **Paso 8: Commit** con el mensaje `feat(reservas): fecha y hora en campos separados`.

---

### Task 3: El orden de un día cuando falta la hora

**Archivos:**
- Modificar: `lib/dias/armar.ts`
- Test: `lib/dias/armar.test.ts`, `lib/dias/resumen.test.ts`

**Interfaces:**
- Produce:
  - `export type Momento = 'checkout' | 'devolucion' | 'salida' | 'llegada' | 'retiro' | 'excursion' | 'checkin'`.
  - `Evento` suma `momento: Momento`.
  - La clave de un evento sin hora pasa a ser:
    - `-20` para el checkout y `-10` para la devolución;
    - `1500 + k` para la salida, `1510 + k` para la llegada y `1520 + k` para la excursión;
    - `2900 + k` para el retiro y `2910 + k` para el check-in.

    `k` es `0.001 *` el índice entre los del mismo momento. Con hora, la clave sigue siendo los minutos.

- [ ] **Paso 1: Tests que fallan** en `armar.test.ts`:
  - `test('sin horas, la salida va antes que el check-in')`: un vuelo y un alojamiento que empiezan el 2027-09-04 a las 00:00. Los textos del día, en orden: `['Salida a Miami', 'Llegada a Miami', 'Check-in Sunny Isles Beach']`.
  - `test('un checkout sin hora va antes de un vuelo con hora')`.
  - `test('un check-in sin hora va después de una llegada con hora')`.

  En `resumen.test.ts`:
  - `test('lo próximo del día de salida es el vuelo')`: `proximo` da `texto: 'Salida a Miami'`.

- [ ] **Paso 2: Correr los tests.** `pnpm test lib/dias`. Esperado: FAIL.

- [ ] **Paso 3: Implementar** `momento` en `eventosDe` y la clave en `itemsDe`. Los planes no cambian: su clave sigue siendo `orden`.

- [ ] **Paso 4: Correr de nuevo.** `pnpm test lib/dias` y `pnpm test:e2e e2e/dias.spec.ts e2e/resumen.spec.ts --workers=1`. Esperado: PASS.

- [ ] **Paso 5: Commit** con el mensaje `fix(dias): sin hora, el día ordena checkout, salida, llegada y check-in`.

---

### Task 4: Transporte de ida o de ida y vuelta

**Archivos:**
- Crear: `lib/reservas/transporte.ts`, `lib/reservas/transporte.test.ts`, `app/viajes/[viajeId]/reservas/CamposTransporte.tsx`
- Modificar: `lib/reservas/leer.ts`, `lib/reservas/tipos.ts` (`aValores`), `lib/dias/armar.ts`, `lib/reservas/agrupar.ts`, `FormularioReserva.tsx`, `app/talon.css`
- Test: `e2e/reservas.spec.ts`, `lib/dias/armar.test.ts`, `lib/reservas/agrupar.test.ts`

**Interfaces:**
- Produce, en `lib/reservas/transporte.ts`:
  - `type Tramo = { origen?: string; destino?: string; salida?: string; llegada?: string; numero?: string }`.
  - `esEscala(a: Tramo, b: Tramo): boolean`. Es la regla que hoy está en `armar.ts`, movida acá; `armar.ts` la importa.
  - `sentidoDe(tramos: Tramo[], idaYVuelta?: boolean): 'ida' | 'ida_y_vuelta' | 'lista'`, según el spec §4 (reservas ya cargadas).
  - `leerTramosForm(form: FormData): { tramos: Tramo[]; idaYVuelta: boolean; errores: Record<string, string> }`.
    - Lee `sentido` y los campos `ida.origen`, `ida.destino`, `ida.salida_fecha`, `ida.salida_hora`, `ida.llegada_fecha`, `ida.llegada_hora` e `ida.numero`, y lo mismo para `vuelta.*`.
    - Arma la fecha y la hora con `juntar` (Task 2).
  - `valoresTramos(tramos: Tramo[], idaYVuelta: boolean): Record<string, string>`, que hace lo contrario.
  - `nombreTransporte(tramos: Tramo[], idaYVuelta: boolean): string`. Devuelve `'Buenos Aires ⇄ Miami'` o `'Buenos Aires → Miami'`.
- Produce: `detalles.ida_y_vuelta: true` en la reserva.
- Errores: los mensajes de `leerTramosForm` se guardan con la clave del campo. Para la ida son estos, y para la vuelta, los mismos con `vuelta.*`:
  - `'ida.origen': 'Poné de dónde sale.'`
  - `'ida.destino': 'Poné a dónde llega.'`
  - `'ida.salida_fecha': 'Poné el día de salida.'`
  - `'ida.llegada_fecha': 'Llega antes de salir. Revisá el día y la hora.'`

- [ ] **Paso 1: Tests que fallan** en `transporte.test.ts`:
  - **`sentidoDe`:**
    - Con los dos tramos del viaje real (BA→Miami el 2027-09-04 y Miami→BA el 2027-09-18) da `'ida_y_vuelta'`.
    - Con BA→Miami y Miami→Orlando el mismo día da `'lista'`.
    - Con 3 tramos da `'lista'`.
    - Con 1 tramo da `'ida'`.
  - **`leerTramosForm`:**
    - Con `sentido=ida_y_vuelta` devuelve 2 tramos e `idaYVuelta: true`.
    - Con `sentido=ida` ignora los campos `vuelta.*`.
    - Sin `ida.origen`, da el error de arriba.
  - **`nombreTransporte`** da `'Buenos Aires ⇄ Miami'`.

  En `armar.test.ts`:
  - `test('un ida y vuelta en el día son dos viajes')`.

  En `agrupar.test.ts`:
  - En un ida y vuelta, "Llegada" es la de la ida.

- [ ] **Paso 2: Correr los tests.** `pnpm test lib/reservas lib/dias`. Esperado: FAIL.

- [ ] **Paso 3: Implementar la lógica.**
  - `leerReserva` usa `leerTramosForm` si el form trae `sentido`. Si no, sigue el camino de `filas(form,'tramos')` de siempre. El nombre automático sale de `nombreTransporte`.
  - `aValores` usa `sentidoDe`. Con `'lista'`, deja las claves `tramos.N.*` como hoy.
  - `armar.ts` no une la vuelta a la ida si `detalles.ida_y_vuelta`.
  - `agrupar.ts` usa `tramos[0]` en "Llegada" si es ida y vuelta.

- [ ] **Paso 4: Implementar la UI** en `CamposTransporte` (cliente). Leer DESIGN.md y craft-floor antes.
  - **Props:** `{ valores: Record<string,string>; errores: Record<string,string>; viaje: { inicio: string; fin: string } }`.
  - **Chips** "Solo ida" / "Ida y vuelta" (`name="sentido"`).
  - **Ida:** `fieldset` con "Sale de" y "Llega a" en `pair dos`, la salida (`CampoFecha` y `CampoHora` en `pair hd`), la llegada igual y "Número de vuelo o servicio (opcional)".
  - **Vuelta:** se ve solo con "Ida y vuelta". Al elegirla con la vuelta vacía, completa "Sale de" y "Llega a" con los de la ida al revés.
  - **La llegada vacía** toma el día de la salida cuando se elige la salida.
  - **`FormularioReserva`:**
    - Usa `CamposTransporte` salvo si `sentidoDe` da `'lista'`. En ese caso deja el `Filas` de tramos, con su texto.
    - En transporte, `proveedor` se rotula "Empresa".

- [ ] **Paso 5: e2e** en `reservas.spec.ts`, `test('vuelo de ida y vuelta')`:
  - Carga Avión, Empresa Aerolineas Argentinas, código PRUEBA1.
  - Ida: Buenos Aires → Miami, 04/09/2027 a las 08:10, llega 15:40, AR1304.
  - Vuelta: 18/09/2027 a las 17:00, AR1303.
  - El detalle se llama `Buenos Aires ⇄ Miami`.
  - Días muestra `Salida a Miami` el sáb 4 y `Salida a Buenos Aires` el sáb 18.

- [ ] **Paso 6: Correr todo.** `pnpm test`, `pnpm typecheck` y `pnpm test:e2e e2e/reservas.spec.ts e2e/dias.spec.ts --workers=1`. Esperado: PASS.

- [ ] **Paso 7: Commit** con el mensaje `feat(reservas): transporte de ida o de ida y vuelta`.

---

### Task 5: La base de los cobros

**Archivos:**
- Crear: `supabase/migrations/<ts>_cobros.sql`, `supabase/tests/database/070-cobros.sql`
- Modificar: `lib/supabase/tipos.ts` (con `pnpm tipos`), `lib/pagos/armar.test.ts` y los demás armadores de filas de test que se rompan por los campos nuevos.

**Interfaces:**
- **Produce columnas:**
  - `reservas.sin_precio boolean not null default false`, con `check (not (sin_precio and precio_cents is not null))`.
  - `gastos.en_alojamiento boolean not null default false`.
  - `pagos.concepto text`, con `check (concepto is null or length(btrim(concepto)) between 1 and 80)`.
  - `pagos.extra boolean not null default false`.
  - `pagos.programado boolean not null default false`.
- **Produce el trigger** `privado.pago_extra_moneda()`, que corre en `before insert or update of extra, moneda, gasto_id on pagos`. Si `new.extra` y la moneda no es la del gasto, hace `raise exception 'extra_otra_moneda' using errcode = '23514'`.
- **Produce la función** `public.reservar(p_reserva uuid, p_cobro jsonb, p_precio_cents bigint default null, p_moneda text default null) returns void`:
  - Es `security invoker` y `set search_path = ''`.
  - Tiene `revoke all … from public, anon` y `grant execute … to authenticated`.
  - Hace todo en una transacción:
    1. `update reservas set estado = 'reservada'`, y además, si viene `p_precio_cents`, `precio_cents`, `moneda` y `sin_precio = false`. Si no se actualizó ninguna fila, `raise 'reserva_no_encontrada'`.
    2. Busca el gasto de la reserva. Si `forma <> 'yo'` y no hay gasto, `raise 'sin_gasto'`.
    3. Según `p_cobro->>'forma'`:
       - `'yo'`: pone `gastos.fecha_limite = (p_cobro->>'fecha_limite')::date`.
       - `'pagado'`: inserta un pago con `id = (p_cobro->>'pago_id')::uuid`, `fecha`, `pagado_por`, `monto_cents = total_cents` y la moneda del gasto.
       - `'programado'`: inserta el mismo pago, con `programado = true` y sin `pagado_por`.
       - `'alojamiento'`: si la reserva no es `alojamiento`, `raise 'no_es_alojamiento'`. Si lo es, pone `gastos.en_alojamiento = true`.
       - Cualquier otra: `raise 'forma_invalida'`.

- [ ] **Paso 1: pgTAP que falla** en `070-cobros.sql`, con `tests.crear_usuario` y `tests.como`. Arranca con dos opciones del mismo grupo con precio:
  - `reservar(r1, '{"forma":"pagado","fecha":"2026-11-14","pago_id":…}')`: r1 queda reservada, r2 descartada, y hay un pago por el total.
  - `'programado'`: el pago tiene `programado = true`.
  - `'alojamiento'` sobre un hotel da `en_alojamiento = true`. Sobre un vuelo, `throws_ok`.
  - **Atómico:** con un `pago_id` que ya existe, `throws_ok`. Después, r3 sigue `'opcion'` y la otra del grupo sigue como estaba.
  - Alguien que no es integrante: `throws_ok`. Anon no puede ejecutar: `throws_ok '42501'`.
  - Un extra en otra moneda: `throws_ok '23514'`.
  - `sin_precio = true` con precio: `throws_ok '23514'`.
  - `p_precio_cents` sobre una reserva reservada sin gasto crea el gasto con ese total.

- [ ] **Paso 2: Correr los tests.** `pnpm test:db`. Esperado: FAIL, porque la función no existe.

- [ ] **Paso 3: Escribir la migración** con `supabase migration new cobros`, aplicarla con `supabase migration up` y correr `pnpm tipos`.

- [ ] **Paso 4: Correr de nuevo.** `pnpm test:db`, `pnpm typecheck` y `pnpm test`. Esperado: PASS. Las filas de test suman `concepto: null, extra: false, programado: false` y `sin_precio: false, en_alojamiento: false`.

- [ ] **Paso 5: Commit** con el mensaje `feat(db): cobros programados, extras, en el alojamiento y reservar atómico`.

---

### Task 6: Leer "cómo se paga" y guardarlo

**Archivos:**
- Crear: `lib/reservas/cobro.ts`, `lib/reservas/cobro.test.ts`
- Modificar: `lib/reservas/leer.ts` (`sin_precio`), `app/viajes/[viajeId]/reservas/acciones.ts`
- Test: `lib/reservas/leer.test.ts`

**Interfaces:**
- Consume: `public.reservar` (Task 5).
- Produce, en `lib/reservas/cobro.ts`:
  - `type Cobro = { forma: 'yo'; fecha_limite: string | null } | { forma: 'pagado'; fecha: string; pagado_por: string | null; pago_id: string } | { forma: 'programado'; fecha: string; pago_id: string } | { forma: 'alojamiento' }`.
  - `leerCobro(form: FormData, tipo: TipoReserva, hoy: string): ResultadoFormulario<Cobro>`.
    - **Campos:** `cobro` (la forma, `'yo'` si falta), `cobro_fecha_limite`, `cobro_fecha`, `cobro_pagado_por` y `cobro_pago_id`.
    - **Errores:**
      - `cobro_fecha: 'Poné la fecha del pago.'`
      - `cobro_fecha: 'La fecha del cobro tiene que ser después de hoy. Si ya se cobró, elegí "Ya está pago".'`
      - `cobro: 'Solo un alojamiento se paga en el alojamiento.'`
- Produce, en `acciones.ts`:
  - `reservarConCobro(viajeId: string, reservaId: string, _prev: RespuestaEstado, form: FormData): Promise<RespuestaEstado>`.
  - El helper interno `avisoDeSalen(...)`, que se saca de `cambiarEstado` y usan los dos.
- Produce: `leerReserva` devuelve `sin_precio: boolean`. Con la casilla `sin_precio` marcada, `precio_cents` y `moneda` son null aunque venga un precio.

- [ ] **Paso 1: Tests que fallan:**
  - `leerCobro`: un test por cada forma y por cada error de arriba. La fecha de "programado" igual a `hoy` da error.
  - `leerReserva`: con `sin_precio=on` y `precio=100` devuelve `precio_cents: null` y `sin_precio: true`.

- [ ] **Paso 2: Correr los tests.** `pnpm test lib/reservas`. Esperado: FAIL.

- [ ] **Paso 3: Implementar** `leerCobro` y `sin_precio` en `leerReserva`.

- [ ] **Paso 4: Las acciones.**
  - **`crearReserva`:**
    - Si queda `reservada`, con precio y con un cobro distinto de `{forma:'yo', fecha_limite:null}`:
      1. Inserta la reserva con `estado: 'opcion'` y llama `supabase.rpc('reservar', { p_reserva: id, p_cobro: cobro })`.
      2. Si la RPC falla, borra la reserva y devuelve `'No pudimos guardar la reserva. Probá de nuevo.'`.
    - Si no, inserta como hoy.
  - **`editarReserva`:**
    - Si la reserva está reservada, no tiene gasto y el form trae precio: actualiza todo menos `precio_cents` y `moneda`, y después llama `reservar(id, cobro, precio_cents, moneda)`.
    - Si esa RPC falla, devuelve `'Guardamos los cambios, pero no el precio. Probá de nuevo.'`.
  - **`reservarConCobro`:** lee el cobro, llama `reservar` y revalida como `cambiarEstado`.

- [ ] **Paso 5: Correr todo.** `pnpm test` y `pnpm typecheck`. Esperado: PASS. Las acciones se prueban de punta a punta en la Task 9.

- [ ] **Paso 6: Commit** con el mensaje `feat(reservas): leer y guardar cómo se paga`.

---

### Task 7: Las cuentas con cobros programados y extras

**Archivos:**
- Modificar: `lib/plata.ts`, `lib/pagos/armar.ts`, `lib/resumen.ts`, `app/viajes/[viajeId]/reservas/page.tsx` (talón), `app/viajes/[viajeId]/pagos/page.tsx` y `app/viajes/[viajeId]/page.tsx` ("Próximo cobro automático")
- Test: `lib/plata.test.ts`, `lib/pagos/armar.test.ts`, `lib/resumen.test.ts`

**Interfaces:**
- Produce, en `lib/plata.ts`:
  - `type PagoCuenta = { moneda: string; monto_cents: number; equivalente_cents: number | null; fecha: string; programado: boolean; extra: boolean }`.
  - `pagadoDe(gasto: { moneda: string; pagos: PagoCuenta[] }, hoy: string): number`. No cuenta un `programado` con `fecha > hoy`. Cambia la firma, así que hay que actualizar a quien la llama.
  - `totalDe(gasto: { total_cents: number; pagos: PagoCuenta[] }): number`, que es `total_cents` más los montos con `extra`.
  - `saldoDeGasto(gasto: { total_cents: number; moneda: string; pagos: PagoCuenta[] }, hoy: string): Saldo`.
- Produce, en `lib/pagos/armar.ts`:
  - `PagoVista` suma `concepto: string | null; extra: boolean; programado: boolean; futuro: boolean`.
  - `Compra` suma `baseCents: number; extras: { concepto: string; montoCents: number }[]; programados: PagoVista[]; enAlojamiento: boolean`. `pagos` queda solo con los que no son futuros.
  - `fechaLimite` es el día de `reserva.inicio` si `en_alojamiento`, y si no, `g.fecha_limite`.
  - `armarPagos` además devuelve `cobros: { compraId: string; concepto: string; fecha: string; montoCents: number; moneda: string }[]`, ordenados por fecha. Son los programados futuros.
  - `vencen` deja afuera las compras cuyo `faltaCents` está cubierto por la suma de sus programados futuros.

- [ ] **Paso 1: Tests que fallan:**
  - **`pagadoDe`:** un programado del 2027-08-22 no cuenta con `hoy='2027-08-21'` y sí cuenta con `hoy='2027-08-22'`.
  - **`totalDe`:** 320000 con un extra de 10000 da 330000.
  - **`armarPagos`:**
    - Una compra de USD 594,75 con un programado futuro por el total no está en `vencen` y aparece en `cobros`.
    - Un extra "Equipaje" de USD 100 deja `totalCents 330000`, `baseCents 320000` y `extras [{concepto:'Equipaje', montoCents:10000}]`.
    - Borrar el extra deja el total en 320000, sin `demasCents`.
    - `en_alojamiento` con check-in el 2027-09-04 da `fechaLimite '2027-09-04'`.

- [ ] **Paso 2: Correr los tests.** `pnpm test lib`. Esperado: FAIL.

- [ ] **Paso 3: Implementar.**
  - `armarPagos` y la lista de Reservas usan `saldoDeGasto`/`totalDe`, y `totalesPorMoneda` recibe esos totales.
  - Pagos y el Resumen muestran el primer `cobros` en una frase normal, sin ámbar: `Próximo cobro automático: {concepto}, {monto} el {diaCorto(fecha)}.`

- [ ] **Paso 4: Correr todo.** `pnpm test`, `pnpm typecheck` y `pnpm test:e2e e2e/pagos.spec.ts e2e/resumen.spec.ts --workers=1`. Esperado: PASS.

- [ ] **Paso 5: Commit** con el mensaje `feat(pagos): cobros programados y extras en todas las cuentas`.

---

### Task 8: Hoja de pago y lista de pagos

**Archivos:**
- Modificar: `lib/pagos/hoja.ts` (`leerPago`, frase), `components/HojaPago.tsx` (`Cuerpo`, `PagosCompra`), `app/viajes/[viajeId]/pagos/acciones.ts` (`cargarPago`, `editarPago`, `restaurarPago`), `lib/pagos/leer.ts` y `app/viajes/[viajeId]/pagos/FormularioGasto.tsx` (`en_alojamiento`), las páginas de gasto, `app/talon.css`
- Test: `lib/pagos/hoja.test.ts`, `lib/pagos/leer.test.ts`, `e2e/pagos.spec.ts`

**Interfaces:**
- Consume: `PagoVista`/`Compra` de la Task 7.
- Produce:
  - `leerPago(form, monedaGasto)` devuelve además `concepto: string | null; extra: boolean; programado: boolean`.
    - Error `extra: 'Un extra va en la moneda de la compra ({moneda}).'`.
    - Error `concepto: 'Usá hasta 80 letras.'`.
  - `fraseDespues` suma dos frases:
    - Con `programado` y fecha futura: `Queda programado: cuenta como pagado el {diaCorto(fecha)}.`
    - Con `extra`: `Suma {monto} al total: la compra pasa a {nuevo total}.`
  - `leerGasto` devuelve `en_alojamiento: boolean`. El formulario solo muestra la casilla si la reserva del gasto es un alojamiento.

- [ ] **Paso 1: Tests que fallan:** los de `leerPago` (concepto, extra en otra moneda, programado), los de las dos frases nuevas y los de `leerGasto` con `en_alojamiento`.

- [ ] **Paso 2: Correr los tests.** `pnpm test lib/pagos`. Esperado: FAIL.

- [ ] **Paso 3: Implementar la lógica y las acciones.** Las tres acciones de pago guardan `concepto`, `extra` y `programado`.

- [ ] **Paso 4: La UI.** Leer DESIGN.md y craft-floor antes.
  - **La hoja de pago suma:**
    - "Qué pagás (opcional)", con el placeholder `Equipaje, seña, segunda cuota…`.
    - La casilla "Es un extra: suma al total de la compra".
    - La casilla "Se cobra solo en esa fecha", que se ve si la fecha es futura o si el pago ya es programado.
  - **`PagosCompra`:**
    - Arriba van los `programados` futuros, en filas punteadas que dicen `Se cobra solo el dom 22 de ago: USD 594,75`.
    - Después, el último pago.
    - Después, el botón de texto `Ver los N pagos anteriores` (`aria-expanded` y `aria-controls`), que despliega el resto del más nuevo al más viejo.
    - Cada fila dice `USD 100,00 · Equipaje (extra)` y, si es un programado vencido, `Se cobró solo el 22 de ago`.
    - El pago nuevo se sigue resaltando aunque esté entre los anteriores, que en ese caso se despliegan.
  - **El desglose de la compra** en Pagos y en el detalle: `USD 3.200,00 + Equipaje USD 100,00`.

- [ ] **Paso 5: e2e** en `pagos.spec.ts`:
  - `test('un extra con concepto suma al total')`.
  - `test('un cobro programado no cuenta hasta su fecha')`, con `page.clock` para cambiar la fecha.
  - `test('se ve el último pago y Ver los anteriores')`, con tres pagos.

  Arreglar las aserciones de `pagos.spec.ts` que contaban todos los pagos visibles.

- [ ] **Paso 6: Correr todo.** `pnpm test`, `pnpm typecheck` y `pnpm test:e2e e2e/pagos.spec.ts e2e/reservas.spec.ts --workers=1`. Esperado: PASS.

- [ ] **Paso 7: Commit** con el mensaje `feat(pagos): concepto, extras, cobros programados y lista plegada`.

---

### Task 9: "Cómo se paga" en pantalla

**Archivos:**
- Crear: `app/viajes/[viajeId]/reservas/CamposCobro.tsx`, `app/viajes/[viajeId]/reservas/HojaReservar.tsx`
- Modificar:
  - `FormularioReserva.tsx`, `BotonesEstado.tsx`.
  - Las páginas `reservas/nueva`, `reservas/[reservaId]/editar`, `reservas/[reservaId]/page.tsx` y `reservas/page.tsx`.
  - `pagos/page.tsx`, `app/viajes/[viajeId]/page.tsx` y `lib/reservas/agrupar.ts` ("Precio total").
  - `app/talon.css`.
- Test: `e2e/reservas.spec.ts`, `e2e/pagos.spec.ts`

**Interfaces:**
- Consume: `leerCobro`, `reservarConCobro` y los nombres de campo de la Task 6; las cuentas y la lista de pagos de las Tasks 7 y 8.
- Produce:
  - `CamposCobro({ tipo, integrantes, hoy, valores, errores }: { tipo: TipoReserva; integrantes: { id: string; nombre: string; soyYo: boolean }[]; hoy: string; valores: Record<string,string>; errores: Record<string,string> })`.
  - `BotonesEstado` suma la prop opcional `cobro?: { tipo: TipoReserva; integrantes: …; hoy: string; titulo: string }`.

- [ ] **Paso 1: e2e que fallan** en `reservas.spec.ts`:
  - **`test('alojamiento ya pago')`:** con "Ya está pago" (fecha de hoy, pagó Vos), en Pagos la compra dice `Pago completo`.
  - **`test('se cobra solo')`:** el Airbnb Sunny Isles Beach, USD 594,75, "Se cobra solo" el 22/08/2027. Pagos dice `Se cobra solo el dom 22 de ago: USD 594,75` y no hay tira `Vence`.
  - **`test('fecha límite al crear')`:** "Lo pago yo" con fecha límite 02/08/2027. Pagos dice `Vence el 2 de agosto` (con regex: `fechaNatural` omite el año si es el del viaje).
  - **`test('reservar una opción con precio pregunta cómo se paga')`:** "Reservá" abre la hoja "Reservá {título}", se elige "Ya está pago" y la compra queda paga. Una opción sin precio reserva sin hoja.
  - **`test('todavía no tiene precio')`:** la lista dice `Todavía sin precio`. Al editarla y cargarle el precio aparece "Cómo se paga".

- [ ] **Paso 2: Correr los e2e.** `pnpm test:e2e e2e/reservas.spec.ts --workers=1`. Esperado: FAIL.

- [ ] **Paso 3: Implementar la UI.** Leer DESIGN.md y craft-floor antes.
  - **El bloque "Plata" de `FormularioReserva`:**
    - Precio y moneda.
    - La casilla "Todavía no tiene precio" (`name="sin_precio"`), que esconde precio y moneda.
    - `CamposCobro`, que se ve solo con precio, estado "Ya está reservada" y sin gasto todavía.
  - **`CamposCobro` tiene los chips** "Lo pago yo", "Ya está pago", "Se cobra solo" y, solo en alojamiento, "Se paga en el alojamiento". Cada uno muestra sus campos:
    - Lo pago yo: `CampoFecha` "Fecha límite de pago (opcional)".
    - Ya está pago: "Fecha del pago", que arranca en `hoy`, y los chips "Pagó" como en la hoja de pago.
    - Se cobra solo: "Fecha del cobro".
  - **`cobro_pago_id`** es un input oculto con `nuevoId()`.
  - **`HojaReservar`:**
    - Es un `dialog.sheet` con el título "Reservá {título}", `CamposCobro`, Cancelar y el botón sólido "Reservá".
    - Envía a `reservarConCobro`. Al terminar hace `router.refresh()` y muestra el aviso que devuelve.
  - **`BotonesEstado`:** con `cobro`, el click en "Reservá" hace `preventDefault()` y abre la hoja. Sin JavaScript, el botón sigue enviando el form de siempre.

- [ ] **Paso 4: Los textos en otras pantallas.**
  - **"Todavía sin precio"** reemplaza a "Sin costo cargado…" cuando `sin_precio`: en la lista de Reservas, en el detalle y en "Precio total" de la tabla de comparación.
  - **La nota de totales** (Pagos y el Resumen) suma `No incluye N reservas que todavía no tienen precio.`, aparte de las de "costo cargado".
  - **"Sin fecha límite cargada"** pasa a ser el enlace `Agregá la fecha límite` (`.tap`) a `/viajes/{id}/pagos/gasto/{gastoId}`, en Pagos y en el detalle.

- [ ] **Paso 5: Correr todo.** `pnpm typecheck`, `pnpm test` y `pnpm test:e2e e2e/reservas.spec.ts e2e/pagos.spec.ts e2e/resumen.spec.ts --workers=1`. Esperado: PASS.

- [ ] **Paso 6: Commit** con el mensaje `feat(reservas): cómo se paga al crear, al reservar y al ponerle precio`.

---

### Task 10: "Sacá" pasa a "Borrá"

**Archivos:**
- Modificar: `app/viajes/[viajeId]/dias/Dias.tsx` (`Sacalo`), `components/Filas.tsx` (`Sacá`), `app/viajes/[viajeId]/integrantes/page.tsx`, DESIGN.md (`Sacalo`) y los e2e que los nombran (`grep -rnE "Sacá|Sacalo|Sacamos" e2e`)

- [ ] **Paso 1: Cambiar los e2e primero** a los textos nuevos del spec §7 y verlos fallar: `pnpm test:e2e e2e/dias.spec.ts e2e/reservas.spec.ts e2e/invitacion.spec.ts --workers=1`.
- [ ] **Paso 2: Cambiar los textos:** `Borralo`, `Borrá`, `Borrá el tramo N`, `Eliminá del viaje` y `¿Eliminamos a {nombre} del viaje?`. En DESIGN.md, `Sacalo` pasa a `Borralo`.
- [ ] **Paso 3: Correr de nuevo.** Esperado: PASS. Además, `grep -rnE "Sacá|Sacalo|Sacamos" app components e2e DESIGN.md` no devuelve nada (los nombres de funciones como `onSacar` pueden quedar).
- [ ] **Paso 4: Commit** con el mensaje `fix(textos): Borrá en lugar de Sacá`.

---

### Task 11: Gastos del viaje

**Archivos:**
- Crear:
  - `supabase/migrations/<ts>_gastos_viaje.sql` y `supabase/tests/database/080-gastos-viaje.sql`.
  - `lib/gastosViaje.ts` y `lib/gastosViaje.test.ts`.
  - `components/HojaGastoViaje.tsx` y `app/viajes/[viajeId]/pagos/GastosViaje.tsx`.
- Modificar: `app/viajes/[viajeId]/pagos/acciones.ts`, `app/viajes/[viajeId]/pagos/page.tsx`, `lib/supabase/filas.ts`, `app/talon.css`
- Test: `e2e/pagos.spec.ts`

**Interfaces:**
- **Produce la tabla `public.gastos_viaje`:**
  - `id uuid pk default gen_random_uuid()`.
  - `viaje_id uuid not null references viajes on delete cascade`.
  - `dia date not null`.
  - `concepto text not null check (length(btrim(concepto)) between 1 and 80)`.
  - `monto_cents bigint not null check (monto_cents > 0)`.
  - `moneda text not null check (moneda ~ '^[A-Z]{3}$')`.
  - `pagado_por uuid` con FK `(pagado_por, viaje_id)` a `integrantes(id, viaje_id) on delete set null (pagado_por)`.
  - `categoria public.categoria_gasto_viaje`, un enum nuevo con `'comida','salidas','compras','transporte','otros'`, que puede ser null.
  - `creado_en timestamptz not null default now()`.
  - Un índice en `viaje_id`.
  - Las cuatro políticas con `privado.es_integrante(viaje_id)`, como `gastos`.
- **Produce el tipo** `GastoViajeRow` en `filas.ts`.
- **Produce, en `lib/gastosViaje.ts`:**
  - `CATEGORIAS_VIAJE: Record<CategoriaGastoViaje, string>`, con Comida, Salidas, Compras, Transporte y Otros.
  - `leerGastoViaje(form: FormData, monedaViaje: string): ResultadoFormulario<{ id: string; dia: string; concepto: string; monto_cents: number; moneda: string; pagado_por: string | null; categoria: CategoriaGastoViaje | null }>`.
  - `armarGastosViaje(filas: GastoViajeRow[], integrantes: IntegranteRow[], yo: string): { dias: { fecha: string; items: { id: string; concepto: string; montoCents: number; moneda: string; quien: string; categoria: string | null }[] }[]; totales: { moneda: string; cents: number }[]; porCategoria: { moneda: string; partes: { categoria: string; cents: number }[] }[] }`. Los días van del más nuevo al más viejo.
- **Produce acciones** con la forma de las de pagos: `anotarGastoViaje`, `editarGastoViaje`, `borrarGastoViaje` y `restaurarGastoViaje`.

- [ ] **Paso 1: Tests que fallan:**
  - **pgTAP**, como `050-planes.sql`: un integrante crea, edita y borra; alguien que no es integrante no ve nada; anon no tiene acceso; un `pagado_por` de otro viaje da `23503`.
  - **Unit:**
    - `armarGastosViaje` con Top Golf USD 120 (2027-09-11, salidas) y Cheesecake Factory USD 90 (2027-09-12, comida) da días `['2027-09-12','2027-09-11']`, `totales [{moneda:'USD', cents:21000}]` y las partes por categoría.
    - Un gasto en ARS va en su propio total.
    - `leerGastoViaje` con sus errores: `concepto: 'Poné qué fue.'`, `monto` como en `leerPago` y `dia: 'Poné el día.'`.

- [ ] **Paso 2: Correr los tests.** `pnpm test:db` y `pnpm test lib/gastosViaje.test.ts`. Esperado: FAIL.

- [ ] **Paso 3: Implementar** la migración (con `migration up` y `pnpm tipos`), `lib/gastosViaje.ts` y las acciones.

- [ ] **Paso 4: La UI.** Leer DESIGN.md y craft-floor antes.
  - **Pagos suma la sección** `GASTOS DEL VIAJE` (`div.sec`) debajo de las compras, con el botón sólido "Anotá un gasto".
  - **`HojaGastoViaje`:**
    - Campos: "Qué fue", "Monto" con su moneda, "Día" (arranca en hoy si hoy está dentro del viaje), "Pagó" con chips y "Categoría (opcional)" con chips.
    - Al pie: Cancelar, "Borrá el gasto" (solo al editar) y "Anotá el gasto" o "Guardá los cambios".
    - El aviso dice `Gasto anotado: Top Golf, USD 120,00.` y tiene Deshacer.
  - **La lista:** un pase por día (`diaCorto`) con renglones `Top Golf · USD 120,00 · Vos`, cada uno un botón que abre la hoja. Sin talón.
  - **El pie:**
    - `Gastaron USD 210,00 en el viaje`, uno por moneda.
    - Debajo, la frase por categoría: `Comida USD 90,00 · Salidas USD 120,00`.
  - **Sin gastos:** el hueco punteado `Todavía no anotaron gastos del viaje.` con el botón.

- [ ] **Paso 5: e2e** en `pagos.spec.ts`:
  - `test('anotar, editar y borrar un gasto del viaje')`: el total no cambia "Les falta pagar".

- [ ] **Paso 6: Correr todo.** `pnpm test`, `pnpm typecheck`, `pnpm test:db` y `pnpm test:e2e e2e/pagos.spec.ts --workers=1`. Esperado: PASS.

- [ ] **Paso 7: Commit** con el mensaje `feat(pagos): gastos del viaje`.

---

### Task 12: DESIGN.md, revisión visual y cierre

**Archivos:**
- Modificar: DESIGN.md (campo de fecha y hora, transporte, "Cómo se paga", hoja de pago, lista de pagos, gastos del viaje y textos) y `docs/pendientes.md` (anotar lo que quede pendiente)

- [ ] **Paso 1: Actualizar DESIGN.md** con lo que construyeron las tareas 1 a 11, describiendo lo que hace el código.

- [ ] **Paso 2: Revisión visual:**
  - Capturas a 390, 768 y 1280px de los formularios de alojamiento y de transporte (ida y vuelta), de la hoja de pago con extra y programado, de Pagos con cobro automático y lista plegada, y de los gastos del viaje.
  - Usar la skill de diseño (`impeccable`, `critique`) sobre esas capturas y arreglar lo que marque el piso de calidad.
  - No puede haber scroll horizontal a 390px.

- [ ] **Paso 3: Correr todo:** `pnpm test`, `pnpm typecheck`, `pnpm test:db`, `pnpm test:e2e --workers=1` (chromium) y `pnpm test:e2e --project=iphone --workers=1`. Esperado: PASS.

- [ ] **Paso 4: Commit** con el mensaje `docs: DESIGN.md con las correcciones`.
