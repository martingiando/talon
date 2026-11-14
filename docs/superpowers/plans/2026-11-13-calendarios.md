# Calendarios con cara de Talón — plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reemplazar los selectores de fecha nativos por campos propios sobre React Aria Components, estilados con Talón. Desde y Hasta se eligen en un mismo calendario de rango, que abre donde quedó Desde (o en el mes del viaje).

**Architecture:** `lib/fechaAria.ts` convierte entre el texto ISO que ya usan los formularios y los valores de `@internationalized/date`. `components/Fecha.tsx` exporta dos campos:
- `CampoFecha`: un `DatePicker` de React Aria.
- `CampoRango`: dos `DateField` independientes, cada uno con su `name`, más un botón que abre un `Popover` con un `RangeCalendar` compartido.

Los formularios mandan los mismos `name` con ISO. El servidor no cambia.

**Tech Stack:** Next 16.4.6 (App Router, Server Actions con `useActionState`), React 19, `react-aria-components` 1.22.x, `@internationalized/date`, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-11-13-calendarios-design.md`

## Global Constraints

- Leé la guía de Next que corresponda en `node_modules/next/dist/docs/` antes de escribir código (AGENTS.md). Es Next 16 y tiene cambios.
- Dependencias nuevas: solo `react-aria-components` (^1.22.1) y `@internationalized/date`, con `pnpm add`. Ninguna otra.
- Doc de React Aria en markdown, leela antes de usar un componente: `https://react-aria.adobe.com/<Componente>.md` (DatePicker, DateField, RangeCalendar, Calendar, Popover, DialogTrigger, I18nProvider). Hay copias en `C:\Users\User\AppData\Local\Temp\claude\5c3f3aaba7be2c79\9692320a-d0ae-4e40-b31f-7e4a1684e70a\scratchpad\ra-docs\`.
- Todo campo de fecha va dentro de `I18nProvider locale="es-AR"`, con `hourCycle={24}` cuando lleva hora.
- `validationBehavior="aria"`. Los errores siguen viniendo del servidor: `error` → `isInvalid` + `<small role="alert">{error}</small>`, igual que `components/Campo.tsx`.
- Los valores que entran (`defaultValue`) pueden tener 10 (`2027-09-04`), 16 (`2027-09-04T08:10`) o 19 caracteres (`2027-09-04T08:10:00`). Lo que se manda por `name` es lo que serializa React Aria (`toString()`), que `lib/reservas/leer.ts` (`dt`), `lib/viajes.ts` y `lib/pagos/leer.ts` ya aceptan. No toques el servidor.
- Las etiquetas visibles no cambian: Desde/Hasta, Válida desde/Válida hasta, Retiro/Devolución, Encuentro/Hasta, Sale/Llega, "Fecha límite de pago (opcional)", Fecha.
- Copia nueva en voseo: el botón del calendario se llama "Elegí en el calendario" (aria-label).
- Estilo solo con los tokens de `app/talon.css`:
  - campo de 48px, cada objeto tocable de al menos 44px;
  - foco visible con `:focus-visible` / `[data-focus-visible]`;
  - movimiento con `--ease`, y nada animado bajo `prefers-reduced-motion: reduce`.
- No corras `pnpm build`: pisa `.next`, que usa el server de la red local de la pareja (192.168.0.57:3000). Los e2e corren contra el dev server de `localhost:3000` (Playwright `reuseExistingServer`).
- Cada commit termina con:
  ```
  Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
  Claude-Session: https://claude.ai/code/session_01UEXEjJcG9X69MfsF8oEiAw
  ```
- Nunca `supabase db reset`.

## Review Focus

1. **Editar una reserva que tiene solo Desde (o solo Hasta)** conserva esa fecha y deja la otra vacía. Hoy es posible, y perderla sería pérdida de datos. Lo cubre el e2e de Task 2.
2. **Tras un error del servidor** (por ejemplo, Nombre vacío), las fechas que escribiste siguen en sus campos. Lo cubre el e2e de Task 1.
3. **Hasta anterior a Desde escrito a mano** sigue mostrando el error del servidor junto a Hasta, con `aria-invalid`. Lo cubre el e2e de Task 1.
4. **Elegir el rango en el calendario de un campo con hora** conserva la hora que ya estaba escrita. Si no había, pone 00:00 y deja el foco en la hora de Desde. Lo cubre el e2e de Task 2.
5. **Editar un pago existente** muestra su fecha, y si la cambiás, se guarda la nueva. Lo cubre el e2e de Task 3.

