# Pasada de escritorio: plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Corregir lo que salió en la prueba de escritorio, sumar el tipo de reserva Extra y "algo por pagar" sin precio, y rehacer Mis viajes sin viajes e Integrantes.

**Architecture:** Dos migraciones nuevas (el valor `extra` del enum, y `categoria_de` + `gastos.total_cents` opcional). El resto es la app Next de siempre: la lógica en `lib/` con tests de Vitest, las pantallas en `app/` y los estilos en `app/talon.css`. Las partes de un paquete pasan a un componente propio que reusa los campos del formulario suelto.

**Tech Stack:** Next 16.4.6 (App Router, server actions), React 19, react-aria-components, Supabase (Postgres + pgTAP), Vitest, Playwright, CSS plano.

**Spec:** `docs/superpowers/specs/2026-11-15-pasada-escritorio-design.md` (aprobado por el usuario el 2026-11-15). Cada tarea cita su sección (§N). Si el plan y el spec chocan, manda el spec.

## Global Constraints

- Todo texto que ve el usuario va en castellano rioplatense, con voseo: "Eliminá", "Creá", "Agregá".
- Next 16.4.6: antes de escribir código de Next, leer la guía que corresponda en `node_modules/next/dist/docs/` (AGENTS.md). Si `next dev` vuelve a escribir su bloque en AGENTS.md, no lo saques.
- Migraciones: escritas a mano en `supabase/migrations/`. Se aplican local con `supabase migration up`. Nunca `supabase db reset`, nunca `supabase db diff -f`.
- Nada contra la nube hasta la Tarea 14, y ahí solo con el ok del usuario. Nunca `db reset` ni `supabase test db` contra la nube. El viaje "Prueba e2e" de la nube no se borra.
- Nunca imprimir `CRON_SECRET`, la service role key ni `JWT_SECRET`. Nunca matar procesos node en general, ni el proceso ajeno que escucha en :3000.
- e2e: levantar `pnpm dev -H 127.0.0.1 -p 3000` en segundo plano, correr `pnpm test:e2e --workers=1 --project=chromium <spec>`, y al terminar apagar solo ese PID.
- Estilos: CSS plano en `app/talon.css` con los tokens de DESIGN.md (`--ink`, `--ink2`, `--rule`, `--dash`, `--pass`, `--band`, `--ground`, `--r`, `--shadow`, `--font-cond`, `--font-body`, `--t-s`…). Nada de colores sueltos. Toda tarea que cambia una pantalla carga la skill `impeccable` y lee `reference/craft-floor.md` antes de tocar la UI. Mirar el resultado en el navegador a 390, 768 y 1280px.
- Se prefiere una librería conocida antes que código propio. No se agregan dependencias en este plan.
- Los nombres internos (`borrarPago`, `BorrarAdjunto`, `errorBorrar`) no cambian. Solo cambia el texto que se ve.
- Se trabaja en la rama `pasada-escritorio`. Commits con mensaje en castellano, terminados con:
  ```
  Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
  Claude-Session: https://claude.ai/code/session_01UEXEjKXgqihsUs1RaSWKut
  ```
  Nada de push hasta la Tarea 14: un push a `main` publica en producción.

## Review Focus

1. **Un gasto sin precio con fecha límite cercana** no entra en la tira "Vence", ni en "Lo próximo que vence" del Resumen, ni en los avisos de Hoy (todos salen de `armarPagos().vencen` y `compras`). Test en la Tarea 5.
2. **Cambiar el tipo de una fila de "Qué incluye"** (de transporte a alojamiento y al revés) conserva Nombre y Ciudad, y no manda campos del tipo anterior (al guardar, la parte no queda con tramos de un tipo que ya no es transporte). Test e2e en la Tarea 4.
3. **Un dato viejo:** un transporte incluido que se guardó sin medio ni tramos (con la excepción `enLinea` de antes) se sigue viendo en la ficha y en Días como hasta ahora, y se edita desde su ficha. Test unit en la Tarea 4: `eventosDe` con un transporte sin tramos sigue armando la salida con `inicio`.
4. **La nota de los totales** dice lo correcto con las tres mezclas: solo reservas sin precio, solo gastos sin precio, y las dos. Además, cuando hay reservas sin costo cargado, su frase sigue estando. Test en la Tarea 5.
5. **Mis viajes sin conexión** (`data-sin-red`) muestra el pase sin el botón ni los links de cuenta, y no queda un hueco vacío donde iba el botón. Captura en la Tarea 11.

---

### Task 1: Migraciones, pgTAP y tipos (§10 Datos, §11 Datos)

**Files:**
- Create: `supabase/migrations/20261115120000_tipo_extra.sql`
- Create: `supabase/migrations/20261115120100_extra_y_gastos_sin_precio.sql`
- Create: `supabase/tests/database/090-extra-y-sin-precio.sql`
- Modify: `lib/supabase/tipos.ts` (regenerado)

**Interfaces:**
- Produces: `TipoReserva` incluye `'extra'`. `GastoRow['total_cents']` pasa a `number | null`. Constraint `gastos_total_solo_sin_reserva`. `privado.categoria_de('extra') = 'otros'`.

- [ ] **Step 1: Rama y spec.** `git switch -c pasada-escritorio`. Después, `git add docs/superpowers/specs/2026-11-15-pasada-escritorio-design.md docs/superpowers/plans/2026-11-15-pasada-escritorio.md` y commit "docs: spec y plan de la pasada de escritorio".
- [ ] **Step 2: Escribir el test pgTAP** en `supabase/tests/database/090-extra-y-sin-precio.sql`:

```sql
begin;
select plan(4);
select tests.crear_usuario('extra@x.com', 'Ana') as a \gset
select gen_random_uuid() as v \gset
select tests.como(:'a');
insert into public.viajes (id, nombre, destino, inicio, fin) values (:'v', 'Orlando', 'Orlando', '2027-09-04', '2027-09-18');

insert into public.reservas (viaje_id, tipo, estado, titulo, precio_cents, moneda)
  values (:'v', 'extra', 'reservada', 'Seguro de viaje', 30000, 'USD');
select results_eq($q$select categoria::text, total_cents from public.gastos where concepto = 'Seguro de viaje'$q$,
  $q$values ('otros', 30000::bigint)$q$, 'un extra reservado con precio crea su gasto en otros');

insert into public.reservas (viaje_id, tipo, estado, titulo) values (:'v', 'extra', 'reservada', 'Cochecito');
select is((select count(*) from public.gastos where concepto = 'Cochecito'), 0::bigint, 'un extra sin precio no tiene gasto');
select id as r from public.reservas where titulo = 'Cochecito' \gset

select lives_ok(format('insert into public.gastos (viaje_id, concepto, moneda) values (%L, %L, %L)', :'v', 'Seguro', 'USD'),
  'un gasto sin reserva puede no tener total');
select throws_ok(format('insert into public.gastos (viaje_id, reserva_id, concepto, moneda) values (%L, %L, %L, %L)', :'v', :'r', 'Cochecito', 'USD'),
  '23514', null::text, 'un gasto de una reserva siempre tiene total');

select * from finish();
rollback;
```

