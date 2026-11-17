# Visita guiada Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** La primera vez que alguien abre el Resumen o Hoy de un viaje, Talón le muestra en cinco pasos dónde está cada cosa. Cada persona ve solo los pasos que todavía no vio.

**Architecture:** Los pasos y la cuenta de qué falta ver viven en `lib/visita.ts`, sin React. `components/Visita.tsx` es un componente cliente que lee `localStorage`, arma la vuelta con los pasos pendientes cuyo objetivo está en la pantalla y la corre con React Joyride, usando un globo propio con las clases de Talón. Los objetivos se marcan con `data-visita="<id>"`.

**Tech Stack:** Next.js 16.4.6 (App Router), React 19, react-joyride 3.2.0, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-11-17-visita-guiada-design.md`

Trabajar en una rama nueva, `visita-guiada`, nunca directo en `main`.

## Global Constraints

- `react-joyride@3.2.0` (peer `react: 16.8 - 19`). Se importa así: `import { Joyride, EVENTS, STATUS, type TooltipRenderProps, type EventData } from 'react-joyride'`.
- Antes de escribir el componente cliente, leer `node_modules/next/dist/docs/01-app/03-api-reference/01-directives/use-client.md` (regla de `AGENTS.md`: este Next tiene cambios).
- Sin cambios en la base y sin migraciones. Nunca `supabase db reset`.
- Lo visto se guarda en `localStorage`, clave `talon-visita`: un array JSON de ids.
- Los ids son fijos y nunca cambian una vez publicados: `reserva`, `dias`, `reservas`, `pagos`, `equipaje`, en ese orden.
- Textos exactos, en voseo: "Saltar", "Atrás", "Siguiente", "Listo" y el contador "{n} de {total}". Los títulos y textos de los pasos son los de la tabla del spec, copiados letra por letra.
- Ningún texto puede sugerir que Talón reserva, paga, cobra o avisa (DESIGN.md, Don'ts).
- En el celular las pestañas están abajo (`.tabs` fixed). Desde 768px están arriba, en la barra.
- La visita va solo en el Resumen (`app/viajes/[viajeId]/page.tsx`) y en Hoy (`app/viajes/[viajeId]/hoy/page.tsx`).
- Commits en castellano con el estilo del repo (`feat(visita): …`), terminados con las líneas de atribución de la sesión.
- e2e: levantar `pnpm dev -H 127.0.0.1 -p 3000` en segundo plano, correr `pnpm test:e2e --workers=1` y al final apagar solo ese PID. Nunca matar el proceso node ajeno que escucha en 0.0.0.0:3000. Antes de correr, que nada escuche en el 3100: si hay algo, el proyecto `sin-conexion` usa ese build viejo.
- No tocar el server de la red local (192.168.0.57:3000) sin permiso del usuario.

## Review Focus

- **iPhone con notch:** después del scroll al paso `reserva`, la barra fija (más el safe-area) puede tapar el botón. Tiene que quedar entero a la vista. Lo cubre el test del iPhone de la Task 2, aunque sin safe-area. Falta revisarlo en el iPhone real después del merge.
- **Irse a mitad de la visita** (otra pestaña, Atrás del navegador): lo que ya vio no vuelve, y el resto sale la próxima vez. Test "si se va a mitad de camino, sigue donde quedó" (Task 2).
- **Valor roto en `talon-visita`** (JSON inválido, un objeto, números): cuenta como nada visto y el Resumen no se rompe. Tests de `leerVistos` (Task 1).
- **Contextos de Playwright creados a mano que abren un viaje:** la visita no les puede tapar nada. `SIN_VISITA` en cada `browser.newContext` y la corrida completa de e2e (Task 2).
- **En la compu (≥768px) las pestañas están arriba:** el globo tiene que caer dentro de la pantalla en cada paso. `toBeInViewport` en cada paso del test principal (Task 2, Desktop Chrome).

---

### Task 1: Los pasos y qué falta ver

**Files:**
- Create: `lib/visita.ts`
- Test: `lib/visita.test.ts`

**Interfaces:**
- Produces:
  - `export const CLAVE_VISITA = 'talon-visita'`
  - `export type PasoVisita = { id: string; objetivo: string; titulo: string; texto: string }`. `objetivo` es el selector `[data-visita="<id>"]`.
  - `export const PASOS: readonly PasoVisita[]`: los cinco del spec, en orden.
  - `export function leerVistos(guardado: string | null): string[]`: parsea lo guardado y se queda con los strings de un array. Cualquier otra cosa da `[]`. Nunca tira.
  - `export function pendientes(pasos: readonly PasoVisita[], vistos: readonly string[]): PasoVisita[]`: los pasos que no están en `vistos`, en el orden de `pasos`. Los ids desconocidos se ignoran.
  - `export function sumarVistos(vistos: readonly string[], ids: readonly string[]): string`: el JSON para guardar, sin repetidos y en orden de llegada.

- [ ] **Step 1: Write the failing test**

`lib/visita.test.ts`, con `describe`/`it`/`expect` de `vitest` (como `lib/hoy.test.ts`):

```ts
it('los pasos van en orden, con id fijo y su objetivo', () => {
  expect(PASOS.map((p) => p.id)).toEqual(['reserva', 'dias', 'reservas', 'pagos', 'equipaje'])
  expect(PASOS.map((p) => p.objetivo)).toEqual(PASOS.map((p) => `[data-visita="${p.id}"]`))
  expect(PASOS.map((p) => p.titulo)).toEqual(['Empezá por acá', 'Días', 'Reservas', 'Pagos', 'Tu equipaje'])
  expect(PASOS[0].texto).toBe('Cargá lo que ya reservaste por tu cuenta: el vuelo, el hotel, las entradas. Talón no reserva ni paga por vos, solo lo anota.')
})