---

### Task 1: Conversión, componentes, estilo y formulario de viaje

**Files:**
- Create: `lib/fechaAria.ts`, `lib/fechaAria.test.ts`, `components/Fecha.tsx`
- Modify: `package.json` / `pnpm-lock.yaml` (pnpm add), `app/talon.css`, `app/viajes/FormularioViaje.tsx:31-34`, `DESIGN.md` (sección de componentes), `e2e/ayudantes.ts`
- Modify (e2e que cargan las fechas del viaje): `e2e/adjuntos.spec.ts:11-12`, `e2e/invitacion.spec.ts:9-10`, `e2e/pagos.spec.ts:9-10`, `e2e/reservas.spec.ts:9-10,77-78,128-129,156-157`, `e2e/resumen.spec.ts:9-10`, `e2e/viajes.spec.ts:10-11`

**Interfaces:**
- Produces:
  - `aValorAria(iso: string, conHora: boolean): CalendarDate | CalendarDateTime | null`
  - `aISO(v: DateValue | null, conHora: boolean): string`. Devuelve `''`, `'YYYY-MM-DD'` o `'YYYY-MM-DDTHH:mm'`.
  - `CampoFecha(p: { etiqueta: string; name: string; defaultValue?: string; value?: string; onChange?: (iso: string) => void; conHora?: boolean; mesInicial?: string; error?: string })`
  - `CampoRango(p: { etiquetas: [string, string]; names: [string, string]; defaultValues?: [string, string]; conHora?: boolean; mesInicial?: string; errores?: [string?, string?] })`
  - El e2e helper `ponerFecha(page: Page, etiqueta: string, valor: string, opciones?: { exact?: boolean }): Promise<void>`.

- [ ] **Step 1: Instalá las dependencias**

Run: `pnpm add react-aria-components@^1.22.1 @internationalized/date`
Expected: las dos aparecen en `dependencies`.

- [ ] **Step 2: Escribí el test de la conversión en `lib/fechaAria.test.ts`**

```ts
import { CalendarDate, CalendarDateTime } from '@internationalized/date'
import { describe, expect, it } from 'vitest'
import { aISO, aValorAria } from './fechaAria'

describe('aValorAria', () => {
  it('fecha sola', () => expect(aValorAria('2027-09-04', false)).toEqual(new CalendarDate(2027, 9, 4)))
  it('fecha con hora de 16 y de 19', () => {
    expect(aValorAria('2027-09-04T08:10', true)).toEqual(new CalendarDateTime(2027, 9, 4, 8, 10))
    expect(aValorAria('2027-09-04T08:10:00', true)).toEqual(new CalendarDateTime(2027, 9, 4, 8, 10))
  })
  it('cambia de forma según conHora', () => {
    expect(aValorAria('2027-09-04T08:10', false)).toEqual(new CalendarDate(2027, 9, 4))
    expect(aValorAria('2027-09-04', true)).toEqual(new CalendarDateTime(2027, 9, 4, 0, 0))
  })
  it('vacío o inválido es null', () => {
    for (const s of ['', '  ', 'nada', '2027-02-30', '2027-13-01']) expect(aValorAria(s, false)).toBeNull()
  })
})

describe('aISO', () => {
  it('ida y vuelta', () => {
    expect(aISO(new CalendarDate(2027, 9, 4), false)).toBe('2027-09-04')
    expect(aISO(new CalendarDateTime(2027, 9, 4, 8, 10), true)).toBe('2027-09-04T08:10')
    expect(aISO(null, true)).toBe('')
  })
})
```

- [ ] **Step 3: Corré el test y verificá que falla**

Run: `pnpm test lib/fechaAria.test.ts`
Expected: FAIL (no existe `./fechaAria`).

- [ ] **Step 4: Implementá `lib/fechaAria.ts`**

Con `parseDate` / `parseDateTime` de `@internationalized/date` dentro de un try/catch. Una fecha imposible (30 de febrero) da `null`: si el valor parseado, pasado a string, no empieza con la entrada, es inválido.

- [ ] **Step 5: Corré el test**

Run: `pnpm test lib/fechaAria.test.ts`
Expected: PASS.

- [ ] **Step 6: Implementá `components/Fecha.tsx`** (`'use client'`)