- [ ] **Step 3: Correrlo y verlo fallar.** `supabase status` tiene que mostrar la base local levantada. Correr `pnpm test:db`. Tiene que fallar `090-extra-y-sin-precio.sql`, con `invalid input value for enum tipo_reserva: "extra"`.
- [ ] **Step 4: Escribir las dos migraciones.**
  - `20261115120000_tipo_extra.sql` lleva solo una línea, `alter type public.tipo_reserva add value 'extra';`, y arriba este comentario: `-- Va solo: Postgres no deja usar un valor nuevo de un enum en la misma transacción que lo agrega.`
  - `20261115120100_extra_y_gastos_sin_precio.sql` hace tres cosas:
    1. `create or replace function privado.categoria_de(...)`, igual a la de `20261113204329_reservas_y_pagos.sql:65-72` pero con `when 'extra' then 'otros'` antes del `else`;
    2. `alter table public.gastos alter column total_cents drop not null;`
    3. `alter table public.gastos add constraint gastos_total_solo_sin_reserva check (total_cents is not null or reserva_id is null);`

  El `check (total_cents > 0)` de la columna se deja como está, porque con `null` también pasa.
- [ ] **Step 5: Aplicar y probar.** Correr `supabase migration up`, y después `pnpm test:db`. Tienen que pasar todos los archivos, el 090 incluido.
- [ ] **Step 6: Regenerar los tipos.** Desde Bash, `supabase gen types --lang typescript --local > lib/supabase/tipos.ts`. Revisar `git diff lib/supabase/tipos.ts`: tiene que aparecer `"extra"` en `tipo_reserva` y `total_cents: number | null` en la fila de `gastos`. Si el formato del archivo cambia entero, se deja el que genera la herramienta.
- [ ] **Step 7: Anotar los errores de tipos.** Correr `pnpm typecheck`. Va a fallar en los `Record<TipoReserva, …>` y en todo lo que lee `total_cents`. Se anotan, pero no se arreglan acá: los arreglan las Tareas 2 y 5.
- [ ] **Step 8: Commit** de las dos migraciones, el test y `tipos.ts`, con el mensaje "feat(db): tipo extra y gastos sin precio".

### Task 2: El tipo Extra en la app (§10)

**Files:**
- Modify: `lib/reservas/tipos.ts` (`TIPOS`, `ETIQUETAS_FECHAS`, `CAMPOS_TIPO`)
- Modify: `lib/reservas/agrupar.ts` (`ORDEN`, `ROTULOS`)
- Modify: `lib/pagos/leer.ts` (`categoriaDe`)
- Modify: `app/viajes/[viajeId]/reservas/nueva/page.tsx` (`PASOS`, `LINEA`)
- Modify: `app/viajes/[viajeId]/reservas/[reservaId]/page.tsx` (`EXTREMOS`)
- Test: `lib/reservas/leer.test.ts`, `lib/pagos/leer.test.ts`, `lib/dias/armar.test.ts`, `lib/reservas/agrupar.test.ts`, `e2e/reservas.spec.ts`

**Interfaces:**
- Consumes: `TipoReserva` con `'extra'` (Tarea 1).
- Produces: `TIPOS.extra = { etiqueta: 'Extra', seccion: 'Extras', fechas: 'fecha' }`, `ETIQUETAS_FECHAS.extra = ['Desde', 'Hasta']`, `CAMPOS_TIPO.extra = {}`, sin `HORAS.extra`. `ORDEN` termina en `'extra'`.

- [ ] **Step 1: Tests unit que fallan:**
  - en `lib/reservas/leer.test.ts`, `it('extra sin fechas ni precio')`: `fila('extra', fd({ titulo: 'Seguro de viaje', estado: 'reservada', sin_precio: 'on' }), base)` tiene que dar `toMatchObject({ tipo: 'extra', inicio: null, fin: null, precio_cents: null, sin_precio: true, estado: 'reservada' })`;
  - en `lib/pagos/leer.test.ts`, `expect(categoriaDe('extra')).toBe('otros')`;
  - en `lib/dias/armar.test.ts`, `it('un extra no arma eventos')`: `eventosDe([res('seguro', { tipo: 'extra', inicio: '2027-09-04T00:00:00', fin: '2027-09-18T00:00:00' })])` tiene que dar `[]`;
  - en `lib/reservas/agrupar.test.ts`:
    - con un extra reservado y un parque reservado, `secciones.map((s) => s.titulo)` tiene que terminar en `'Extras'`;
    - `filasComparacion('extra', [res({ titulo: 'A', tipo: 'extra', inicio: '2027-09-04', fin: '2027-09-18' }), res({ titulo: 'B', tipo: 'extra' })]).map((f) => f.rotulo)` tiene que dar `['Precio total', 'Fechas']`.
- [ ] **Step 2: Correrlos.** `pnpm test`. Tienen que fallar los cuatro archivos.
- [ ] **Step 3: Implementar.**
  - `lib/reservas/tipos.ts`: las tres entradas de arriba.
  - `lib/reservas/agrupar.ts`: `'extra'` al final de `ORDEN` y `ROTULOS.extra = ['Fechas']`. "Fechas" muestra Desde y Hasta en un renglón, como en el paquete.
  - `lib/pagos/leer.ts`: `categoriaDe` devuelve `'otros'` para `'extra'`.
  - `nueva/page.tsx`: `{ titulo: 'Otros', tipos: ['extra'] }` al final de `PASOS`, y `LINEA.extra = 'Seguro de viaje, cochecito o lo que quieras tener anotado.'`.
  - `[reservaId]/page.tsx`: `EXTREMOS.extra = ['Desde', 'Hasta']`.
- [ ] **Step 4: Verificar.** `pnpm test` en verde. `pnpm typecheck` ya no marca errores de `TipoReserva`: quedan solo los de `total_cents`, que son de la Tarea 5.
- [ ] **Step 5: e2e** en `e2e/reservas.spec.ts`, `test('un extra con "Ya está pago" queda pago y uno sin precio dice "Todavía sin precio"')`:
  1. Crear un viaje con `nuevoViaje(page)` e ir a `${viaje}/reservas/nueva`. Hacer clic en el link "Extra" de la sección "Otros".
  2. Completar Nombre "Seguro de viaje", marcar "Ya está reservada", poner Precio "300" y elegir el chip "Ya está pago". Hacer clic en "Guardá la reserva".
  3. En `${viaje}/pagos`, el `article` con "Seguro de viaje" contiene "Pago completo".
  4. En `${viaje}/reservas`, la sección "Extras" está visible.
  5. Crear otro extra, "Cochecito", reservado y con "Todavía no tiene precio". En Reservas, su fila dice "Todavía sin precio".
- [ ] **Step 6: Correr el e2e** según las Global Constraints. Tiene que pasar.
- [ ] **Step 7: Commit** con el mensaje "feat(reservas): tipo Extra".

