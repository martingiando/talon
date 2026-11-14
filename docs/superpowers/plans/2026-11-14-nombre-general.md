# Nombre general Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Cada cuenta tiene un nombre general, que se pregunta una vez al entrar y con el que arranca cada viaje. El nombre en cada viaje sigue siendo propio de ese viaje.

**Architecture:** El nombre general va en `user_metadata.full_name` de Supabase Auth, que el JWT ya trae. `proxy.ts` manda a `/nombre?next=…` a quien tiene sesión y no tiene nombre. La acción de `/nombre` hace tres cosas: actualiza las filas propias de `integrantes` que todavía tienen el nombre por defecto, guarda el nombre en la cuenta y refresca la sesión. La lógica pura vive en `lib/nombre.ts`. No hay migraciones: `privado.viaje_creado` y `privado.unirse_a_viaje` ya leen `full_name`, y la política `integrantes_update` deja actualizar las filas propias de cualquier viaje.

**Tech Stack:** Next 16.4.6 (App Router; leer `node_modules/next/dist/docs/` antes de escribir código), React 19 (`useActionState`), `@supabase/ssr`, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-11-14-nombre-general-design.md`

## Global Constraints

- **Textos exactos:**
  - Titular de `/nombre`: "¿Cómo te llamás?". Bajada: "Así te ven quienes viajan con vos.".
  - Campo: "Tu nombre". Botón: "Seguí", y "Guardando…" mientras guarda.
  - Errores: "Poné tu nombre.", "Usá hasta 60 letras." y "No pudimos guardar tu nombre. Probá de nuevo.".
  - Con nombre ya puesto, el link debajo del pase dice "Dejalo como está".
  - Mis viajes: "Entrás como {nombre} · Cambiá tu nombre".
  - Integrantes, debajo del campo: "Solo cambia en este viaje.".
- **Largo máximo** del nombre: 60 caracteres, después del trim.
- **Clave en la cuenta:** `full_name`. Al leer el nombre, si no hay `full_name` vale `name` (las cuentas de Google traen los dos).
- **"Donde no pusiste otro":** las filas propias de `integrantes` cuyo `nombre` es lo que va antes de la arroba del mail o el nombre general anterior.
- **Pantalla `/nombre`:** el mismo pase del login (`.entrada`, `.pase-entrada`, `.pasos`, con la cabecera "Talón / Pase de entrada"). Un solo botón sólido.
- **Base:** sin migraciones. **Nunca `supabase db reset`.**
- **e2e:** levantar `pnpm dev -H 127.0.0.1 -p 3000` en segundo plano, correr `pnpm test:e2e --workers=1` y parar solo ese PID. Si en la última hora ya se corrió la suite, reiniciar Supabase antes (`supabase stop` sin `--no-backup`, y `supabase start` a `Out-Null`): el límite local es de 100 mails por hora.
- **Commits:** terminan con
  ```
  Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
  Claude-Session: https://claude.ai/code/session_01UEXEjJcG9X69MfsF8oEiAw
  ```

## Review Focus

1. **Un server action (POST) de alguien con sesión y sin nombre** no se redirige: el proxy solo pide el nombre en GET. Test unitario de `debePedirNombre` (Task 1).
2. **El JWT viejo después de guardar** haría un bucle hacia `/nombre`. La acción refresca la sesión, y el e2e de la Task 2 comprueba que, después de "Seguí", se llega al `next`.
3. **Un nombre de solo espacios** dice "Poné tu nombre.". Test de `leerNombre` (Task 1).
4. **Un `next` que apunta a `/nombre`, o afuera,** termina en `/`. Test de `destinoTrasNombre` (Task 1).
5. **Un nombre largo de 60 letras** se ve entero en Mis viajes y en Integrantes, sin desbordar. Se agrega `overflow-wrap:anywhere` donde se muestra (Task 3), y entra en la revisión visual.

---

### Task 1: Lógica del nombre (`lib/nombre.ts`)

**Files:**
- Create: `lib/nombre.ts`, `lib/nombre.test.ts`

**Interfaces:**
- Produces:
  - `nombreDeCuenta(meta: unknown): string | null`: `full_name` o, si no está, `name`; strings recortados y no vacíos. Si no hay ninguno, `null`.
  - `leerNombre(form: FormData): { nombre: string } | { error: string }`: lee el campo `nombre`.
  - `nombresPorDefecto(email: string | null, anterior: string | null): string[]`: lo que va antes de la arroba y el nombre general anterior, sin vacíos ni repetidos.
  - `debePedirNombre(r: { metodo: string; ruta: string; conSesion: boolean; nombre: string | null }): boolean`.
  - `destinoTrasNombre(next: string | null | undefined): string`.

- [ ] **Step 1: Escribir los tests**

```ts
import { describe, expect, it } from 'vitest'
import { debePedirNombre, destinoTrasNombre, leerNombre, nombreDeCuenta, nombresPorDefecto } from './nombre'