- **`CampoFecha`:**
  - `DatePicker` con `Label`, `Group` (la caja), `DateInput`/`DateSegment`, un `Button` con aria-label "Elegí en el calendario" y el ícono de calendario como `svg.ico`, un `Popover` y un `Dialog` con `Calendar`.
  - `granularity` es `minute` si `conHora`, si no `day`.
  - `name` va al `DatePicker`, así React Aria manda el valor en el formulario.
  - Es controlado cuando recibe `value`/`onChange`; si no, toma `defaultValue`.
  - Con el campo vacío, el `Calendar` recibe `defaultFocusedValue = aValorAria(mesInicial, false)`.
- **`CampoRango`:**
  - Un `fieldset` con dos `DateField` (`Label`, `DateInput`), cada uno con su `names[i]`, controlados por estado propio que arranca de `defaultValues`.
  - Van en la misma caja: dos renglones a menos de 768px y uno solo desde 768px. Las etiquetas "Desde"/"Hasta" van dentro de la caja, como rótulo chico.
  - Un `DialogTrigger` con el botón "Elegí en el calendario" abre un `Popover` con `RangeCalendar`. Su `value` es `{start, end}` cuando los dos campos tienen fecha. Su `defaultFocusedValue` es Desde, o `mesInicial`, o nada (hoy).
  - Al elegir el rango, escribe las dos fechas conservando la hora que tenía cada campo (00:00 si no tenía), cierra el popover y, si `conHora`, lleva el foco a la hora de Desde.
  - Cada campo sigue siendo opcional y editable por separado: un rango a medio llenar se manda tal cual.
- **Los dos:**
  - Tocar la caja fuera de un segmento (el espacio libre o el rótulo interno) abre el calendario. Tocar un segmento lo edita, como hace React Aria.
  - Van envueltos en `I18nProvider locale="es-AR"` y usan `hourCycle={24}`.
  - Llevan `isInvalid` y `<small role="alert">` según `error`/`errores`, y `validationBehavior="aria"`.

- [ ] **Step 7: Estilá en `app/talon.css`** (una sección `/* Fecha */`)

Ver el bloque "Cómo se ve" del spec.
- **Caja:** igual a `.field input`: 48px de alto, blanco, borde `--rule` de 1.5px, `--r`, y `[data-focus-within]` con el contorno de foco. Los segmentos van con `[data-placeholder]` en `--ink2` y `[data-focused]` con fondo `--band`.
- **Popover:** fondo `--pass`, `--shadow`, `--r`, padding 12px. Nunca más ancho que `calc(100vw - 24px)`. La entrada es de opacidad y traslado de 4px con `--ease`, salvo bajo reduced-motion.
- **Mes:** condensada, 15px, mayúscula, `letter-spacing:.06em`. Los rótulos de días van a `--t-s` en `--ink2`.
- **Celdas:** 44×44, y estos estados:
  - **Hoy:** aro de 1.5px en tinta.
  - **`[data-selected]`:** en un rango, el tramo del medio en celeste suave, `color-mix(in srgb, var(--band) 30%, transparent)`.
  - **`[data-selection-start]`, `[data-selection-end]` y la celda elegida de `Calendar`:** tinta con texto `--pass`.
  - **`[data-outside-month]`:** oculta.
  - **`[data-disabled]` / `[data-unavailable]`:** en `--dash`.
  - **`[data-focus-visible]`:** el contorno de siempre.

Confirmá los nombres de los `data-*` en el DOM que dibuja React Aria.

- [ ] **Step 8: Usalo en `FormularioViaje`**

`<CampoRango etiquetas={['Desde', 'Hasta']} names={['inicio', 'fin']} defaultValues={[v('inicio'), v('fin')]} errores={[e.inicio, e.fin]} />`

Agregá un contador `version` que sube en cada envío (el mismo patrón que `FormularioReserva`) y usalo como `key` del `CampoRango`. Así se remonta con lo que devolvió el servidor.

- [ ] **Step 9: Agregá `ponerFecha` en `e2e/ayudantes.ts`**

Ubica el grupo del campo con `getByRole('group', { name: etiqueta, exact })`, hace click en su primer segmento y escribe los dígitos en el orden de es-AR (día, mes, año y, si hay, hora y minutos). Ejemplo: `'2027-09-04T08:10'` se escribe como `040920270810`. Reemplazá cada `getByLabel('Desde'|'Hasta').fill(fecha)` de los specs listados en Files por `ponerFecha(page, 'Desde', fecha)` y `ponerFecha(page, 'Hasta', fecha)`.