### Task 3: El orden de lo incluido en un paquete (§8)

**Files:**
- Modify: `lib/reservas/agrupar.ts`
- Modify: `app/viajes/[viajeId]/reservas/[reservaId]/page.tsx:73`, `app/viajes/[viajeId]/reservas/[reservaId]/editar/page.tsx:28`
- Test: `lib/reservas/agrupar.test.ts`

**Interfaces:**
- Produces: `export function porDiaYTipo(a: Pick<ReservaRow, 'inicio' | 'tipo' | 'titulo'>, b: Pick<ReservaRow, 'inicio' | 'tipo' | 'titulo'>): number` en `lib/reservas/agrupar.ts`. Ordena así:
  1. por `inicio?.slice(0, 10)`, con los nulos al final;
  2. por el índice del tipo en `ORDEN`;
  3. por `titulo.localeCompare`.

- [ ] **Step 1: Test que falla.** `describe('porDiaYTipo')` ordena estas cinco reservas:
  - `{ titulo: 'Universal Endless Summer', tipo: 'alojamiento', inicio: '2027-09-11T16:00:00' }`
  - `{ titulo: '2-Day Park-to-Park', tipo: 'parque', inicio: '2027-09-11T00:00:00' }`
  - `{ titulo: 'Vuelo', tipo: 'transporte', inicio: '2027-09-11T20:00:00' }`
  - `{ titulo: 'Seguro', tipo: 'extra', inicio: null }`
  - `{ titulo: 'Express Pass', tipo: 'parque', inicio: '2027-09-11T00:00:00' }`

  Tiene que dar `['Vuelo', 'Universal Endless Summer', '2-Day Park-to-Park', 'Express Pass', 'Seguro']`. Aparte, `agruparReservas` deja `incluidas` en ese mismo orden.
- [ ] **Step 2: Correrlo.** `pnpm test lib/reservas/agrupar.test.ts`. Tiene que fallar.
- [ ] **Step 3: Implementar** `porDiaYTipo` y usarlo para ordenar `incluidasDe` en `agruparReservas`. Las secciones siguen con `porInicio`. En la ficha y en editar, agregar `tipo` al `select` y ordenar en JS con `porDiaYTipo` en lugar de `.order('inicio')`. En editar, el select queda `'id, titulo, tipo, inicio'`.
- [ ] **Step 4: Verificar.** `pnpm test` y `pnpm typecheck`, en verde salvo los errores de `total_cents`.
- [ ] **Step 5: Commit** con el mensaje "feat(reservas): lo incluido va por día y tipo".

### Task 4: Las partes de un paquete con los campos de su tipo (§9)

**Files:**
- Create: `app/viajes/[viajeId]/reservas/PartesPaquete.tsx`
- Modify: `app/viajes/[viajeId]/reservas/CamposTransporte.tsx` (prop `prefijo`)
- Modify: `app/viajes/[viajeId]/reservas/FormularioReserva.tsx:178-195` (usa `PartesPaquete` en lugar de `Filas`)
- Modify: `lib/reservas/leer.ts` (saca `enLinea`)
- Test: `lib/reservas/leer.test.ts`, `lib/dias/armar.test.ts`, `e2e/calendario.spec.ts:183-199`, `e2e/reservas.spec.ts`

**Interfaces:**
- Consumes: `ETIQUETAS_FECHAS`, `HORAS`, `MEDIOS`, `TIPOS` (Tarea 2), `CampoRango`, `CampoHora`, `filasN`.
- Produces:
  - `CamposTransporte({ valores, errores, viaje, prefijo = '' })`. Con prefijo, cada `name` y cada clave de `valores` y de `errores` llevan el prefijo adelante: `${prefijo}sentido`, `${prefijo}ida.origen`, etc. Sin prefijo, todo queda igual que hoy.
  - `PartesPaquete({ inicial, errores, viaje }: { inicial: [number, Record<string, string>][]; errores: Record<string, string>; viaje: { inicio: string; fin: string } })`. Arma las claves `incluidas.N.*`.
  - `leerReserva(tipo, form, opciones: { monedaViaje: string; incluida?: boolean })`, sin `enLinea`.

- [ ] **Step 1: Tests unit que fallan** en `lib/reservas/leer.test.ts`:
  - **Se reemplaza** `it('paquete: incluida transporte en línea solo pide titulo')` por `it('paquete: un transporte incluido pide medio y tramos')`. `errs('paquete', fd({ titulo: 'Disney', 'incluidas.0.tipo': 'transporte', 'incluidas.0.titulo': 'Vuelo ida', 'incluidas.0.sentido': 'ida' }), base)` tiene que dar `toMatchObject({ 'incluidas.0.medio': 'Elegí el medio.' })` y además alguna clave `incluidas.0.ida.*`. Antes de escribir el test, mirar en `leerTramosForm` qué clave exacta devuelve el error de "Sale de".
  - `it('paquete: transporte incluido con tramos y horas')` usa los campos `'incluidas.0.tipo': 'transporte'`, `'incluidas.0.medio': 'avion'`, `'incluidas.0.sentido': 'ida_y_vuelta'`, `'incluidas.0.ida.origen': 'Buenos Aires'`, `'incluidas.0.ida.destino': 'Orlando'`, `'incluidas.0.ida.salida_fecha': '2027-09-04'`, `'incluidas.0.ida.salida_hora': '08:10'`, `'incluidas.0.vuelta.origen': 'Orlando'`, `'incluidas.0.vuelta.destino': 'Buenos Aires'` y `'incluidas.0.vuelta.salida_fecha': '2027-09-18'`. Tiene que dar `incluidas[0]` `toMatchObject({ tipo: 'transporte', titulo: 'Buenos Aires ⇄ Orlando', inicio: '2027-09-04T08:10:00' })`, y `incluidas[0].detalles` tiene que tener `ida_y_vuelta: true` y dos tramos.
  - `it('paquete: alojamiento incluido con hora de check-in')` usa `'incluidas.0.tipo': 'alojamiento'`, `'incluidas.0.titulo': 'Art of Animation'`, `'incluidas.0.ciudad': 'Orlando'`, `'incluidas.0.inicio': '2027-09-06'`, `'incluidas.0.inicio_hora': '16:00'` y `'incluidas.0.fin': '2027-09-10'`. Tiene que dar `incluidas[0].inicio === '2027-09-06T16:00:00'`.
  - `it('paquete: un extra incluido sin fechas')` usa `'incluidas.0.tipo': 'extra'` y `'incluidas.0.titulo': 'Express Pass'`. Tiene que dar `incluidas[0]` `toMatchObject({ tipo: 'extra', inicio: null })`.
  - En `lib/dias/armar.test.ts`, `it('un transporte sin tramos (dato viejo) arma la salida con inicio')`: `eventosDe([res('v', { tipo: 'transporte', titulo: 'Vuelo ida', inicio: '2027-09-04T00:00:00' })])` tiene que dar un evento con `texto: 'Salida: Vuelo ida'` y `dia: '2027-09-04'` (Review Focus 3).