it('leerVistos: lo que no es un array de strings cuenta como nada visto', () => {
  expect(leerVistos(null)).toEqual([])
  expect(leerVistos('no es json')).toEqual([])
  expect(leerVistos('{"dias":true}')).toEqual([])
  expect(leerVistos('"dias"')).toEqual([])
  expect(leerVistos('["dias",3,null,"pagos"]')).toEqual(['dias', 'pagos'])
})

it('pendientes: solo lo que falta, en orden', () => {
  const ids = (v: string[]) => pendientes(PASOS, v).map((p) => p.id)
  expect(ids([])).toEqual(['reserva', 'dias', 'reservas', 'pagos', 'equipaje'])
  expect(ids(['reserva', 'dias', 'reservas', 'pagos'])).toEqual(['equipaje'])
  expect(ids(['viejo', 'dias'])).toEqual(['reserva', 'reservas', 'pagos', 'equipaje'])
  expect(ids(PASOS.map((p) => p.id))).toEqual([])
})

it('sumarVistos: sin repetidos y en orden de llegada', () => {
  expect(sumarVistos(['dias'], ['dias', 'pagos'])).toBe('["dias","pagos"]')
  expect(sumarVistos([], [])).toBe('[]')
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm test lib/visita.test.ts`
Expected: FAIL, porque no se puede resolver `./visita`.

- [ ] **Step 3: Implement `lib/visita.ts`**

Los cinco `PASOS` con los títulos y textos de la tabla del spec, letra por letra, y las comillas rectas tal como están ("Aventura Mall", "Cargá un pago"). `objetivo` se arma del id. `leerVistos` envuelve `JSON.parse` en try/catch y filtra con `typeof x === 'string'`.

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm test lib/visita.test.ts`
Expected: PASS (4 tests).

- [ ] **Step 5: Commit**

```bash
git add lib/visita.ts lib/visita.test.ts
git commit -m "feat(visita): los pasos y qué falta ver"
```

---

### Task 2: La visita en el Resumen y en Hoy

**Files:**
- Modify: `package.json`, `pnpm-lock.yaml` (`pnpm add react-joyride@3.2.0`)
- Create: `components/Visita.tsx`
- Modify: `components/Barra.tsx`: `data-visita` en las pestañas y en el ícono del equipaje
- Modify: `app/viajes/[viajeId]/page.tsx`: `data-visita="reserva"` en "Agregá una reserva" y `<Visita />` al final de `.resumen`
- Modify: `app/viajes/[viajeId]/hoy/page.tsx`: `<Visita />` dentro del fragmento
- Modify: `app/talon.css`: el bloque `.visita`
- Modify: `e2e/ayudantes.ts`: `SIN_VISITA`
- Modify: `playwright.config.ts`: `use.storageState: SIN_VISITA`
- Modify: `e2e/invitacion.spec.ts:50,79,95`, `e2e/login.spec.ts:21`, `e2e/nombre.spec.ts:31,52,113` y `e2e/pagos.spec.ts:370`: `storageState: SIN_VISITA` en cada `browser.newContext`
- Test: `e2e/visita.spec.ts` (nuevo) y `e2e/iphone.spec.ts`

**Interfaces:**
- Consumes: `CLAVE_VISITA`, `PASOS`, `PasoVisita`, `leerVistos`, `pendientes` y `sumarVistos` de `@/lib/visita` (Task 1).
- Produces:
  - `export function Visita()` en `components/Visita.tsx` (`'use client'`), sin props.
  - `export const SIN_VISITA` en `e2e/ayudantes.ts`: `{ cookies: [], origins: ['http://localhost:3000', 'http://localhost:3100'].map((origin) => ({ origin, localStorage: [{ name: CLAVE_VISITA, value: JSON.stringify(PASOS.map((p) => p.id)) }] })) }`.

- [ ] **Step 1: Write the failing e2e tests**

`e2e/visita.spec.ts` (proyecto chromium). Cada test entra con `entrar(page, mailNuevo())` y crea el viaje con `nuevoViaje(page)`. Por `SIN_VISITA` arranca sin visita. Después fija lo visto con este ayudante y recarga o navega:

```ts
const fijarVistos = (page: Page, ids: string[] | null) =>
  page.evaluate(([k, v]) => (v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v)), [CLAVE_VISITA, ids && JSON.stringify(ids)] as const)
const globo = (page: Page) => page.getByRole('alertdialog')
```

- `'la primera vez recorre los cinco pasos y después no vuelve a salir'`: `fijarVistos(page, null)` y reload. Para cada paso de `PASOS`, en orden, chequea:
  - `getByRole('alertdialog', { name: paso.titulo })` visible y `toBeInViewport()`
  - `toContainText(\`${i + 1} de 5\`)` y `page.locator(paso.objetivo)` `toBeInViewport()`
  - en el paso 1 el botón "Atrás" tiene `toHaveCount(0)`
  - el botón principal dice "Siguiente", y en el quinto "Listo"

  Después de "Listo", el globo tiene `toHaveCount(0)` y `localStorage[CLAVE_VISITA]` es `'["reserva","dias","reservas","pagos","equipaje"]'`. Reload, se espera el link "Agregá una reserva" y después `page.waitForTimeout(1500)`: el globo sigue con `toHaveCount(0)`.
- `'Saltar y Escape la cierran y la marcan como vista'`: `fijarVistos(null)`, reload, "Saltar": el globo desaparece y lo guardado tiene los 5 ids. Otra vez `fijarVistos(null)`, reload, "Siguiente" y `page.keyboard.press('Escape')`: el globo desaparece y lo guardado tiene los 5 ids.
- `'quien ya vio cuatro pasos ve solo el que falta'`: `fijarVistos(['reserva', 'dias', 'reservas', 'pagos'])` y reload. Sale el globo "Tu equipaje" con "1 de 1" y el botón "Listo", sin "Atrás".
- `'si se va a mitad de camino, sigue donde quedó'`: `fijarVistos(null)`, reload, se espera el globo "Empezá por acá", `page.goto(\`${url}/dias\`)` y `page.goto(url)`. Sale el globo "Días" con "1 de 4".
- `'durante el viaje sale en Hoy, sin el paso de la reserva'`: `nuevoViaje(page, { desde: hoy, hasta: hoyMas3 })`, con `hoy = new Date().toLocaleDateString('sv-SE')`. Después `fijarVistos(null)` y `page.goto(\`${url}/hoy\`)`. Sale el globo "Días" con "1 de 4".

`e2e/iphone.spec.ts`: suma `'la visita en el celular: el globo y lo que señala entran en la pantalla'`. Arranca con entrar, nuevoViaje, `fijarVistos(null)` y reload. En cada uno de los 5 pasos, el globo y `page.locator(paso.objetivo)` están `toBeInViewport()`. Después toca "Siguiente", o "Listo" en el último. Si el ayudante hace falta en los dos archivos, se lo pasa a `e2e/ayudantes.ts`.

- [ ] **Step 2: Run them to verify they fail**

Run: `pnpm test:e2e e2e/visita.spec.ts --project=chromium --workers=1` (con el dev server en 127.0.0.1:3000)
Expected: FAIL. Primero falla la importación de `SIN_VISITA`. Una vez que existe, falla porque no aparece ningún `alertdialog`.

- [ ] **Step 3: Silenciar la visita en los e2e existentes**

`SIN_VISITA` va en `e2e/ayudantes.ts` (importa `CLAVE_VISITA` y `PASOS` de `../lib/visita`). En `playwright.config.ts` va como `use: { baseURL, storageState: SIN_VISITA }`, y además en los ocho `browser.newContext({ … })` de la lista de archivos.

- [ ] **Step 4: Marcar los objetivos**

- En `Barra.tsx`, en el `Link` de cada pestaña: `data-visita={ruta.slice(1) || undefined}`. Da `dias`, `reservas` y `pagos`. Hoy recibe `hoy`, que ningún paso usa.
- En el `Link` de `IconoValija`: `data-visita="equipaje"`.
- En el `Link` "Agregá una reserva" de `app/viajes/[viajeId]/page.tsx`: `data-visita="reserva"`.

- [ ] **Step 5: Implement `components/Visita.tsx`**

`pnpm add react-joyride@3.2.0`. Después:

- **Estado:** `ronda: PasoVisita[]`, que arranca en `[]`. Un `useEffect` de montaje lee `localStorage.getItem(CLAVE_VISITA)` dentro de try/catch: si tira, return y no hay visita. Si no, `setRonda(pendientes(PASOS, leerVistos(…)).filter((p) => document.querySelector(p.objetivo)))`. Con `ronda` vacía devuelve `null`.
- **`marcar(ids)`:** escribe `sumarVistos(leerVistos(getItem), ids)` con try/catch que ignora el error.
- **`<Joyride>`:**
  - `run`, `continuous`, `scrollToFirstStep`
  - `steps={ronda.map((p) => ({ id: p.id, target: p.objetivo, title: p.titulo, content: p.texto, placement: 'auto' }))}`
  - `locale={{ back: 'Atrás', close: 'Cerrar', last: 'Listo', next: 'Siguiente', skip: 'Saltar' }}`
  - `tooltipComponent={Globo}`
  - `options={{ skipBeacon: true, blockTargetInteraction: true, overlayClickAction: false, dismissKeyAction: false, overlayColor: 'rgba(22, 22, 22, 0.6)', arrowColor: '#FBFBF9', spotlightRadius: 6, spotlightPadding: 4, scrollOffset: 120, width: 'min(380px, calc(100vw - 24px))' }}`
- **`onEvent(data: EventData)`:** con `EVENTS.TOOLTIP` llama a `marcar([data.step.id!])`. Con `EVENTS.TOUR_END`, si `data.status === STATUS.SKIPPED` llama a `marcar(ronda.map((p) => p.id))`, y en los dos casos `setRonda([])`.
- **`Globo(props: TooltipRenderProps)`:** el contenedor esparce `tooltipProps` y suma `className="visita"`, `aria-labelledby` (el título) y `aria-describedby` (el texto). Su `onKeyDown` llama a `controls.skip('button_skip')` con Escape. Adentro va:
  - arriba, `<span className="lbl">{index + 1} de {size}</span>` y `<button {...skipProps} className="visita-saltar">Saltar</button>`
  - `<p className="title">` con `step.title` y `<p>` con `step.content`
  - abajo, en `.actions`: `{index > 0 && <button {...backProps} className="btn">Atrás</button>}` y `<button {...primaryProps} className="btn solid">{isLastStep ? 'Listo' : 'Siguiente'}</button>`

Comentario de una línea arriba de `CLAVE_VISITA` o de `marcar`: `// shortcut: lo visto vive en el dispositivo; si molesta verla de nuevo en otro, pasarlo a la cuenta`.

- [ ] **Step 6: Montarla y darle estilo**

- `<Visita />` al final del `<div className="resumen">` del Resumen y dentro del fragmento de `PaginaHoy`.
- En `app/talon.css`, el bloque `.visita`:
  - `background: var(--pass)`, `color: var(--ink)`, `border-radius: 14px`, `padding: 12px 16px 14px`
  - `box-shadow: 0 12px 30px -10px rgba(22,22,22,.6)`, `display: grid`, `gap: 6px`
  - `width: min(380px, calc(100vw - 24px))`
- Arriba, flex con `space-between`. `.visita-saltar` va sin fondo ni borde, con `min-height: 44px`, `font: 600 15px/1 var(--font-body)`, `color: var(--ink2)` y subrayado.
- `.visita .actions { justify-content: flex-end; margin-top: 6px }`.

- [ ] **Step 7: Run the new tests to verify they pass**

Run: `pnpm test:e2e e2e/visita.spec.ts --project=chromium --workers=1` y `pnpm test:e2e e2e/iphone.spec.ts --project=iphone --workers=1`
Expected: PASS (5 y los del iPhone). Si el paso `reserva` queda tapado por la barra en el iPhone, se ajusta `scrollOffset` y se anota el valor en el commit.

- [ ] **Step 8: Run everything**

- `pnpm typecheck`: sin errores.
- `pnpm test`: PASS.
- Reiniciar Supabase (`supabase stop` y `supabase start`, con la salida a `Out-Null`) para resetear el límite de mails.
- Que nada escuche en el 3100.
- `pnpm test:e2e --workers=1`: PASS en `chromium`, `iphone` y `sin-conexion`.
- Apagar solo el PID del dev server.

- [ ] **Step 9: Commit**

```bash
git add package.json pnpm-lock.yaml components/Visita.tsx components/Barra.tsx "app/viajes/[viajeId]/page.tsx" "app/viajes/[viajeId]/hoy/page.tsx" app/talon.css e2e playwright.config.ts
git commit -m "feat(visita): la visita guiada en el Resumen y en Hoy"
```

---

## Después del merge

Pedirle permiso al usuario para reconstruir el server de la red local (Chiara puede estar usándolo) y probar la visita en el iPhone real: el paso `reserva` bajo la barra con notch y los globos sobre las pestañas.