- [ ] **Step 10: Escribí el e2e nuevo `e2e/calendario.spec.ts`**

Usá un usuario nuevo con `entrar(page, mailNuevo())`, como `viajes.spec.ts`. En `/viajes/nuevo`:
- **Rango tocando el calendario:** completá Nombre y Destino, abrí "Elegí en el calendario" y navegá con "Mes siguiente" hasta septiembre de 2027, chequeando el encabezado. Tocá los días 4 y 18.
  - Esperá que Desde muestre `04/09/2027` y Hasta `18/09/2027`.
  - Volvé a abrir el calendario: tiene que mostrar septiembre de 2027 (Hasta arranca donde quedó Desde).
- **Review Focus 2:** vaciá Nombre y guardá. Esperá el error de Nombre y que los dos campos sigan con `04/09/2027` y `18/09/2027`.
- **Review Focus 3:** con `ponerFecha`, poné Hasta = `2027-09-01`, completá Nombre y guardá.
  - Esperá "El viaje no puede terminar antes de empezar." como `role=alert` junto a Hasta.
  - Esperá que el grupo de Hasta tenga `aria-invalid="true"` o `data-invalid`.
- **Final:** corregí Hasta y guardá. Esperá llegar a la página del viaje con "4 al 18 de septiembre de 2027".

- [ ] **Step 11: Documentá el componente en `DESIGN.md`**

Agregá una sección "Campo de fecha" junto a los demás componentes: la caja, el rango, el calendario y sus estados, el mes inicial y la regla de reduced-motion. En una línea: Desde y Hasta son independientes, y el calendario solo los llena juntos.

- [ ] **Step 12: Verificá todo**

Run: `pnpm test && pnpm typecheck && pnpm test:e2e`
Expected: todo PASS. Los e2e son los 13 de antes más `calendario.spec.ts`.

Además, sacá capturas de `/viajes/nuevo` con el calendario abierto a 390×844 y a 1280×800, y miralas. El popover tiene que entrar en la pantalla sin scroll horizontal.

- [ ] **Step 13: Commit**

```bash
git add package.json pnpm-lock.yaml lib/fechaAria.ts lib/fechaAria.test.ts components/Fecha.tsx app/talon.css app/viajes/FormularioViaje.tsx DESIGN.md e2e/
git commit -m "feat: campos de fecha con cara de Talón y calendario de rango en el viaje"
```

---

### Task 2: Reservas, partes de paquete y tramos

**Files:**
- Modify:
  - `app/viajes/[viajeId]/reservas/FormularioReserva.tsx:45-49,87-104,160-164`
  - `components/Filas.tsx`
  - `app/viajes/[viajeId]/reservas/nueva/page.tsx:80-83`
  - `app/viajes/[viajeId]/reservas/[reservaId]/editar/page.tsx:31-35`
  - `e2e/reservas.spec.ts:22-23,167`
- Test: `e2e/calendario.spec.ts` (sumá los casos)

**Interfaces:**
- Consumes: `CampoRango`, `ponerFecha` (Task 1).
- Produces: `CampoFila` gana un campo opcional `rango?: { nombre: string; etiqueta: string }` más `conHora?: boolean`. Un campo con `rango` se dibuja como un `CampoRango` con los nombres `${prefijo}.${id}.${nombre}` y `${prefijo}.${id}.${rango.nombre}`, y sus dos errores.

- [ ] **Step 1: Pasale `inicioViaje: string` a `FormularioReserva`**

Es una prop nueva, que las dos páginas pasan como `viaje.inicio` (ya lo tienen por `viajeDe`).

- [ ] **Step 2: Cambiá el Desde/Hasta principal**

Pasa a `CampoRango` con las etiquetas por tipo que ya calcula el formulario. Usa `conHora` cuando `TIPOS[tipo].fechas === 'fechahora'`, `mesInicial={inicioViaje}` y `key={version}`.

- [ ] **Step 3: Cambiá `Filas`**

Tramos: `{ nombre: 'salida', etiqueta: 'Sale', rango: { nombre: 'llegada', etiqueta: 'Llega' }, conHora: true }`, en lugar del par `salida`/`llegada`.

Partes de paquete: `{ nombre: 'inicio', etiqueta: 'Desde', rango: { nombre: 'fin', etiqueta: 'Hasta' }, conHora: true }`.

`Filas` recibe `mesInicial` y se lo pasa a cada `CampoRango`.