- [ ] **Step 2: Correrlos.** `pnpm test`. Tienen que fallar los tres de leer y pasar el de Días, que ya anda: se deja fijado.
- [ ] **Step 3: Sacar `enLinea`** de `leerReserva`: del tipo de `opciones`, de los dos `if` del transporte y de la llamada del paquete. Correr `pnpm test lib/reservas` en verde.
- [ ] **Step 4: Agregar `prefijo` a `CamposTransporte`.** Los ids que arme React Aria dentro tienen que ser únicos por fila. El formulario suelto sigue llamándolo sin prefijo.
- [ ] **Step 5: Crear `PartesPaquete`.** Primero cargar `impeccable` y leer el piso de calidad.
  - **Las filas:** el mismo recuadro punteado de `Filas` (`components/Filas.tsx:22-52`), con `legend` oculto "Parte N", y el botón "Eliminá" con `aria-label` "Eliminá la parte N". "Agregá algo incluido" queda igual.
  - **El estado:** cada fila guarda su tipo. Arranca en `inicial[n].tipo`, o en `''` si no hay.
  - **Los campos**, en este orden:
    1. Tipo: el select con `TIPOS` menos `paquete`, como el `TIPOS_INCLUIBLES` de hoy.
    2. Para un transporte: el select Medio (`incluidas.N.medio`, opciones `MEDIOS`), "Nombre (opcional)" y Ciudad. Para el resto de los tipos: Nombre y Ciudad.
    3. "Cuándo":
       - transporte: `<CamposTransporte prefijo={`incluidas.${n}.`} …/>`;
       - cualquier otro tipo, o ninguno: `CampoRango` con `names` `incluidas.N.inicio` e `incluidas.N.fin`, `etiquetas={ETIQUETAS_FECHAS[tipo] ?? ['Desde', 'Hasta']}`, y debajo los dos `CampoHora` de `HORAS[tipo]` si ese tipo los tiene (`incluidas.N.inicio_hora`, `incluidas.N.fin_hora`), en un `.pair.dos`, como en `FormularioReserva.tsx:102-113`.
  - **Al cambiar el tipo,** se desmontan los campos del tipo anterior. Así no se mandan, y Nombre y Ciudad conservan lo escrito (Review Focus 2).
- [ ] **Step 6: Usar `PartesPaquete`** en `FormularioReserva.tsx`, en lugar del bloque `<Filas … campos={[…]}>` del paquete. La `key={`i${version}`}` se mantiene. Se saca `TIPOS_INCLUIBLES` si ya no lo usa nadie.
- [ ] **Step 7: Actualizar `e2e/calendario.spec.ts:183-199`.** "Borrá la parte 2" pasa a "Eliminá la parte 2". La fila sin tipo sigue diciendo "Desde" y "Hasta", así que el resto del test no cambia.
- [ ] **Step 8: e2e nuevo** en `e2e/reservas.spec.ts`, `test('un paquete con hotel con hora, vuelo de ida y vuelta y un extra')`:
  1. Crear un viaje y abrir `/reservas/nueva?tipo=paquete`. Completar Nombre "Disney" y marcar "Ya está reservada".
  2. **Parte 1:** tipo Alojamiento, "Art of Animation", Ciudad "Orlando", Check-in 06/09/2027, "Hora de check-in (opcional)" 16:00 y Checkout 10/09/2027.
  3. **Parte 2:** elegir primero Alojamiento, escribir el Nombre "Vuelo" y pasar a Transporte. El Nombre sigue diciendo "Vuelo". Completar Medio Avión, "Ida y vuelta", Buenos Aires → Orlando, día de salida 04/09/2027 con hora 08:10, y vuelta Orlando → Buenos Aires el 18/09/2027.
  4. **Parte 3:** tipo Extra, "Express Pass".
  5. Hacer clic en "Guardá la reserva". La ficha muestra las tres partes en este orden: "Vuelo", "Art of Animation", "Express Pass".
  6. En `${viaje}/dias`, el día 4 tiene "Salida a Orlando" a las 08:10, y en ninguna parte de Días aparece "Express Pass".
- [ ] **Step 9: Verificar.** `pnpm test`, `pnpm typecheck` (salvo `total_cents`) y los dos specs e2e en verde. Mirar el formulario a 390 y a 1280px: la fila de un transporte es más larga, pero se tiene que leer igual que las otras.
- [ ] **Step 10: Commit** con el mensaje "feat(reservas): cada parte de un paquete con los campos de su tipo".

### Task 5: "Algo por pagar" sin precio: leer, guardar y la cuenta (§11)

**Files:**
- Modify: `lib/pagos/leer.ts` (`leerGasto`)
- Modify: `lib/pagos/armar.ts` (`armarPagos`, nueva `notaSinPrecio`)
- Modify: `lib/resumen.ts`
- Modify: `app/viajes/[viajeId]/pagos/acciones.ts` (`crearGasto`, `editarGasto`)
- Modify: `app/viajes/[viajeId]/reservas/page.tsx:116`, `app/viajes/[viajeId]/reservas/[reservaId]/page.tsx`, y todo lugar que marque `pnpm typecheck` por `total_cents`
- Test: `lib/pagos/leer.test.ts`, `lib/pagos/armar.test.ts`, `lib/resumen.test.ts`

**Interfaces:**
- Consumes: `GastoRow['total_cents']: number | null` (Tarea 1).
- Produces:
  - `leerGasto(form, monedaViaje)` devuelve `fila.total_cents: number | null`. Con `sin_precio` marcado devuelve `total_cents: null`, no pide Total, y la moneda es `t('moneda') || monedaViaje`.
  - `export type SinPrecio = { tipo: 'gasto' | 'reserva'; id: string; titulo: string; inicio: string | null; fin: string | null; fechaLimite: string | null }` en `lib/pagos/armar.ts`.
  - `armarPagos` devuelve además `sinPrecio: SinPrecio[]`, con las reservas reservadas, no incluidas, `sin_precio` y sin gasto, más los gastos con `total_cents == null`. Van ordenados por `inicio ?? fechaLimite` con los nulos al final, y después por `titulo`. `sinCosto` pasa a ser solo las reservas sin gasto y **sin** `sin_precio`. `compras`, `totales`, `vencen` y `cobros` dejan afuera los gastos sin total.
  - `export function notaSinPrecio(items: SinPrecio[]): string | null` en `lib/pagos/armar.ts`.
  - `armarResumen` devuelve `notaSinPrecio: string | null` en lugar de `sinPrecio: number`.