const fd = (nombre: string) => { const f = new FormData(); f.set('nombre', nombre); return f }

describe('nombreDeCuenta', () => {
  it('full_name, si no name, recortados; nada → null', () => {
    expect(nombreDeCuenta({ full_name: ' Chiara ' })).toBe('Chiara')
    expect(nombreDeCuenta({ name: 'Martin Giando' })).toBe('Martin Giando')
    expect(nombreDeCuenta({ full_name: '  ', name: 'Caro' })).toBe('Caro')
    expect(nombreDeCuenta({})).toBeNull()
    expect(nombreDeCuenta(undefined)).toBeNull()
    expect(nombreDeCuenta({ full_name: 3 })).toBeNull()
  })
})

describe('leerNombre', () => {
  it('recorta, exige algo y hasta 60', () => {
    expect(leerNombre(fd('  Caro '))).toEqual({ nombre: 'Caro' })
    expect(leerNombre(fd('   '))).toEqual({ error: 'Poné tu nombre.' })
    expect(leerNombre(new FormData())).toEqual({ error: 'Poné tu nombre.' })
    expect(leerNombre(fd('a'.repeat(60)))).toEqual({ nombre: 'a'.repeat(60) })
    expect(leerNombre(fd('a'.repeat(61)))).toEqual({ error: 'Usá hasta 60 letras.' })
  })
})

describe('nombresPorDefecto', () => {
  it('lo de antes de la arroba y el anterior, sin vacíos ni repetidos', () => {
    expect(nombresPorDefecto('personadepruebatalon@gmail.com', null)).toEqual(['personadepruebatalon'])
    expect(nombresPorDefecto('caro@talon.test', 'Caro')).toEqual(['caro', 'Caro'])
    expect(nombresPorDefecto('caro@talon.test', 'caro')).toEqual(['caro'])
    expect(nombresPorDefecto(null, null)).toEqual([])
  })
})

describe('debePedirNombre', () => {
  const base = { metodo: 'GET', ruta: '/viajes/x', conSesion: true, nombre: null }
  it('solo GET, con sesión, sin nombre, fuera de las rutas que no lo necesitan', () => {
    expect(debePedirNombre(base)).toBe(true)
    expect(debePedirNombre({ ...base, ruta: '/' })).toBe(true)
    expect(debePedirNombre({ ...base, ruta: '/invitacion/abc' })).toBe(true)
    expect(debePedirNombre({ ...base, metodo: 'POST' })).toBe(false)
    expect(debePedirNombre({ ...base, nombre: 'Caro' })).toBe(false)
    expect(debePedirNombre({ ...base, conSesion: false })).toBe(false)
    for (const ruta of ['/nombre', '/login', '/salir', '/api/guardar', '/auth/confirm', '/sin-conexion', '/manifest.webmanifest', '/serwist/sw.js'])
      expect(debePedirNombre({ ...base, ruta })).toBe(false)
  })
})