- [ ] **Step 4: Actualizá `e2e/reservas.spec.ts:22-23,167`**

Pasan a usar `ponerFecha` con los valores con hora (`'2027-09-14T15:00'`, `'2027-09-18T11:00'`, y Sale `'2027-09-04T08:10'`).

- [ ] **Step 5: Sumá el e2e de Review Focus 1 a `calendario.spec.ts`**

En un viaje nuevo (2027-09-04 al 2027-09-18), creá una excursión "Everglades" con solo Encuentro `2027-09-16T09:00`.
- **Al guardarla:** el detalle muestra la fecha del 16 y no muestra hora de fin.
- **Editar → Guardá los cambios sin tocar nada:** el detalle sigue igual, y al reabrir la edición Encuentro muestra `16/09/2027 09:00` y Hasta queda vacío.

- [ ] **Step 6: Sumá el e2e de Review Focus 4**

En "Agregá una reserva → Alojamiento", escribí con `ponerFecha` Desde `2027-09-15T15:00`. Después abrí el calendario y tocá 15 y 18.
- Esperá Desde `15/09/2027 15:00` y Hasta `18/09/2027 00:00`.
- Esperá el foco en la hora de Desde: un `spinbutton` con `aria-label` de hora dentro del grupo Desde.

También abrí el calendario de una reserva vacía de ese viaje: tiene que mostrar septiembre de 2027 (`mesInicial`).

- [ ] **Step 7: Verificá**

Run: `pnpm typecheck && pnpm test:e2e`
Expected: todo PASS.

Sacá capturas a 390 de una reserva de alojamiento y de un tramo con el calendario abierto, y miralas.

- [ ] **Step 8: Commit**

```bash
git add components/Filas.tsx "app/viajes/[viajeId]/reservas" e2e/
git commit -m "feat: calendario de rango en reservas, partes de paquete y tramos"
```

---

### Task 3: Fechas sueltas: fecha límite del gasto y fecha del pago

**Files:**
- Modify:
  - `app/viajes/[viajeId]/pagos/FormularioGasto.tsx:54`
  - `app/viajes/[viajeId]/pagos/gasto/nuevo/page.tsx:40`
  - `app/viajes/[viajeId]/pagos/gasto/[gastoId]/page.tsx:24`
  - `components/HojaPago.tsx:136`
- Test: `e2e/pagos.spec.ts` (sumá pasos)

**Interfaces:**
- Consumes: `CampoFecha`, `ponerFecha` (Task 1).

- [ ] **Step 1: Cambiá la fecha límite del gasto**

`FormularioGasto` recibe `inicioViaje: string`. Las dos páginas lo pasan con `(await viajeDe(viajeId))?.inicio`, que está cacheado. La fecha límite pasa a `<CampoFecha etiqueta="Fecha límite de pago (opcional)" name="fecha_limite" defaultValue={v('fecha_limite')} mesInicial={inicioViaje} error={e.fecha_limite} />`, con `key` por envío si el formulario necesita remontarse tras un error. Seguí el patrón de Task 1.

- [ ] **Step 2: Cambiá la fecha del pago en `HojaPago`**

Pasa a `<CampoFecha etiqueta="Fecha" name="fecha" value={fecha} onChange={setFecha} />`, controlado. Mantené la etiqueta y el orden actuales de la hoja. El popover tiene que abrir por encima del `<dialog>` modal: verificá que no quede detrás ni recortado.

- [ ] **Step 3: Sumá a `e2e/pagos.spec.ts` los pasos de Review Focus 5**

- **Pago nuevo:** cargá uno con Fecha `2026-10-01` usando `ponerFecha`. El historial muestra "1 oct 2026".
- **Editar el pago:** el campo muestra `01/10/2026`. Cambialo a `2026-10-05` y guardá. El historial muestra "5 oct 2026".
- **Gasto:** creá uno con fecha límite `2027-08-05`. La lista de pagos muestra que vence el 5 de agosto.

- [ ] **Step 4: Verificá**

Run: `pnpm test && pnpm typecheck && pnpm test:e2e`
Expected: todo PASS.

Sacá una captura a 390 de la hoja de pago con el calendario abierto y mirala.

- [ ] **Step 5: Commit**

```bash
git add "app/viajes/[viajeId]/pagos" components/HojaPago.tsx e2e/pagos.spec.ts
git commit -m "feat: campo de fecha de Talón en la fecha límite del gasto y la fecha del pago"
```