- [ ] **Step 1: Tests que fallan.**
  - `lib/pagos/leer.test.ts`: `leerGasto(fd({ concepto: 'Seguro de viaje', sin_precio: 'on', total: '' }), 'USD')` tiene que dar `{ ok: true, fila: { concepto: 'Seguro de viaje', categoria: 'otros', total_cents: null, moneda: 'USD', fecha_limite: null, en_alojamiento: false } }`. Además, sin `sin_precio` y sin total, el error de `total` tiene que seguir siendo 'Poné el total.'.
  - `lib/pagos/armar.test.ts`, con un `{ ...gasto('g-s', 'Seguro de viaje', null as unknown as number, { fecha_limite: '2026-11-20' }), pagos: [] }` dentro de `base.gastos` y una reserva `reserva('r-x', 'Airboat', { tipo: 'excursion', sin_precio: true, inicio: '2027-09-08' })`:
    - `totales` es igual que sin el gasto;
    - `compras` y `vencen` no tienen `'g-s'` (Review Focus 1);
    - `sinPrecio.map((x) => [x.tipo, x.id])` da `[['reserva', 'r-x'], ['gasto', 'g-s']]`, porque el orden es por fecha, con `'2027-09-08'` y `'2026-11-20'`;
    - `sinCosto` no tiene `'r-x'`.
  - `lib/pagos/armar.test.ts`, `describe('notaSinPrecio')` (Review Focus 4):
    - `[]` da `null`;
    - una reserva da `'No incluye la reserva que todavía no tiene precio.'`;
    - dos reservas dan `'No incluye 2 reservas que todavía no tienen precio.'`;
    - un gasto da `'No incluye la compra que todavía no tiene precio.'`;
    - una reserva y un gasto dan `'No incluye 2 compras que todavía no tienen precio.'`.
  - `lib/resumen.test.ts`: con un gasto sin total, `notaSinPrecio` es `'No incluye la compra que todavía no tiene precio.'` y `proximoVence` no es ese gasto.
- [ ] **Step 2: Correrlos.** `pnpm test`. Tienen que fallar.
- [ ] **Step 3: Implementar** `leerGasto`, `armarPagos` (filtrando con un type guard `g.total_cents != null`, sin `!`), `notaSinPrecio` y `armarResumen`.
- [ ] **Step 4: Las acciones.** `editarGasto` rechaza pasar a sin precio un gasto con pagos, con `errores.sin_precio = 'Tiene pagos cargados: eliminalos primero o dejale el precio.'`. `crearGasto` con `reservaId` ignora `sin_precio`: un gasto de una reserva siempre tiene total, así que se lee como si no estuviera marcado.
- [ ] **Step 5: Que `pnpm typecheck` quede en verde.** Donde se dibuja el talón de una reserva (`reservas/page.tsx:116` y la ficha), se filtra con `total_cents != null`. Si `tsc` marca lugares que este plan no nombra, se resuelven con la misma regla: un gasto sin total nunca tiene talón, ni cuenta, ni vence.
- [ ] **Step 6: Verificar.** `pnpm test` y `pnpm typecheck` en verde.
- [ ] **Step 7: Commit** con el mensaje "feat(pagos): algo por pagar sin precio no suma y se cuenta en la nota".

### Task 6: Formulario del gasto y el desplegable "Todavía sin precio" (§11)

**Files:**
- Modify: `app/viajes/[viajeId]/pagos/FormularioGasto.tsx`
- Modify: `app/viajes/[viajeId]/pagos/gasto/nuevo/page.tsx`, `app/viajes/[viajeId]/pagos/gasto/[gastoId]/page.tsx`
- Modify: `app/viajes/[viajeId]/pagos/page.tsx:40-90`, `app/viajes/[viajeId]/page.tsx:116-118`
- Modify: `app/talon.css` (solo si `.nocost` necesita algo para el segundo desplegable)
- Test: `e2e/pagos.spec.ts`

**Interfaces:**
- Consumes: `SinPrecio`, `notaSinPrecio`, `armarPagos().sinPrecio` y `armarResumen().notaSinPrecio` (Tarea 5).
- Produces: `FormularioGasto` con la prop `conSinPrecio?: boolean`.

- [ ] **Step 1: e2e que falla,** `test('algo por pagar sin precio y una reserva sin precio van en "Todavía sin precio"')`:
  1. Crear un viaje. En `${pagos}/gasto/nuevo`, completar "Qué es" con "Seguro de viaje", marcar "Todavía no tiene precio" y comprobar que "Total" y "Moneda" no se ven. Poner "Fecha límite de pago (opcional)" en 04/09/2027 y hacer clic en "Guardá el gasto".
  2. Crear una reserva de excursión "Airboat", reservada, con "Todavía no tiene precio".
  3. En Pagos se ve "Todavía sin precio (2)". Al abrirlo:
     - la fila del seguro dice "vence el" y tiene el link "Agregá el precio";
     - no hay ningún `article` con "Seguro de viaje";
     - no hay tira "Vence".

     Todavía no hay ninguna compra con precio, así que no hay pase de total ni nota. La mezcla "2 compras" queda probada en el unit de `notaSinPrecio`.
  4. "Agregá el precio" del seguro lleva a editar el gasto. Ahí, desmarcar la casilla, poner Total "300" y guardar. El `article` "Seguro de viaje" aparece con su talón, se ve "Todavía sin precio (1)", y la nota del total dice "No incluye la reserva que todavía no tiene precio.".
  5. "Agregá el precio" de Airboat lleva a `/reservas/{id}/editar`.
  6. El Resumen del viaje dice "No incluye la reserva que todavía no tiene precio.".
- [ ] **Step 2: Correrlo.** Tiene que fallar.
- [ ] **Step 3: Implementar.** Primero cargar `impeccable` y leer el piso de calidad.
  - **`FormularioGasto`:** con `conSinPrecio`, debajo de "Qué es" va `<label className="check"><input type="checkbox" name="sin_precio" …/> Todavía no tiene precio</label>`. Marcada, no se dibujan Total ni Moneda. Su error (`e.sin_precio`) va en un `<small role="alert">` debajo.
  - **`nuevo/page.tsx`:** pasa `conSinPrecio` solo si no hay `?reserva=`.
  - **`[gastoId]/page.tsx`:** pasa `conSinPrecio={!g.reserva_id}`. El `inicial` queda con `total: g.total_cents == null ? '' : formatNumero(g.total_cents)` y `sin_precio: g.total_cents == null ? 'on' : ''`.
  - **`pagos/page.tsx`:** "Sin costo cargado" usa el `sinCosto` nuevo. Debajo va `<details className="nocost">` con `<summary>Todavía sin precio ({n})</summary>`. Cada `li` lleva `<b>{titulo}</b>` y, en `mute sm`, una de dos cosas: ` · {rangoCorto(inicio, fin ?? inicio)}` en una reserva, o ` · vence el {diaCorto(fechaLimite)}` en un gasto. Al lado va `<Link className="tap" href=…>Agregá el precio</Link>`: a `/viajes/{id}/pagos/gasto/{id}` en un gasto, y a `/viajes/{id}/reservas/{id}/editar` en una reserva. La frase de "sin precio" del total pasa a `notaSinPrecio(sinPrecio)`. La de "sin costo cargado" queda igual.
  - **`app/viajes/[viajeId]/page.tsx`:** el bloque de las líneas 116-118 usa `r.notaSinPrecio`.