describe('destinoTrasNombre', () => {
  it('interno y nunca /nombre', () => {
    expect(destinoTrasNombre('/viajes/nuevo')).toBe('/viajes/nuevo')
    expect(destinoTrasNombre('/invitacion/abc')).toBe('/invitacion/abc')
    expect(destinoTrasNombre('/nombre?next=%2F')).toBe('/')
    expect(destinoTrasNombre('https://otro.com')).toBe('/')
    expect(destinoTrasNombre(undefined)).toBe('/')
  })
})
```

- [ ] **Step 2: Correr y ver que fallan.** Comando: `pnpm vitest run lib/nombre.test.ts`. Esperado: FAIL, porque no existe `./nombre`.

- [ ] **Step 3: Implementar `lib/nombre.ts`.**
  - `destinoTrasNombre` usa `destinoSeguro` (de `@/lib/destino`) y cambia por `/` lo que empiece con `/nombre`.
  - `debePedirNombre` excluye `/nombre`, `/salir`, lo que empiece con `/api/` y las mismas rutas públicas de `proxy.ts` (`/login`, `/auth/`, `/manifest.webmanifest`, `/serwist/`, `/sin-conexion`).
  - Mover a `lib/nombre.ts` la lista `PUBLICAS` y la función que decide si una ruta es pública, y que `proxy.ts` las importe de ahí: así no quedan dos listas.

- [ ] **Step 4: Correr y ver que pasan.** Comandos: `pnpm vitest run lib/nombre.test.ts` y `pnpm typecheck`. Esperado: PASS.

- [ ] **Step 5: Commit** `feat(nombre): la lógica del nombre general (leer, validar, a quién pedírselo)`.

---

### Task 2: La pantalla `/nombre`, el pedido en el proxy y la entrada de los e2e

**Files:**
- Create: `components/CabezaPase.tsx`, `app/nombre/page.tsx`, `app/nombre/FormularioNombreGeneral.tsx`, `app/nombre/acciones.ts`, `e2e/nombre.spec.ts`
- Modify: `app/login/page.tsx` (usa `CabezaPase`), `proxy.ts`, `lib/supabase/server.ts` (`usuarioActual`), `e2e/ayudantes.ts` (`entrar`), `e2e/login.spec.ts`, `e2e/invitacion.spec.ts`, `DESIGN.md` (sección "Entrada")

**Interfaces:**
- Consumes: todo lo de la Task 1.
- Produces:
  - `CabezaPase({ titulo, bajada }: { titulo: ReactNode; bajada: string })`: el `<header className="pase-cabeza">` de hoy en `app/login/page.tsx`, con marca, "Pase de entrada", `h1` y `p`.
  - `usuarioActual(): Promise<{ id: string; email: string | null; nombre: string | null } | null>`, donde `nombre` es `nombreDeCuenta(claims.user_metadata)`.
  - `guardarNombre(prev: { error?: string; nombre?: string }, form: FormData): Promise<{ error?: string; nombre?: string }>`, en `app/nombre/acciones.ts`. Lee `nombre` y `next`; con error devuelve también lo que se escribió.
  - `codigoDelMail(email, desde?: Date)`, en `e2e/ayudantes.ts`: con `desde`, ignora los mails creados antes (campo `Created` de Mailpit).
  - `entrar(page, email, next?, nombre = 'Caro')`, en `e2e/ayudantes.ts`.

- [ ] **Step 1: Escribir los e2e.** Archivo nuevo: `e2e/nombre.spec.ts`.

```ts
test('un mail nuevo pone su nombre una vez y sigue a donde iba', async ({ page }) => {
  const email = mailNuevo()
  await page.goto('/login?next=%2Fviajes%2Fnuevo')
  await page.getByLabel('Tu mail').fill(email)
  await page.getByRole('button', { name: 'Mandame el código' }).click()
  await page.getByLabel('El código que te llega').fill(await codigoDelMail(email))
  await expect(page).toHaveURL(/\/nombre\?next=%2Fviajes%2Fnuevo$/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('¿Cómo te llamás?')
  await page.getByLabel('Tu nombre').fill('   ')
  await page.getByRole('button', { name: 'Seguí' }).click()
  await expect(page.getByRole('main').getByRole('alert')).toHaveText('Poné tu nombre.')
  await page.getByLabel('Tu nombre').fill('Caro')
  await page.getByRole('button', { name: 'Seguí' }).click()
  await expect(page).toHaveURL(/\/viajes\/nuevo$/)
  await page.goto('/') // ya no lo vuelve a pedir
  await expect(page).toHaveURL(/\/$/)
})

test('quien ya estaba adentro con el pedazo del mail lo cambia en sus viajes al poner el nombre', async ({ page, browser }) => {
  const email = mailNuevo()
  await entrar(page, email, undefined, 'Caro')
  const viaje = await nuevoViaje(page)
  // como Chiara: cuenta sin nombre y el viaje con lo de antes de la arroba
  const sql = (q: string) => execFileSync('docker', ['exec', 'supabase_db_TravelApp', 'psql', '-U', 'postgres', '-d', 'postgres', '-Atc', q])
  sql(`update auth.users set raw_user_meta_data = raw_user_meta_data - 'full_name' where email = '${email}'`)
  sql(`update public.integrantes set nombre = split_part('${email}', '@', 1) where usuario_id = (select id from auth.users where email = '${email}')`)
  const ctx = await browser.newContext({ baseURL: 'http://localhost:3000' }) // sesión nueva: el JWT sale sin nombre
  const otra = await ctx.newPage()
  await otra.goto('/login')
  await otra.getByLabel('Tu mail').fill(email)
  const desde = new Date()
  await otra.getByRole('button', { name: 'Mandame el código' }).click()
  await otra.getByLabel('El código que te llega').fill(await codigoDelMail(email, desde))
  await expect(otra).toHaveURL(/\/nombre/)
  await otra.getByLabel('Tu nombre').fill('Chiara')
  await otra.getByRole('button', { name: 'Seguí' }).click()
  await otra.goto(`${viaje}/integrantes`)
  await expect(otra.getByText('Chiara (vos)')).toBeVisible()
  await ctx.close()
})
```

El primer `entrar` deja un mail con código. Por eso el segundo login pasa `desde`: si no, `codigoDelMail` podría devolver el código viejo antes de que llegue el nuevo. Imports de `nombre.spec.ts`: `execFileSync` de `node:child_process`, y `codigoDelMail`, `entrar`, `mailNuevo` y `nuevoViaje` de `./ayudantes`.

- [ ] **Step 2: Ajustar los e2e que ya existen.**
  - `codigoDelMail(email, desde?)`: el parámetro de las Interfaces.
  - `entrar()`: después de `page.goto(link)` espera `/nombre`, llena "Tu nombre" con `nombre`, toca "Seguí" y espera salir de `/nombre`.
  - En `login.spec.ts`, "con el código del mail entra y va al next": después del código espera `/nombre?next=%2Fviajes%2Fnuevo`, pone "Caro", toca "Seguí" y espera `/viajes/nuevo`.
  - En `invitacion.spec.ts`: `entrar(b, mailNuevo(), new URL(link).pathname, 'Dani')` y, antes de cambiarlo a "Beto", espera `b.getByText('Dani (vos)')`.

- [ ] **Step 3: Correr y ver que fallan.** Comando: `pnpm test:e2e --workers=1 e2e/nombre.spec.ts e2e/login.spec.ts e2e/invitacion.spec.ts`. Esperado: FAIL, porque no existe `/nombre`.

- [ ] **Step 4: Implementar.**
  - **`proxy.ts`:** después de `getClaims()`, si `debePedirNombre({ metodo: req.method, ruta: pathname, conSesion, nombre: nombreDeCuenta(data?.claims?.user_metadata) })`, redirige con `redirigir` a `/nombre?next=${encodeURIComponent(pathname + search)}`.
  - **`app/nombre/page.tsx` (servidor):** metadata `{ title: 'Tu nombre' }`. Lee `next` con `destinoTrasNombre` y el nombre de `usuarioActual()`. Renderiza `<main className="entrada">` con el pase:
    - `CabezaPase` con titular "¿Cómo te llamás?" y bajada "Así te ven quienes viajan con vos.".
    - `<div className="pasos">` con el formulario.
  - **`FormularioNombreGeneral` (cliente):** un `<form action>` no controlado, como el paso 1 del login.
    - Un `input hidden` con `next`.
    - `<label className="field">` "Tu nombre", con `defaultValue` = el nombre actual, `autoComplete="name"`, `maxLength={60}` y `required`.
    - El error va en `.err` con `role="alert"`.
    - Botón `btn solid wide alto` "Seguí", que dice "Guardando…" mientras guarda.
    - El `defaultValue` del error es lo que se escribió: la acción lo devuelve en el estado (`{ error, nombre }`).
  - **`guardarNombre`, en este orden:**
    1. `leerNombre`.
    2. `update integrantes set nombre` en las filas del usuario con `nombre` en `nombresPorDefecto(email, nombreAnterior)` (`.in('nombre', lista)`, solo si la lista no está vacía).
    3. `auth.updateUser({ data: { full_name } })`.
    4. `auth.refreshSession()`.
    5. `redirect(destinoTrasNombre(next))`.

    Cualquier error de 2 a 4 devuelve "No pudimos guardar tu nombre. Probá de nuevo.".
  - **`DESIGN.md`, sección "Entrada":** agregar un párrafo "**El nombre**" con la pantalla, los textos y cuándo aparece.

- [ ] **Step 5: Correr y ver que pasan.** Primero `pnpm typecheck`, `pnpm test` y `pnpm test:e2e --workers=1 e2e/nombre.spec.ts e2e/login.spec.ts e2e/invitacion.spec.ts`. Después, la suite entera: `pnpm test:e2e --workers=1`. Esperado: todo PASS.

- [ ] **Step 6: Commit** `feat(nombre): al entrar sin nombre, el pase pregunta "¿Cómo te llamás?"`.

---

### Task 3: Mis viajes, "Dejalo como está" y el nombre en cada viaje

**Files:**
- Modify: `app/page.tsx` (al pie, junto a `<Salir />`), `app/nombre/page.tsx` (link debajo del pase), `app/viajes/[viajeId]/integrantes/FormularioNombre.tsx`, `app/talon.css` (bloque de la Entrada), `DESIGN.md`
- Test: `e2e/nombre.spec.ts`

**Interfaces:**
- Consumes: `usuarioActual().nombre` y `guardarNombre` (Task 2).

- [ ] **Step 1: Escribir el e2e.**

```ts
test('el apodo de un viaje no lo pisa el nombre general', async ({ page }) => {
  await entrar(page, mailNuevo(), undefined, 'Caro')
  const familia = await nuevoViaje(page, { nombre: 'Con la familia' })
  const amigos = await nuevoViaje(page, { nombre: 'Con amigos' })
  await page.goto(`${amigos}/integrantes`)
  await page.getByLabel('Tu nombre en este viaje').fill('Tincho')
  await expect(page.getByText('Solo cambia en este viaje.')).toBeVisible()
  await page.getByRole('button', { name: 'Guardá' }).click()
  await expect(page.getByText('Tincho (vos)')).toBeVisible()
  await page.goto('/')
  await expect(page.getByText('Entrás como Caro')).toBeVisible()
  await page.getByRole('link', { name: 'Cambiá tu nombre' }).click()
  await expect(page.getByLabel('Tu nombre')).toHaveValue('Caro')
  await expect(page.getByRole('link', { name: 'Dejalo como está' })).toHaveAttribute('href', '/')
  await page.getByLabel('Tu nombre').fill('Carolina')
  await page.getByRole('button', { name: 'Seguí' }).click()
  await expect(page).toHaveURL(/\/$/)
  await expect(page.getByText('Entrás como Carolina')).toBeVisible()
  await page.goto(`${familia}/integrantes`)
  await expect(page.getByText('Carolina (vos)')).toBeVisible()
  await page.goto(`${amigos}/integrantes`)
  await expect(page.getByText('Tincho (vos)')).toBeVisible()
})
```

- [ ] **Step 2: Correrlo y ver que falla.** Comando: `pnpm test:e2e --workers=1 e2e/nombre.spec.ts`. Esperado: FAIL, porque falta "Solo cambia en este viaje.".

- [ ] **Step 3: Implementar.**
  - **Mis viajes:** arriba de `<Salir />`, un `<p className="mute sm solo-red cuenta">` con "Entrás como **{nombre}** · " y un `Link` "Cambiá tu nombre" a `/nombre?next=%2F`. Sin nombre, no se muestra.
  - **`/nombre`:** si la cuenta ya tiene nombre, debajo del pase va un `Link` "Dejalo como está" a `next`, en un `<p className="pie-pase">` (margen arriba de 14px, centrado, el mismo estilo de link que "o entrá con Google"). Sin nombre, no hay salida: es obligatorio.
  - **`FormularioNombre`:** debajo del `Campo`, `<p className="mute sm">Solo cambia en este viaje.</p>`.
  - **CSS:** `.cuenta{overflow-wrap:anywhere}` y `.pie-pase{margin-top:14px;text-align:center}`. En la lista de Integrantes, el `span` del nombre también lleva `overflow-wrap:anywhere`.
  - **`DESIGN.md`:** en "Entrada", el pie de Mis viajes y "Dejalo como está"; y una línea sobre "Solo cambia en este viaje.".

- [ ] **Step 4: Correr y ver que pasan.** Comandos: `pnpm typecheck`, `pnpm test` y `pnpm test:e2e --workers=1`. Esperado: todo PASS.

- [ ] **Step 5: Revisión visual (impeccable).** Capturas a 390 y 1280 de `/nombre` (vacía, con error, con nombre y "Dejalo como está") y del pie de Mis viajes con un nombre de 60 letras. Nada desborda, y el pase es el mismo del login.

- [ ] **Step 6: Commit** `feat(nombre): cambiar el nombre general desde Mis viajes; el de cada viaje es solo de ese viaje`.