- [ ] **Step 4: Verificar.** El e2e nuevo y todo `e2e/pagos.spec.ts` en verde. Si algo de `pagos.spec.ts` no depende de esta tarea, no se toca. Mirar Pagos con los dos desplegables a 390 y a 1280px.
- [ ] **Step 5: Commit** con el mensaje "feat(pagos): desplegable Todavía sin precio y casilla en el gasto".

### Task 7: Detalles de formularios: rótulo, aire de los chips, rango y voucher (§1-§4)

**Files:**
- Modify: `app/viajes/[viajeId]/reservas/FormularioReserva.tsx:65-77`
- Modify: `app/talon.css:154` (`.field > legend`), `:184-192` (`.rango`), `:287-288` y `:350` (`.adjunto`)
- Modify: `components/BorrarAdjunto.tsx` (solo la estructura: el texto es de la Tarea 9)
- Test: `e2e/pagos.spec.ts:39`

- [ ] **Step 1: El rótulo del transporte.** "Nombre (opcional: sale de los tramos)" pasa a "Nombre (opcional)". Debajo va `<small id="nombre-ayuda" className="mute">Si lo dejás vacío, se arma con el recorrido: Buenos Aires → Miami.</small>`, atado con `aria-describedby="nombre-ayuda"`. Hay que pasarle el atributo a `Campo` si lo acepta (ya lo usa `FormularioNombre`). En `e2e/pagos.spec.ts:39`, `getByLabel('Nombre (opcional)')`.
- [ ] **Step 2: El aire de los chips.** Cargar `impeccable` y leer el piso de calidad. Después, que `fieldset.field > legend` quede a 6px de lo que tiene abajo, con un solo cambio en `talon.css`. Mirar:
  - "Estado" y "Cómo se paga" en una reserva;
  - "Tipo de viaje" en un transporte;
  - "Pagó" en la hoja de pago, donde su rótulo queda a la altura del de la fecha;
  - "Categoría (opcional)" en la hoja del gasto del día.
- [ ] **Step 3: El rango.** Desde 768px, los dos extremos miden lo mismo. El botón del calendario va dentro de la mitad de Hasta, y el filete del medio cae en el centro, alineado con el hueco del `.pair.dos` de las horas de abajo. En el celu no cambia nada. Mirar el rango en una reserva de alojamiento con horas, en una parte de paquete (Tarea 4) y en crear viaje.
- [ ] **Step 4: El voucher con nombre largo.** El nombre se parte en renglones y "Borrá" (en la Tarea 9 pasa a "Eliminá") queda entero, dentro de la tarjeta, alineado con el primer renglón. El flex item hoy es el `<form>` de `BorrarAdjunto`, así que el `margin-right: -12px` de `.adjunto .linkbtn` se va o se compensa sin que el botón se salga de la tarjeta. Un error al eliminar va debajo, sin desarmar la fila. Para probarlo, subir un PDF llamado "Reserva de viaje 04 septiembre para LEANDRO MARTIN GIANDO BAGNARELLI.pdf" y mirarlo a 390, 768 y 1280px. Si partido no queda bien, se corta en un renglón con `text-overflow: ellipsis`.
- [ ] **Step 5: Verificar.** `pnpm test:e2e --workers=1 --project=chromium e2e/pagos.spec.ts e2e/adjuntos.spec.ts e2e/calendario.spec.ts` en verde, con las capturas de los pasos 2 a 4 a la vista.
- [ ] **Step 6: Commit** con el mensaje "fix(formularios): rótulo del transporte, aire de los chips, rango parejo y voucher largo".

### Task 8: El calendario dentro de una hoja (§7)

**Files:**
- Modify: `components/Fecha.tsx` (donde esté la causa)
- Test: `e2e/calendario.spec.ts`

- [ ] **Step 1: Cargar `superpowers:systematic-debugging`** y seguirla. Sin causa confirmada no se toca código.
- [ ] **Step 2: e2e que reproduce el error,** `test('a 1280px el calendario de la hoja de pago abre pegado a su campo')`. Con `page.setViewportSize({ width: 1280, height: 800 })`:
  1. Crear una compra con precio y abrir su hoja con "Cargá un pago".
  2. Guardar la posición del título de la hoja (`dialog.getByRole('heading').first()`).
  3. Abrir el calendario del campo de fecha de la hoja.
  4. Comprobar:
     - el `boundingBox()` del calendario empieza a 16px o menos debajo (o arriba) del campo y queda dentro del viewport;
     - el título de la hoja sigue visible (`toBeInViewport()`);
     - la `y` del título cambió a lo sumo lo que mide el calendario.
- [ ] **Step 3: Correrlo.** Tiene que fallar como en las capturas 9 y 10: la hoja se vacía y el calendario aparece corrido.
- [ ] **Step 4: Buscar la causa y arreglarla en un solo lugar** de `components/Fecha.tsx`, que comparten todas las hojas. Se mira cómo React Aria calcula la posición con `UNSTABLE_portalContainer` y `boundaryElement` dentro de un `<dialog>` centrado, y qué hace `traer` con `scrollIntoView`. Escribir la causa en una línea en el mensaje del commit.
- [ ] **Step 5: Verificar.**
  - El e2e nuevo pasa.
  - Repetirlo a 390x844.
  - Todo `e2e/calendario.spec.ts`, `e2e/dias.spec.ts` y `e2e/pagos.spec.ts` en verde.
  - Mirar a mano, a 1280px, el calendario en la hoja del gasto del día, en la del plan y en "Ya está pago" / "Se cobra solo" de "Reservá".
- [ ] **Step 6: Commit** con el mensaje "fix(fecha): el calendario de una hoja abre junto a su campo", con la causa en el cuerpo.

### Task 9: "Borrá" pasa a "Eliminá" (§5)

**Files:**
- Modify: los textos de la tabla de §5, que están en
  - `app/not-found.tsx:11` y `app/viajes/[viajeId]/not-found.tsx:11`;
  - `app/viajes/acciones.ts:43`;
  - `app/viajes/[viajeId]/dias/acciones.ts:55,63`, `dias/Dias.tsx:150` y `dias/HojaPlan.tsx`;
  - `app/viajes/[viajeId]/editar/page.tsx:43`;
  - `app/viajes/[viajeId]/pagos/acciones.ts:60,61,114,115,165,166` y `pagos/gasto/[gastoId]/page.tsx:30`;
  - `app/viajes/[viajeId]/reservas/acciones.ts:155,194` y `reservas/[reservaId]/page.tsx:122,124,238`;
  - `components/HojaPago.tsx`, `components/HojaGastoViaje.tsx`, `components/BorrarAdjunto.tsx` y `components/Filas.tsx`;
  - y todo botón "Borrá …" en JSX.
- Modify: `DESIGN.md:483` y `:496`, y las menciones de "Borrá …" en DESIGN.md (líneas 329, 341, 379, 390, 404, 419 y 444).
- Test: `e2e/adjuntos.spec.ts`, `e2e/dias.spec.ts`, `e2e/calendario.spec.ts` y todo spec que nombre esos textos.

- [ ] **Step 1: Cambiar los textos** según la tabla de §5. Algunos que no están en la tabla:
  - `'¿Borrar "X"?'` del gasto pasa a `'¿Eliminás "X"?'`;
  - "Plan borrado: …", "Pago borrado de …" y "Gasto borrado: …" pasan a "… eliminado …";
  - los `aria-label` "Borrá {nombre}" y "Borrá {quitar} {n}" pasan a "Eliminá …".

  Los textos de logs internos ('adjuntos sin borrar de Storage', 'portada anterior no borrada') no cambian.
- [ ] **Step 2: Actualizar DESIGN.md.**
  - La regla de la línea 483 queda así: `**Do** decí "Eliminá" para quitar algo ("Eliminá el pago", "Eliminá el tramo 2", "Eliminalo"), y "Eliminá del viaje" para una persona ("¿Eliminamos a Chiara del viaje?").`
  - La 496 queda así: `**Don't** escribas "Borrá", "Sacá" ni "Sacalo".`
  - En el resto de las menciones, "Borrá" pasa a "Eliminá" y "borrado" a "eliminado".
- [ ] **Step 3: Actualizar los e2e** que buscan esos textos. Cada línea que encuentre `grep -rnE "Borr(á|alo|ado|ando|ás|amos)" e2e` cambia a su forma con "Elimin". Los nombres de tests y los comentarios pueden quedar.
- [ ] **Step 4: Comprobar.** `grep -rnE "Borr(á|a |alo|alos|ado|ada|ando|ás|amos|an )|[^a-zA-Z]borr(ar|ado|an |alos)" app components lib --include=*.tsx --include=*.ts` tiene que devolver solo identificadores (`BorrarAdjunto`, `errorBorrar`, `setErrorBorrar`, `avisoBorrar`, `borrarPago`…) y los dos textos de log.
- [ ] **Step 5: Verificar.** `pnpm test` y `pnpm test:e2e --workers=1 --project=chromium` (todo chromium) en verde.
- [ ] **Step 6: Commit** con el mensaje "fix(textos): Borrá pasa a Eliminá".

### Task 10: La tuerca (§6)

**Files:**
- Modify: `components/Barra.tsx:41`
- Modify: `app/talon.css:48` (`.ajustes`)
- Test: `e2e/viajes.spec.ts`

- [ ] **Step 1: e2e que falla:** en un viaje, `page.getByRole('link', { name: 'Ajustes del viaje' })` lleva a `/viajes/{id}/editar`, y en la barra no hay ningún link con el texto "Ajustes" a secas.
- [ ] **Step 2: Correrlo.** Tiene que fallar.
- [ ] **Step 3: Implementar.** Cargar `impeccable` y leer el piso de calidad.
  - El link sigue siendo `.ajustes.solo-red`, y ahora lleva `aria-label="Ajustes del viaje"` y `title="Ajustes del viaje"`.
  - Adentro va el SVG `settings` de Lucide en línea, con `className="ico"` y `aria-hidden="true"`. El path está en `IntegrantesB.dc.html` del Artifact, o en la maqueta del scratchpad `talon-opciones/project/IntegrantesB.dc.html`.
  - En CSS: `.ajustes` mide 44x44, es `display:grid;place-items:center`, tiene `color:var(--ink2)` y pasa a `var(--ink)` en hover. `.ajustes .ico` mide 20px en la compu y 22px en el celu. Queda en el mismo lugar del DOM de hoy.
  - Si alguna regla de `:focus-visible` dependía del texto, que el foco se siga viendo.
- [ ] **Step 4: Verificar.** El e2e pasa. Mirar la barra a 390 y a 1280px, y sin conexión (no aparece).
- [ ] **Step 5: Commit** con el mensaje "feat(barra): la tuerca de Ajustes".

### Task 11: Mis viajes sin viajes: el pase de bienvenida (§12)

**Files:**
- Modify: `app/page.tsx:62-66`
- Modify: `app/talon.css` (clases nuevas al lado de `.pase-entrada`, `.pasos` y `.paso`, en `:525-561`)
- Test: `e2e/viajes.spec.ts`

- [ ] **Step 1: e2e que falla,** `test('Mis viajes sin viajes muestra el pase de bienvenida')`:
  1. Entrar con un mail nuevo.
  2. Se ven el heading "Armá tu primer viaje" (la parte "Hola, Caro." va en el mismo `h2`, así que se busca con `toContainText`), la lista con "Creá el viaje", "Sumá a quien viaja con vos" y "Cargá reservas y pagos", y el texto "¿Te invitaron a un viaje?".
  3. El link "Creá un viaje" lleva a `/viajes/nuevo`.
- [ ] **Step 2: Correrlo.** Tiene que fallar.
- [ ] **Step 3: Implementar.** Primero cargar `impeccable`, leer el piso de calidad y abrir `Main.dc.html` y `MisViajesCompu.dc.html` del Artifact https://claude.ai/artifact/Nhgwydv7X8WbaTXaPraUT2 (o del scratchpad `talon-opciones/project/`). El markup, los textos y las medidas salen de §12. Se reusa el pase del login (`.pase-entrada`, `.pase-cabeza`, `.pasos`):
  - **El titular:** un `h2` con tres `span`, "Hola, {nombre}.", "Armá tu" y "primer viaje". En la compu, los dos últimos van en un renglón. Sin nombre, solo "Armá tu primer viaje".
  - **Los pasos:** un `ol` con tres `li`, separados por un filete punteado en `--rule`. "Creá un viaje" es un `Link className="btn solid alto wide solo-red"`. Los pasos 2 y 3 van en tinta suave.
  - **Debajo:** un `p.free` con `<b>¿Te invitaron a un viaje?</b> Abrí el link que te mandaron: entrás directo y el viaje aparece acá.`.
  - **En la compu:** el pase mide 520px de ancho, va centrado y queda a 40px de la barra.
  - **Lo que queda igual:** el aviso de invitación inválida va arriba, y "Entrás como…" y `<Salir />` abajo.
- [ ] **Step 4: Verificar.**
  - El e2e nuevo pasa. `e2e/viajes.spec.ts`, `e2e/login.spec.ts` y `e2e/nombre.spec.ts` siguen en verde: usan `getByRole('link', { name: 'Creá un viaje' }).first()`.
  - Capturas a 390, 768 y 1280px.
  - Una captura con `document.documentElement.dataset.sinRed = ''`: el pase se ve y no queda un hueco donde iba el botón (Review Focus 5).
- [ ] **Step 5: Commit** con el mensaje "feat(mis-viajes): pase de bienvenida cuando no hay viajes".

### Task 12: Integrantes: el pase de invitación (§13)

**Files:**
- Modify: `app/viajes/[viajeId]/integrantes/page.tsx`
- Modify: `app/viajes/[viajeId]/integrantes/FormularioNombre.tsx`
- Modify: `components/CopiarLink.tsx`
- Create: `components/CompartirLink.tsx`
- Modify: `app/talon.css`
- Test: `e2e/invitacion.spec.ts`

**Interfaces:**
- Produces:
  - `CompartirLink({ link, titulo }: { link: string; titulo: string })`, un client component. Dibuja "Compartí el link" (sólido, 52px, con el ícono `share` de Lucide) solo si `typeof navigator.share === 'function'`. Al tocarlo llama a `navigator.share({ title: titulo, url: link })`.
  - `CopiarLink({ link, solido }: { link: string; solido?: boolean })`.
  - `FormularioNombre({ viajeId, nombre })`, ahora dentro de un `<details>`.

- [ ] **Step 1: e2e que falla,** en `e2e/invitacion.spec.ts`. Cada paso es un `test` o va dentro del flujo de invitación que ya existe:
  1. Quien organiza y está solo ve el heading "Sumá a quien viaja con vos" antes del heading "Viajan". Se compara el orden en el DOM con `compareDocumentPosition`.
  2. El campo "Link de invitación" (`readonly`) tiene un valor que empieza con `localhost:3000/invitacion/` o `127.0.0.1:3000/invitacion/`: el valor que se ve no lleva `https://` ni `http://`.
  3. "Copiá el link" pone el link completo en el portapapeles. Se usa `context.grantPermissions(['clipboard-read', 'clipboard-write'])` y se lee con `navigator.clipboard.readText()`.
  4. "Cambiá tu nombre en este viaje" abre "Tu nombre en este viaje". Se pone "Chiari", se hace clic en "Guardá", y la fila dice "Chiari" y "vos · organiza".
  5. Cuando entra la segunda persona, quien organiza ve "Viajan" antes que el pase, y "Eliminá del viaje" en la fila de la otra persona.
  6. La persona que no organiza no ve "Sumá a quien viaja con vos".
- [ ] **Step 2: Correrlo.** Tiene que fallar.
- [ ] **Step 3: Implementar.** Primero cargar `impeccable`, leer el piso de calidad y abrir `IntegrantesB.dc.html` y `IntegrantesCompu.dc.html`. Los textos y las medidas salen de §13:
  - **El pase:** `section` con la banda celeste. La cabecera tiene el nombre del viaje y "Pase de invitación" (`.pase-clase`). El `h2` dice "Sumá a quien viaja con vos" y la bajada, "Le mandás este link: entra con su mail y queda en el viaje."
  - **La perforación:**
    - el `input readonly` con `aria-label="Link de invitación"` y `value={link.replace(/^https?:\/\//, '')}`;
    - `CompartirLink` y `CopiarLink`. Sin `navigator.share`, Copiá pasa a sólido y va al lado del input desde 768px;
    - el `Confirmar` de "Generá un link nuevo" con su `texto` de hoy, seguido de `<span className="mute">(el anterior deja de andar)</span>`.

    Sale el `<p>` duplicado "El link anterior deja de funcionar.".
  - **"Viajan":** un `h2` de sección y un pase con una fila por integrante. Cada fila tiene el nombre y, en tinta suave, "vos · organiza", "vos" u "organiza". Para quien organiza, el `Confirmar` de "Eliminá del viaje" va en cada fila de alguien que no organiza. En la fila propia va `FormularioNombre`: un `<details>` cuyo `<summary>` es "Cambiá tu nombre en este viaje" y que adentro tiene el campo, la ayuda y "Guardá" (sólido, del ancho del texto). "Cancelar" cierra el `details`. Al guardar bien, el `details` se cierra, y el foco pasa al campo cuando se abre.
  - **El orden:** con `integrantes.length === 1` y quien organiza, primero el pase y después "Viajan". Si no, al revés.
  - **El texto de compartir:** `titulo` es el nombre del viaje y el link va completo, con `https://`.
- [ ] **Step 4: Verificar.**
  - `e2e/invitacion.spec.ts` y `e2e/nombre.spec.ts` en verde.
  - Capturas de quien organiza solo, de quien organiza con dos integrantes y de quien no organiza, a 390, 768 y 1280px.
  - Mirar a mano, en el celu (o con `navigator.share` simulado), que aparezca "Compartí el link".
- [ ] **Step 5: Commit** con el mensaje "feat(integrantes): pase de invitación y lista de quienes viajan".

### Task 13: DESIGN.md, revisión de diseño y la suite completa (§14, Pruebas)

**Files:**
- Modify: `DESIGN.md` (Campos, Campo de fecha, Formulario de reserva, Compra y lista de pagos, Barra, una sección "Mis viajes sin viajes" y otra "Pase de invitación" junto a "Entrada (`/login`)")

- [ ] **Step 1: Escribir en DESIGN.md lo que quedó construido** (no lo que dice el plan):
  - el aire del `legend`;
  - el rango mitad y mitad;
  - la ayuda del nombre del transporte;
  - las partes de un paquete con los campos de su tipo;
  - el tipo Extra y su sección;
  - "Todavía sin precio" en Pagos y la casilla del gasto;
  - la tuerca;
  - las dos pantallas nuevas.
- [ ] **Step 2: Capturas a 390, 768 y 1280px** de todo lo que lista Pruebas → Visual del spec. Revisarlas con `impeccable` en modo `critique`, sobre las pantallas tocadas. Arreglar lo que salga y volver a capturar una sola vez.
- [ ] **Step 3: La suite completa.** `pnpm typecheck`, `pnpm test`, `pnpm test:db` (local) y `pnpm test:e2e --workers=1 --project=chromium`, todo en verde. Después, `pnpm test:e2e --workers=1 --project=iphone`. El proyecto `sin-conexion` arma un build aparte en el 3100: se corre si `e2e/sin-conexion.spec.ts` toca algo de esta pasada, y si no, se dice que no se corrió.
- [ ] **Step 4: Commit** con el mensaje "docs(design): pasada de escritorio".

### Task 14: Publicar (solo con el ok del usuario)

- [ ] **Step 1: Pedirle el ok al usuario.** Mostrarle qué se va a publicar (`git log main..pasada-escritorio --oneline`), avisarle que hay dos migraciones para la nube y esperar su respuesta.
- [ ] **Step 2: Comprobar la organización.** `supabase orgs list` tiene que mostrar "Talón". Si no, se frena y se le avisa.
- [ ] **Step 3: Subir las migraciones.** `supabase db push`, primero con `--dry-run`: tiene que listar solo `20261115120000_tipo_extra.sql` y `20261115120100_extra_y_gastos_sin_precio.sql`. Después, sin `--dry-run`.
- [ ] **Step 4: Publicar.** Hacer merge de la rama a `main` y `git push`. Vercel publica en https://talon-sigma.vercel.app.
- [ ] **Step 5: Probar en producción.** Abrir producción y crear un extra en el viaje "Prueba e2e". Si el usuario no quiere datos nuevos ahí, solo se abren Reservas, Pagos e Integrantes y se comprueba que cargan. Contarle al usuario qué se probó y qué no.
