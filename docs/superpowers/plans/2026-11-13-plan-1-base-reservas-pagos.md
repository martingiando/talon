# Plan 1 de Talón: base, viajes, reservas y pagos

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Que la pareja pueda entrar, crear el viaje Orlando + Miami, invitar a la otra persona, cargar sus reservas (con opciones y paquetes) y llevar los pagos con el talón, en local y desplegado.

**Architecture:** Una sola app Next.js 16 (App Router) en la raíz del repo, sin backend aparte. Las pantallas leen con Server Components y cambian datos con Server Actions sobre el cliente de Supabase del usuario, así RLS decide qué se ve. Las reglas que tienen que valer siempre (gasto al reservar, descartar el grupo, que las incluidas sigan al paquete) viven en triggers de Postgres. La lógica pura (montos, fechas, armado de pantallas) vive en `lib/` con tests de Vitest. Las políticas y los triggers se prueban con pgTAP, y los flujos con Playwright contra el Supabase local.

**Tech Stack:** Node 22, pnpm 10, Next 16.4.x, React 19, TypeScript 5.9, `@supabase/ssr` 0.12.x, `@supabase/supabase-js` 2.11x, zod 4, Vitest 5, Playwright 1.65, Supabase CLI 3.x (Postgres 17, pgTAP), Vercel.

**Spec:** `docs/superpowers/specs/2026-11-13-travelapp-fase1-design.md`. El sistema visual es `DESIGN.md`, y las maquetas en `docs/design/maquetas/` (`talon.css`, `talon.js` y las 5 pantallas) son la referencia de cada pantalla.

**Fuera de este plan** (van en los planes 2 a 4): Días/itinerario, Resumen, Hoy, offline e importar con IA. Mientras tanto, `/viajes/[viajeId]` redirige a Pagos y las pestañas son solo Reservas y Pagos.

## Global Constraints

- **Entorno:** Node 22, pnpm 10 y Supabase CLI 3.x. Hay que actualizar la 2.84.2 instalada con scoop. La CLI 3 trabaja en local por defecto, y para el proyecto en la nube se usa `--remote`, nunca `--linked`.
- **Versiones:** `next@16.4.6`, `react@^19`, `@supabase/ssr@^0.12.7`, `@supabase/supabase-js@^2.119.0`, `zod@^4.6.7`, `typescript@~5.9.3`, `vitest@^5.1.0` y `@playwright/test@^1.65.0`.
- **Nada más.** No se usa Tailwind, librería de componentes, react-hook-form, React Query ni ESLint. Los estilos son `app/talon.css`, un port de las maquetas.
- **Variables de entorno:** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` y `CRON_SECRET` (solo en el servidor). La app nunca usa la clave secreta ni la `service_role`.
- **Data API:** las tablas nuevas no se exponen solas. Cada tabla de `public` lleva `grant select, insert, update, delete … to authenticated` explícito y `enable row level security`. A `anon` no se le da nada, salvo `execute` sobre `public.ping()`.
- **Funciones `security definer`:** viven solo en el schema `privado` (que no está expuesto) y llevan `set search_path = ''`. Las políticas usan `privado.es_integrante(viaje_id)` y `privado.es_organizador(viaje_id)`, que adentro usan `(select auth.uid())`.
- **Sesión:** en el servidor se lee con `supabase.auth.getClaims()`, nunca con `getSession()`. El archivo de Next 16 es `proxy.ts`, con `export async function proxy`.
- **Plata:** los montos son centavos enteros (`*_cents bigint`, `> 0`) y nunca floats en la base. La moneda es un código ISO de 3 letras (`^[A-Z]{3}$`). Nunca se suman ni se convierten monedas distintas. Se muestra como `"USD 1.545,60"` (es-AR, 2 decimales, cifras tabulares).
- **Talón:** porcentaje y décimos redondeados, nunca 100% ni 10 agujeros mientras falte un centavo (máximo 99% y 9). En el total del viaje, lo pagado de más en una compra no descuenta lo que se debe en otra.
- **Fechas:** `inicio` y `fin` de las reservas son `timestamp without time zone`, en hora local del lugar. Se escriben "sáb 4 de sep", "4 al 18 de septiembre de 2027", "el 7 de septiembre de 2027" y, en el historial, "7 jul 2026". Nunca "04 SEP 2027". En este plan, "hoy" es la fecha en `America/Argentina/Buenos_Aires`.
- **Reservas:** las opciones no suman a los totales. Solo una reserva `reservada` que no está incluida y tiene precio genera gasto. Las incluidas nunca tienen precio ni gasto. Descartar archiva, nunca borra.
- **Copy:** voseo e imperativo ("Cargá un pago", "Agregá una reserva", "Reservá"). Los estados se dicen con palabras. Lo que no tiene plata no lleva talón. El ámbar va solo en "Vence…", a 30 días o menos. Nada supone un vuelo ni usa códigos de aeropuerto.
- **Accesibilidad:** todo lo tocable mide al menos 44px (campos y pestañas de celular, 48px), el cuerpo nunca baja de 16px y el foco siempre se ve. Las animaciones se apagan con `prefers-reduced-motion`.
- **Nombres:** en castellano y sin tildes para el dominio (`viajes`, `reservas`, `gastos`, `pagos`, `integrantes`, `opcion`, `reservada`, `descartada`) y en snake_case en SQL. Los tests van al lado del archivo (`lib/plata.test.ts`).
- **Git:** se trabaja en un branch o worktree, nunca en `main`. Los commits terminan con `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Montos escritos de otra forma:** `"1,545.60"`, `"1.545"`, `" 300 "`, `"-50"`, `"1545,605"`, `"USD 300"`. Se tienen que leer bien o rechazar con un mensaje, nunca guardar un valor equivocado sin avisar. Lo cubren los tests de `parseMonto` (Task 1).
2. **Doble envío de un pago** (doble toque, red lenta, reintento): tiene que quedar un solo pago. El id del pago se genera en el cliente y un `23505` cuenta como guardado. Lo cubre el e2e de doble clic (Task 11).
3. **Link mágico abierto en otro navegador** (lo piden desde la compu y lo abren desde el mail del celular): tiene que entrar igual. Por eso se usa `token_hash` y no PKCE. Lo cubre el e2e con dos contextos (Task 3).
4. **`next` malicioso o roto** (`//evil.com`, `https://evil.com`, `/\evil.com`) tiene que volver a `/`. Una invitación abierta sin sesión tiene que terminar en el viaje después del login. Lo cubren el test de `destinoSeguro` (Task 3) y el e2e de invitación (Task 5).
5. **Links de reserva con `javascript:` o sin protocolo:** el primero se rechaza y al segundo se le agrega `https://`, porque se renderizan como `href`. Lo cubre el test de `leerReserva` (Task 7).

---

### Task 1: Base del proyecto, plata y fechas

**Files:**
- Create: `package.json`, `tsconfig.json`, `next.config.ts`, `vitest.config.ts`, `.env.example`, `app/layout.tsx`, `app/page.tsx` (provisoria, la reemplaza la Task 4), `app/talon.css`, `app/icon.svg` (copia de `brand/talon-icon.svg`), `lib/plata.ts`, `lib/plata.test.ts`, `lib/fechas.ts`, `lib/fechas.test.ts`, `supabase/config.toml` (lo genera `supabase init`)
- Modify: `.gitignore` (agregar `supabase/.temp/`, `supabase/.branches/`, `playwright-report/`, `test-results/` y `next-env.d.ts`)

**Interfaces:**
- Produces (`lib/plata.ts`):
  - `MONEDAS: readonly ['USD','ARS','EUR','BRL','UYU','CLP']`
  - `parseMonto(texto: string): number | null` devuelve centavos. Da `null` si el texto es inválido, ambiguo o tiene más de 2 decimales.
  - `esDudoso(texto: string): boolean`, que es `/^\d{1,3},\d{3}$/` sobre el texto recortado.
  - `formatNumero(cents: number): string` → `"1.545,60"`
  - `formatMonto(cents: number, moneda: string): string` → `"USD 1.545,60"`
  - `type Saldo = { totalCents: number; pagadoCents: number; faltaCents: number; demasCents: number; pct: number; decimos: number; completo: boolean }`
  - `saldo(totalCents: number, pagadoCents: number): Saldo`
  - `type TotalMoneda = Saldo & { moneda: string }`
  - `totalesPorMoneda(items: { moneda: string; totalCents: number; pagadoCents: number }[], monedaViaje: string): TotalMoneda[]`. Va primero la moneda del viaje y después las demás en orden alfabético. Lo pagado de cada ítem se acota a su total.
  - `pagadoDe(gasto: { moneda: string; pagos: { moneda: string; monto_cents: number; equivalente_cents: number | null }[] }): number`: cada pago aporta su `monto_cents` si es de la misma moneda, su `equivalente_cents` si es de otra y 0 si es null.
- Produces (`lib/fechas.ts`):
  - `ZONA = 'America/Argentina/Buenos_Aires'`
  - `hoyISO(ahora?: Date): string` → `'YYYY-MM-DD'` en `ZONA`
  - `diasEntre(desde: string, hasta: string): number`
  - `fechaLarga(iso: string): string`, `fechaCorta(iso: string): string`, `diaCorto(iso: string): string`
  - `rango(inicio: string, fin: string): string` (con año) y `rangoCorto(inicio: string, fin: string): string` (sin año)
  - `cuentaRegresiva(hoy: string, inicio: string, fin: string): string | null`
  - `plazo(hoy: string, fechaLimite: string): string`
  - `hora(ts: string): string | null`
  - Todas aceptan `'YYYY-MM-DD'` o `'YYYY-MM-DDTHH:MM[:SS]'` y usan los primeros 10 caracteres para la fecha. Calculan con `Date.UTC`, sin la zona horaria del equipo, y nombran días y meses con arrays propios. `Intl` da "sept" y "sáb,", así que no sirve.

- [ ] **Step 1: Actualizar la CLI de Supabase**

Run: `scoop update supabase && supabase --version`
Expected: `3.x`. Después confirmá que existen `supabase test db --help` y `supabase gen types --help`, y anotá en el commit la sintaxis de `gen types` de la v3.

- [ ] **Step 2: Armar el proyecto a mano**

`create-next-app` no acepta la carpeta porque ya tiene `brand/`, `docs/` y otros archivos. Instalá las versiones de Global Constraints con `pnpm add` y `pnpm add -D` (más `@types/node@^22`, `@types/react@^19` y `@types/react-dom@^19`). Estos son los scripts de `package.json`:

```json
{ "dev": "next dev", "build": "next build", "start": "next start",
  "typecheck": "tsc --noEmit", "test": "vitest run",
  "test:db": "supabase test db", "test:e2e": "playwright test",
  "tipos": "supabase gen types --lang typescript > lib/supabase/tipos.ts" }
```

Ajustá `tipos` a lo que diga `supabase gen types --help` en la v3. `tsconfig.json` es el estándar de Next (`strict`, `moduleResolution: "bundler"`, `paths: {"@/*": ["./*"]}` y el plugin `next`). `vitest.config.ts` usa `environment: 'node'`, `include: ['lib/**/*.test.ts']` y el alias `@`.

- [ ] **Step 3: Portar los estilos y las letras**

`app/talon.css` es una copia de `docs/design/maquetas/talon.css` sin la línea del `@import` de Google Fonts y con las familias cambiadas, en este orden:

```bash
sed -e '/@import/d' -e 's/"Barlow Condensed"/var(--font-cond)/g' -e 's/\bBarlow\b/var(--font-body)/g' -e 's/"Red Hat Mono"/var(--font-mono)/g' docs/design/maquetas/talon.css > app/talon.css
```

`app/layout.tsx` carga con `next/font/google` las letras `Barlow` (400/500/600/700, `variable: '--font-body'`), `Barlow_Condensed` (600/700, `'--font-cond'`) y `Red_Hat_Mono` (500, `'--font-mono'`), todas con `subsets: ['latin']`. Las variables van en `<html lang="es">`. El layout importa `./talon.css` y define `metadata.title = { template: '%s · Talón', default: 'Talón' }`. `app/page.tsx` muestra por ahora solo `<main className="wrap"><h1 className="title">Talón</h1></main>`.

- [ ] **Step 4: Escribir los tests de plata (fallan)**

En `lib/plata.test.ts`:

```ts
test('parseMonto lee formatos de acá y de afuera', () => {
  expect(parseMonto('1.545,60')).toBe(154560)
  expect(parseMonto('1,545.60')).toBe(154560)   // si hay punto y coma, el último separa los centavos
  expect(parseMonto('1545,6')).toBe(154560)
  expect(parseMonto('300.5')).toBe(30050)
  expect(parseMonto('450.000')).toBe(45000000)
  expect(parseMonto('1.545')).toBe(154500)
  expect(parseMonto(' 12 ')).toBe(1200)
  expect(parseMonto('0')).toBe(0)
})
test('parseMonto rechaza lo inválido o ambiguo', () => {
  for (const t of ['', 'abc', '-50', 'USD 300', '1545,605', '1.5.5', '450,000', '1,545'])
    expect(parseMonto(t)).toBeNull()
})
test('esDudoso', () => {
  expect(esDudoso('450,000')).toBe(true)
  expect(esDudoso(' 1,545 ')).toBe(true)
  expect(esDudoso('450,00')).toBe(false)
  expect(esDudoso('1.545,60')).toBe(false)
})
test('formatMonto', () => {
  expect(formatMonto(154560, 'USD')).toBe('USD 1.545,60')
  expect(formatMonto(140000000, 'ARS')).toBe('ARS 1.400.000,00')
  expect(formatNumero(92023)).toBe('920,23')
})
test('saldo con los datos reales', () => {
  expect(saldo(230576, 76016)).toMatchObject({ faltaCents: 154560, pct: 33, decimos: 3, completo: false })
  expect(saldo(194220, 98800)).toMatchObject({ faltaCents: 95420, pct: 51, decimos: 5 })
  expect(saldo(92023, 0)).toMatchObject({ faltaCents: 92023, pct: 0, decimos: 0 })
})
test('saldo nunca muestra completo si falta algo', () => {
  expect(saldo(10000, 9996)).toMatchObject({ faltaCents: 4, pct: 99, decimos: 9, completo: false })
  expect(saldo(10000, 10000)).toMatchObject({ faltaCents: 0, pct: 100, decimos: 10, completo: true })
  expect(saldo(10000, 12000)).toMatchObject({ faltaCents: 0, demasCents: 2000, completo: true })
})
test('totalesPorMoneda no mezcla monedas ni descuenta lo pagado de más', () => {
  const t = totalesPorMoneda([
    { moneda: 'USD', totalCents: 230576, pagadoCents: 76016 },
    { moneda: 'USD', totalCents: 194220, pagadoCents: 98800 },
    { moneda: 'USD', totalCents: 92023, pagadoCents: 0 },
    { moneda: 'ARS', totalCents: 100000, pagadoCents: 150000 },
  ], 'USD')
  expect(t.map(x => x.moneda)).toEqual(['USD', 'ARS'])
  expect(t[0]).toMatchObject({ totalCents: 516819, pagadoCents: 174816, faltaCents: 342003, pct: 34, decimos: 3 })
  expect(t[1]).toMatchObject({ pagadoCents: 100000, completo: true })
})
test('pagadoDe cuenta la equivalencia y no resta lo que no se sabe', () => {
  expect(pagadoDe({ moneda: 'USD', pagos: [
    { moneda: 'USD', monto_cents: 40000, equivalente_cents: null },
    { moneda: 'ARS', monto_cents: 140000000, equivalente_cents: 100000 },
    { moneda: 'ARS', monto_cents: 50000000, equivalente_cents: null },
  ] })).toBe(140000)
})
```

- [ ] **Step 5: Run `pnpm test`**

Expected: FAIL, porque no existen los exports de `lib/plata.ts`.

- [ ] **Step 6: Implementar `lib/plata.ts`**

`parseMonto` sigue este orden. Recorta el texto y le saca los espacios. Si queda vacío, tiene signo, letras o `esDudoso` da verdadero, devuelve `null`. Si tiene punto y coma, el último que aparece separa los centavos. Si tiene solo coma, la coma separa los centavos. Si tiene solo punto, `^\d+\.\d{1,2}$` es decimal, `^\d{1,3}(\.\d{3})+$` son miles y cualquier otra cosa es `null`. Si la parte decimal tiene más de 2 dígitos, devuelve `null`. El resultado es `Math.round(n * 100)`. `formatNumero` usa `toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })`, que agrupa también los números de 4 cifras ("1.545,60"; se verificó en Node 22). `saldo` porta `falta`, `pct` y `decimos` de `docs/design/maquetas/talon.js`, líneas 11–17.

- [ ] **Step 7: Escribir los tests de fechas (fallan)**

En `lib/fechas.test.ts`:

```ts
expect(hoyISO(new Date('2026-11-13T02:00:00Z'))).toBe('2026-11-12')   // Buenos Aires es UTC−3
expect(diasEntre('2026-11-13', '2027-09-04')).toBe(295)
expect(diaCorto('2027-09-04')).toBe('sáb 4 de sep')
expect(fechaLarga('2027-09-07')).toBe('7 de septiembre de 2027')
expect(fechaCorta('2026-07-07T00:00:00')).toBe('7 jul 2026')
expect(rango('2027-09-04', '2027-09-18')).toBe('4 al 18 de septiembre de 2027')
expect(rango('2027-08-30', '2027-09-02')).toBe('30 de agosto al 2 de septiembre de 2027')
expect(rango('2026-12-28', '2027-01-03')).toBe('28 de diciembre de 2026 al 3 de enero de 2027')
expect(rangoCorto('2027-09-14T15:00:00', '2027-09-18T11:00:00')).toBe('14 al 18 de sep')
expect(rangoCorto('2027-08-30', '2027-09-02')).toBe('30 de ago al 2 de sep')
expect(cuentaRegresiva('2026-11-13', '2027-09-04', '2027-09-18')).toBe('Faltan 295 días')
expect(cuentaRegresiva('2027-09-03', '2027-09-04', '2027-09-18')).toBe('Falta 1 día')
expect(cuentaRegresiva('2027-09-04', '2027-09-04', '2027-09-18')).toBe('Empieza hoy')
expect(cuentaRegresiva('2027-09-10', '2027-09-04', '2027-09-18')).toBe('En curso')
expect(cuentaRegresiva('2027-09-19', '2027-09-04', '2027-09-18')).toBeNull()
expect(plazo('2027-09-07', '2027-09-07')).toBe('Vence hoy')
expect(plazo('2027-09-06', '2027-09-07')).toBe('Vence mañana')
expect(plazo('2027-08-10', '2027-09-07')).toBe('Vence en 28 días')
expect(plazo('2027-09-08', '2027-09-07')).toBe('Venció ayer')
expect(plazo('2027-09-10', '2027-09-07')).toBe('Venció hace 3 días')
expect(hora('2027-09-04T16:15:00')).toBe('16:15')
expect(hora('2027-09-04')).toBeNull()
```

- [ ] **Step 8: Run `pnpm test`, implementar `lib/fechas.ts` y volver a correrlo**

Expected: primero FAIL y, después de implementar, PASS. Las abreviaturas son `['dom','lun','mar','mié','jue','vie','sáb']` y `['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic']`. `hoyISO` usa `Intl.DateTimeFormat('en-CA', { timeZone: ZONA })`. Arriba de `ZONA` va el comentario `// shortcut: "hoy" fijo en Buenos Aires; Hoy (Plan 3) usa la hora del lugar del viaje`.

- [ ] **Step 9: Iniciar Supabase local**

Run: `supabase init` y después `supabase start` (con Docker abierto).

En `supabase/config.toml` dejá: `[auth] site_url = "http://localhost:3000"`, `additional_redirect_urls = ["http://localhost:3000/**"]`, `[auth.email] max_frequency = "1s"` y `[auth.rate_limit] email_sent = 100`. El e2e manda muchos mails, y el límite por defecto es de 2 por hora. Copiá la URL de la API y la clave publicable de `supabase status` a `.env.local`, que no se versiona. `.env.example` lleva los tres nombres de variables sin valores.

- [ ] **Step 10: Verificar**

Run: `pnpm test && pnpm typecheck && pnpm build`
Expected: todo pasa. Con `pnpm dev`, `http://localhost:3000` muestra "Talón" en Barlow sobre el gris del hall.

- [ ] **Step 11: Commit**

```bash
git add -A && git commit -m "feat: base de Next + Supabase local, formatos de plata y fechas"
```

---

### Task 2: Viajes, integrantes e invitaciones en la base

**Files:**
- Create: `supabase/migrations/<ts>_viajes.sql` (con `supabase migration new viajes`), `supabase/tests/database/000-ayudantes.sql`, `supabase/tests/database/010-viajes.sql`, `lib/supabase/tipos.ts` (generado)

**Interfaces:**
- Produces (SQL):
  - `create type rol_integrante as enum ('organizador','integrante')`
  - `viajes(id uuid pk default gen_random_uuid(), nombre text not null check (char_length(nombre) between 1 and 80), destino text not null, inicio date not null, fin date not null, moneda text not null default 'USD' check (moneda ~ '^[A-Z]{3}$'), portada_ruta text, creado_por uuid not null default auth.uid() references auth.users on delete cascade, creado_en timestamptz not null default now(), check (fin >= inicio))`
  - `integrantes(id uuid pk default gen_random_uuid(), viaje_id uuid not null references viajes on delete cascade, usuario_id uuid not null references auth.users on delete cascade, nombre text not null, rol rol_integrante not null default 'integrante', creado_en timestamptz not null default now(), unique (viaje_id, usuario_id), unique (id, viaje_id))`
  - `invitaciones(viaje_id uuid pk references viajes on delete cascade, token uuid not null unique default gen_random_uuid())`
  - `privado.es_integrante(v uuid) returns boolean` y `privado.es_organizador(v uuid) returns boolean`: `security definer`, `stable`, `set search_path = ''`. Con `v` nulo devuelven `false`.
  - Trigger `after insert on viajes` → `privado.viaje_creado()` (`security definer`): inserta al creador como `organizador`, con el nombre sacado de `raw_user_meta_data->>'full_name'`, después de `->>'name'` y si no, de la parte del email antes de la `@`. También inserta la fila de `invitaciones`.
  - `privado.unirse_a_viaje(p_token uuid) returns uuid` (`security definer`) y un envoltorio `public.unirse_a_viaje(p_token uuid) returns uuid` (`security invoker`) que lo llama. Si la persona ya es integrante, no hace nada y devuelve el viaje. Si el token no existe, lanza `raise exception 'invitacion_invalida'`.
  - Grants: `usage on schema privado` y `execute` sobre sus funciones a `authenticated`; `select, insert, update, delete on viajes` y `select, update on invitaciones` a `authenticated`; sobre `integrantes`, `select, delete` y `update (nombre)` a `authenticated`; `execute on function public.unirse_a_viaje` a `authenticated`.
  - Políticas:
    - `viajes`: select y update si `es_integrante(id)`; insert con check `creado_por = (select auth.uid())`; delete si `es_organizador(id)`.
    - `integrantes`: select si `es_integrante(viaje_id)`; delete si `es_organizador(viaje_id) and rol <> 'organizador'`; update si `usuario_id = (select auth.uid())`.
    - `invitaciones`: select y update si `es_organizador(viaje_id)`.
- Produces (tests): `tests.crear_usuario(email text, nombre text default null) returns uuid`, `tests.como(u uuid) returns void` (pone `request.jwt.claims` con `sub` y `role` = `authenticated` y hace `set_config('role','authenticated',true)`) y `tests.como_anonimo() returns void`. Se vuelve al rol de antes con `reset role`.

- [ ] **Step 1: Escribir `000-ayudantes.sql`**

Este archivo no lleva `begin/rollback`, así que queda en la base local hasta el próximo `supabase db reset`. Hace `create extension if not exists pgtap with schema extensions`, `create schema if not exists tests` y crea las funciones de arriba con `create or replace`. `crear_usuario` inserta en `auth.users (id, email, raw_user_meta_data, aud, role)`. Al final da `grant usage on schema tests` y `execute` sobre sus funciones a `authenticated` y `anon`, y corre `select plan(1); select pass('ayudantes'); select * from finish();`.

- [ ] **Step 2: Escribir `010-viajes.sql` (falla)**

Va entre `begin;` y `rollback;`, con `plan(n)`. Crea a A y B con `crear_usuario` y a A lo llama "Martín". Casos:
- A inserta un viaje con un id explícito y sin `returning`. Después A es `organizador` con nombre "Martín" y existe la fila de `invitaciones`.
- B ve 0 filas de ese viaje en `viajes`, `integrantes` e `invitaciones`.
- A inserta un viaje con `creado_por` igual a B: `throws_ok` con `42501`.
- `fin < inicio` da `throws_ok` con `23514`.
- B llama a `unirse_a_viaje(token)`, recibe el id del viaje, lo ve y queda con `rol = 'integrante'`. Si lo llama otra vez, sigue siendo una sola fila.
- `unirse_a_viaje(gen_random_uuid())` da `throws_ok` con `'invitacion_invalida'`.
- B cambia el nombre del viaje y el cambio queda. B borra el viaje y el viaje sigue existiendo. A lo borra y deja de existir (este caso va al final).
- B ve 0 filas en `invitaciones`. A regenera el token (`update … set token = gen_random_uuid()`), y el token viejo da `'invitacion_invalida'`.
- B cambia su propio `nombre` y el cambio queda. Cuando intenta cambiar el de A, no cambia nada. Cuando intenta cambiar su propio `rol`, da `throws_ok` con `42501` (grant de columna).
- A saca a B y la fila deja de existir. A intenta sacarse a sí mismo y sigue existiendo.
- `tests.como_anonimo()` y después `select` en `viajes` da `throws_ok` con `42501`.

Run: `supabase test db`
Expected: FAIL (las tablas no existen).

- [ ] **Step 3: Escribir la migración**

Va en `supabase/migrations/<ts>_viajes.sql`, con las Interfaces de arriba.

- [ ] **Step 4: Run `supabase db reset && supabase test db`**

Expected: PASS en todos los archivos.

- [ ] **Step 5: Generar tipos y commit**

Run: `pnpm tipos && pnpm typecheck`

```bash
git add supabase lib/supabase/tipos.ts && git commit -m "feat(db): viajes, integrantes e invitaciones con RLS"
```

---

### Task 3: Login y sesión

**Files:**
- Create:
  - Supabase: `lib/supabase/server.ts`, `lib/supabase/client.ts`, `proxy.ts`
  - Destino: `lib/destino.ts`, `lib/destino.test.ts`
  - Login: `app/login/page.tsx`, `app/login/FormularioLogin.tsx`, `app/login/acciones.ts`
  - Rutas: `app/auth/confirm/route.ts`, `app/auth/callback/route.ts`, `app/salir/route.ts`
  - Mail: `supabase/plantillas/link-magico.html`
  - E2E: `playwright.config.ts`, `e2e/ayudantes.ts`, `e2e/login.spec.ts`
- Modify: `supabase/config.toml`

**Interfaces:**
- Consumes: `Database` de `lib/supabase/tipos.ts`.
- Produces:
  - `crearClienteServidor(): Promise<SupabaseClient<Database>>`: sale del patrón de `C:\Users\User\Documents\SmartWine\apps\admin\lib\supabase\server.ts`, envuelto en `cache()` de React. Usa la clave publicable y `setAll` ignora el error de cookies de solo lectura.
  - `crearClienteNavegador(): SupabaseClient<Database>`: se guarda a nivel de módulo, como en SmartWine.
  - `usuarioActual(): Promise<{ id: string; email: string | null } | null>`: usa `getClaims()` y `sub`, con `cache()`.
  - `destinoSeguro(next: string | null | undefined): string`
  - `pedirLink(prev: { enviado: boolean; error?: string }, form: FormData): Promise<{ enviado: boolean; error?: string }>` (server action)
  - e2e: `mailNuevo(): string` → `` `p${Date.now()}${rand}@talon.test` `` y `entrar(page: Page, email: string, next?: string): Promise<void>`

- [ ] **Step 1: Escribir el test de `destinoSeguro` (falla)**

```ts
expect(destinoSeguro('/viajes/abc?x=1')).toBe('/viajes/abc?x=1')
for (const malo of [null, undefined, '', 'https://evil.com', '//evil.com', '/\\evil.com', 'viajes'])
  expect(destinoSeguro(malo)).toBe('/')
```

Run `pnpm test` (FAIL), implementalo y volvé a correrlo (PASS).

- [ ] **Step 2: Clientes y proxy**

`proxy.ts` sale del patrón de `C:\Users\User\Documents\SmartWine\apps\admin\proxy.ts`, sin las partes de plataforma. Las rutas públicas son `/login`, `/auth/` y `/api/ping`. Sin sesión, redirige a `/login?next=<pathname+search>`. Con sesión, si entra a `/login`, va a `/`. En `@supabase/ssr` 0.12, `setAll(cookies, headers)` recibe un segundo argumento: copiá esos headers a la respuesta, porque son los de no cachear. El matcher es el mismo de SmartWine.

- [ ] **Step 3: Link mágico con `token_hash`**

`supabase/plantillas/link-magico.html` es un mail corto en castellano ("Tocá para entrar a Talón. El link vale una hora.") con `<a href="{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=email">Entrá a Talón</a>`. En `config.toml`, `[auth.email.template.magic_link]` y `[auth.email.template.confirmation]` apuntan a ese archivo con `content_path` y `subject = "Tu link para entrar a Talón"`. Hay que cubrir los dos porque el primer mail de una persona nueva es el de confirmación.

`pedirLink` llama a `signInWithOtp({ email, options: { emailRedirectTo: `${origin}/auth/confirm?next=${encodeURIComponent(destinoSeguro(next))}` } })`. El `origin` sale de `(await headers()).get('origin')`. `app/auth/confirm/route.ts` llama a `verifyOtp({ type, token_hash })` y redirige a `destinoSeguro(next)`. Si falla, redirige a `/login?error=link`. `app/auth/callback/route.ts` llama a `exchangeCodeForSession(code)` (Google) y, si falla, redirige a `/login?error=google`. `app/salir/route.ts` es un POST con `signOut()` y redirige a `/login`.

- [ ] **Step 4: Pantalla de login**

Es un pase centrado con el logo, el título "Entrá a Talón" y el botón "Seguí con Google". `signInWithOAuth` se llama desde el cliente con `redirectTo: ${location.origin}/auth/callback?next=…`. Debajo va "O te mandamos un link a tu mail", con el campo "Tu mail" y el botón "Mandame el link". Cuando sale bien: "Listo. Revisá tu mail: el link vale una hora.".

Errores:
- `link`: "Ese link ya se usó o venció. Pedí otro."
- `google`: "No pudimos entrar con Google. Probá de nuevo o pedí un link por mail."
- Si Google no está configurado (pasa en local), se muestra el error que devuelve Supabase dentro de la caja de error.

- [ ] **Step 5: Escribir `e2e/login.spec.ts` (falla)**

`playwright.config.ts` usa `webServer: { command: 'pnpm dev', port: 3000, reuseExistingServer: true }` y `use.baseURL`. `entrar()` va a `/login?next=…`, completa el mail y lo manda. Después consulta Mailpit (`GET http://127.0.0.1:54324/api/v1/search?query=to:"<email>"` y luego `GET /api/v1/message/<ID>`) hasta que llega el mail, saca el link con `/http\S+token_hash=\S+?(?=["\s)])/` y lo abre. Casos:
- Un mail nuevo entra y termina en `/`.
- Pide el link en un contexto y lo abre en otro contexto nuevo: queda con sesión en el segundo (Review Focus 3).
- Sin sesión va a `/viajes/nuevo`, termina en `/login?next=%2Fviajes%2Fnuevo` y, después de entrar, `page.url()` termina en `/viajes/nuevo`.
- "Salí" vuelve a `/login`, y entrar a `/` lo manda otra vez a `/login`.

Run: `pnpm test:e2e e2e/login.spec.ts`
Expected: FAIL antes de terminar las Steps 2–4 y PASS después.

- [ ] **Step 6: Commit**

```bash
git add -A && git commit -m "feat: login con link mágico y Google, proxy de sesión"
```

---

### Task 4: Mis viajes, crear, editar y borrar un viaje

**Files:**
- Create:
  - Lógica: `lib/viajes.ts`, `lib/viajes.test.ts`, `lib/formulario.ts`, `lib/formulario.test.ts`
  - Formulario: `app/viajes/nuevo/page.tsx`, `app/viajes/FormularioViaje.tsx`, `app/viajes/acciones.ts`
  - Viaje: `app/viajes/[viajeId]/layout.tsx`, `app/viajes/[viajeId]/page.tsx`, `app/viajes/[viajeId]/editar/page.tsx`, `app/viajes/[viajeId]/reservas/page.tsx` (estado vacío), `app/viajes/[viajeId]/pagos/page.tsx` (estado vacío)
  - Componentes: `components/Barra.tsx`, `components/Campo.tsx`, `components/Confirmar.tsx`
  - E2E: `e2e/viajes.spec.ts`
- Modify: `app/page.tsx` (pasa a ser Mis viajes)

**Interfaces:**
- Consumes: `crearClienteServidor`, `usuarioActual`, `rango`, `cuentaRegresiva`, `hoyISO`, `MONEDAS`.
- Produces:
  - `type ResultadoFormulario<T> = { ok: true; fila: T } | { ok: false; errores: Record<string, string> }` (en `lib/formulario.ts`)
  - `lineas(texto: string | null): string[]`: recorta cada línea y saca las vacías.
  - `filas(form: FormData, prefijo: string): Record<string, string>[]`: lee claves `prefijo.N.campo`, ordena por `N` y saca las filas con todos los campos vacíos.
  - `leerViaje(form: FormData): ResultadoFormulario<{ nombre: string; destino: string; inicio: string; fin: string; moneda: string }>`
  - `clasificarViajes<T extends { inicio: string; fin: string }>(viajes: T[], hoy: string): { enCurso: T[]; proximos: T[]; pasados: T[] }`: los próximos van por `inicio` ascendente y los pasados por `fin` descendente.
  - Actions: `crearViaje(prev, form)`, `editarViaje(viajeId, prev, form)` y `borrarViaje(viajeId)`. Cada action, cuando falla, devuelve `{ ok: false; errores }`.
  - `<Barra viaje?: { id: string; nombre: string } activa?: 'reservas' | 'pagos' />`
  - `<Campo etiqueta error? …props del input />`
  - `<Confirmar titulo texto confirmar accion />`: un `<dialog>` con "Cancelar" y el botón sólido.

- [ ] **Step 1: Escribir tests de `lib/formulario.ts` y `lib/viajes.ts` (fallan)**

```ts
expect(lineas('Desayuno\n\n  Valija 23 kg ')).toEqual(['Desayuno', 'Valija 23 kg'])
const f = new FormData(); f.set('tramos.1.origen', 'Miami'); f.set('tramos.0.origen', 'Buenos Aires'); f.set('tramos.2.origen', ' ')
expect(filas(f, 'tramos')).toEqual([{ origen: 'Buenos Aires' }, { origen: 'Miami' }])
// leerViaje
expect(leerViaje(fd({ nombre: '', destino: 'Orlando', inicio: '2027-09-04', fin: '2027-09-18', moneda: 'USD' })))
  .toEqual({ ok: false, errores: { nombre: 'Poné un nombre.' } })
expect(leerViaje(fd({ nombre: 'Orlando + Miami', destino: 'Orlando', inicio: '2027-09-18', fin: '2027-09-04', moneda: 'USD' })).errores.fin)
  .toBe('El viaje no puede terminar antes de empezar.')
expect(leerViaje(fd({ nombre: 'X', destino: 'Y', inicio: '2027-09-04', fin: '2027-09-04', moneda: 'XXX' })).errores.moneda)
  .toBe('Elegí una moneda de la lista.')
// clasificarViajes con hoy = '2027-09-10': enCurso tiene el 4–18 sep; un viaje de 2027-12 está en proximos; uno de 2026-01 está en pasados
```

`fd()` es un helper del test que arma un `FormData` a partir de un objeto. También van los errores de destino vacío ("Poné el destino.") y de fecha vacía ("Poné la fecha.").

Run `pnpm test` (FAIL), implementá y volvé a correrlo (PASS).

- [ ] **Step 2: Pantallas**

- **Mis viajes** (`app/page.tsx`):
  - Barra con el logo y "Salí".
  - Secciones "En curso", "Próximos" y "Pasados", sin las vacías.
  - Cada viaje es un pase enlace con banda celeste: el nombre como título, `rango()` y el destino en `.mute`, y `cuentaRegresiva()` en Condensed 700.
  - Vacío: "Todavía no hay viajes. Creá el primero y sumá a quien viaja con vos." y el botón "Creá un viaje".
  - Con `?invitacion=invalida`, una tira punteada dice "Ese link de invitación ya no sirve. Pedile uno nuevo a quien organiza el viaje."
- **Formulario del viaje:** campos Nombre, Destino, Desde, Hasta y Moneda (un `select` con `MONEDAS`, que por defecto es USD). `crearViaje` inserta con `id = crypto.randomUUID()` y sin `.select()`, porque el trigger crea al organizador después del insert, y redirige a `/viajes/<id>`.
- **Layout del viaje:**
  - Carga el viaje. Si no lo ve, llama a `notFound()`.
  - `<Barra>` lleva las pestañas Reservas y Pagos, con `aria-current="page"` en la activa, y el nombre del viaje enlaza a `editar`.
  - `page.tsx` redirige a `pagos`, con el comentario `// Plan 2: acá va el Resumen`.
- **Editar:** el mismo formulario, el enlace "Integrantes" y, solo para el organizador, "Borrá el viaje" con `<Confirmar>`: "¿Borramos {nombre}? Se borran sus reservas, gastos y pagos. No se puede deshacer." Si el delete afecta 0 filas: "Solo quien organiza el viaje puede borrarlo."
- **Reservas y Pagos vacías:** "Todavía no cargaron reservas." y "Todavía no hay gastos. Cuando reserven algo con precio, aparece acá.", cada una con su botón de alta. El botón queda como enlace a la ruta que crean las Tasks 7 y 10.

- [ ] **Step 3: Escribir `e2e/viajes.spec.ts`**

Entra con un mail nuevo, crea "Orlando + Miami" (Orlando, 2027-09-04 a 2027-09-18, USD) y termina en `/viajes/<id>/pagos`. En `/` aparece en "Próximos" con `` `Faltan ${diasEntre(hoyISO(), '2027-09-04')} días` ``. Le cambia el nombre a "Orlando y Miami" y el cambio se ve. Lo borra y deja de aparecer.

Run: `pnpm test:e2e e2e/viajes.spec.ts`
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add -A && git commit -m "feat: mis viajes, crear, editar y borrar viaje"
```

---

### Task 5: Integrantes e invitación

**Files:**
- Create: `app/viajes/[viajeId]/integrantes/page.tsx`, `app/viajes/[viajeId]/integrantes/acciones.ts`, `components/CopiarLink.tsx`, `app/invitacion/[token]/route.ts`, `e2e/invitacion.spec.ts`

**Interfaces:**
- Consumes: `public.unirse_a_viaje`, las tablas `invitaciones` e `integrantes` y `<Confirmar>`.
- Produces: `regenerarLink(viajeId)`, `sacarIntegrante(viajeId, integranteId)` y `cambiarMiNombre(viajeId, prev, form)`.

- [ ] **Step 1: Pantalla**

- La lista de integrantes muestra el nombre con "(vos)" para la persona actual y "organiza" como rótulo.
- El organizador además ve:
  - el link `${origin}/invitacion/${token}`, con "Copiá el link" (el botón cambia a "Copiado" por 2s) y el texto "Mandáselo a quien viaja con vos. Entra con su cuenta y queda en el viaje.";
  - "Generá un link nuevo", con la aclaración "El link anterior deja de funcionar.";
  - "Sacá del viaje" en cada integrante, con `<Confirmar>`.
- El campo "Tu nombre en este viaje" va con el botón "Guardá".

- [ ] **Step 2: Ruta de invitación**

`app/invitacion/[token]/route.ts` es un GET. El proxy ya exige sesión y conserva el `next`. La ruta llama a `rpc('unirse_a_viaje', { p_token })` y redirige a `/viajes/<id>`. Si hay error, redirige a `/?invitacion=invalida`. Unirse dos veces no duplica nada, y una vista previa de WhatsApp no tiene sesión, así que no une a nadie.

- [ ] **Step 3: Escribir `e2e/invitacion.spec.ts`**

A crea un viaje y lee el link desde la página de Integrantes. B abre el link en un contexto nuevo y sin sesión, entra con `entrar()` y termina en `/viajes/<id>/pagos` (Review Focus 4). En la lista de A aparece B. A genera un link nuevo, B2 abre el viejo y termina en `/?invitacion=invalida`. A saca a B, y cuando B recarga el viaje ve el 404.

Run: `pnpm test:e2e e2e/invitacion.spec.ts`
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add -A && git commit -m "feat: integrantes e invitación por link"
```

---

### Task 6: Reservas, gastos y pagos en la base

**Files:**
- Create: `supabase/migrations/<ts>_reservas_y_pagos.sql`, `supabase/tests/database/020-reservas.sql`
- Modify: `lib/supabase/tipos.ts` (se regenera)

**Interfaces:**
- Produces (SQL):
  - Enums:
    - `tipo_reserva ('transporte','alojamiento','paquete','alquiler_auto','parque','excursion')`
    - `estado_reserva ('opcion','reservada','descartada')`
    - `categoria_gasto ('alojamiento','transporte','paquete','alquiler_auto','parques','actividades','otros')`. Paquete tiene categoría propia (**decisión mía**).
  - `reservas`:
    - Columnas: `id uuid pk default gen_random_uuid()`, `viaje_id uuid not null references viajes on delete cascade`, `tipo tipo_reserva not null`, `estado estado_reserva not null default 'opcion'`, `grupo text`, `incluida_en uuid`, `titulo text not null check (char_length(titulo) between 1 and 120)`, `inicio timestamp`, `fin timestamp`, `ciudad text`, `proveedor text`, `codigo text`, `precio_cents bigint check (precio_cents > 0)`, `moneda text check (moneda ~ '^[A-Z]{3}$')`, `incluye text[] not null default '{}'`, `link text`, `notas text`, `detalles jsonb not null default '{}'`, `creado_en timestamptz not null default now()`.
    - Claves: `unique (id, viaje_id)` y `foreign key (incluida_en, viaje_id) references reservas (id, viaje_id) on delete cascade`.
    - Checks: `(precio_cents is null or moneda is not null)`, `(fin is null or inicio is null or fin >= inicio)`, `(incluida_en is null or tipo <> 'paquete')` y `(incluida_en is null or grupo is null)`.
  - `gastos`: `id`, `viaje_id`, `reserva_id uuid unique`, `foreign key (reserva_id, viaje_id) references reservas (id, viaje_id) on delete set null (reserva_id)`, `concepto text not null`, `categoria categoria_gasto not null default 'otros'`, `total_cents bigint not null check (total_cents > 0)`, `moneda text not null check (…)`, `fecha_limite date`, `creado_en` y `unique (id, viaje_id)`.
  - `pagos`: `id uuid pk default gen_random_uuid()`, `viaje_id`, `gasto_id uuid not null`, `foreign key (gasto_id, viaje_id) references gastos (id, viaje_id)` (restrict), `fecha date not null`, `monto_cents bigint not null check (> 0)`, `moneda text not null check (…)`, `equivalente_cents bigint check (> 0)`, `pagado_por uuid`, `foreign key (pagado_por, viaje_id) references integrantes (id, viaje_id) on delete set null (pagado_por)` y `creado_en`. Si la moneda del pago es la del gasto, `equivalente_cents` queda en null y el pago cubre su `monto`. Si es otra, null quiere decir "todavía no lo sé".
  - `privado.categoria_de(t tipo_reserva) returns categoria_gasto` (`immutable`): `parque` → `parques`, `excursion` → `actividades` y el resto con su mismo nombre.
  - Triggers. Son todos `security invoker`, así que RLS se aplica dentro de ellos, y llevan `set search_path = ''`:
    - `before insert or update of incluida_en, estado on reservas` → `privado.validar_incluida()`. Si `incluida_en` no es null: si el padre no es `paquete`, lanza `raise exception 'incluida_sin_paquete'`; después copia el estado del padre y pone en null `precio_cents` y `moneda`.
    - `after insert or update of estado, precio_cents on reservas` → `privado.reserva_cambio()`:
      1. Si es un paquete y cambió su estado, se lo copia a sus incluidas.
      2. Si es `reservada`, no está incluida, tiene precio y no tiene gasto, inserta el gasto con `concepto = titulo`, `categoria_de(tipo)`, `total = precio` y `moneda`.
      3. Si pasó a `reservada` (en un insert, o porque antes no lo estaba) y tiene `grupo`, pone `descartada` a las demás del mismo viaje y grupo que no estén descartadas.
      4. Si dejó de estar `reservada`, llama a `privado.soltar_gasto(id)`.
    - `before delete on reservas` → `privado.soltar_gasto(old.id)`.
    - `privado.soltar_gasto(r uuid)` borra el gasto de la reserva si no tiene pagos. Si tiene pagos, lo deja: el FK lo convierte en gasto sin reserva cuando se borra la reserva.
  - Grants y RLS: `select, insert, update, delete` a `authenticated` en las tres tablas. Las 4 políticas de cada tabla usan `privado.es_integrante(viaje_id)` (using y with check).

- [ ] **Step 1: Escribir `020-reservas.sql` (falla)**

Prepara a A, B, el viaje V de A y el viaje W de B. Cada caso cuenta gastos con `results_eq` o `is`:
- El RIU, insertado `reservada` con `precio_cents 92023`, `USD` y `tipo alojamiento`, tiene 1 gasto con `total_cents 92023`, `categoria 'alojamiento'` y `concepto 'Hotel RIU'`.
- Una opción con precio no tiene gasto. Cuando pasa a `reservada`, tiene 1.
- Una reservada sin precio no tiene gasto. Cuando se le pone `precio_cents 120000`, tiene 1.
- En el grupo `'Auto Orlando → Miami'` con las opciones A1, A2 y A3, A2 pasa a `reservada`: A1 y A3 quedan `descartada` y solo A2 tiene gasto.
- A2 está reservada con un pago y se reserva A1, del mismo grupo: A2 queda `descartada` y su gasto sigue (con `reserva_id` de A2). A1 tiene su propio gasto.
- A1 vuelve a `opcion`: su gasto, que no tenía pagos, se borra. A3 pasa de `descartada` a `opcion` y las demás no cambian.
- El paquete Disney `reservada` con `precio_cents 230576` y 2 incluidas (alojamiento y parque): las 2 quedan `reservada` y hay 1 solo gasto. Cuando Disney pasa a `opcion`, las incluidas también.
- Una incluida insertada con `precio_cents 100` queda guardada con `precio_cents` null.
- Una incluida cuyo padre es un alojamiento da `throws_ok` con `'incluida_sin_paquete'`. Un paquete dentro de un paquete da `throws_ok` con `23514`.
- Una reserva de V con `incluida_en` apuntando a un paquete de W da `throws_ok` con `23503`.
- Borrar una reserva cuyo gasto no tiene pagos borra el gasto. Si el gasto tiene pagos, queda con `reserva_id` null.
- `precio_cents 0` da `throws_ok` con `23514`.
- Borrar un gasto con pagos da `throws_ok` con `23503`.
- Un pago con `pagado_por` de un integrante de W da `throws_ok` con `23503`.
- B ve 0 reservas, gastos y pagos de V. Insertar un pago en un gasto de V da `throws_ok` con `42501`.

Run: `supabase test db`
Expected: FAIL.

- [ ] **Step 2: Escribir la migración**

Va con las Interfaces de arriba. La de `viajes` no se toca.

- [ ] **Step 3: Run `supabase db reset && supabase test db`**

Expected: PASS en `000`, `010` y `020`.

- [ ] **Step 4: Run `pnpm tipos && pnpm typecheck`, y commit**

```bash
git add supabase lib/supabase/tipos.ts && git commit -m "feat(db): reservas, gastos y pagos con triggers de estado"
```

---

### Task 7: Alta, edición y detalle de reservas

**Files:**
- Create:
  - Lógica: `lib/reservas/tipos.ts`, `lib/reservas/leer.ts`, `lib/reservas/leer.test.ts`
  - Pantallas: `app/viajes/[viajeId]/reservas/nueva/page.tsx`, `app/viajes/[viajeId]/reservas/[reservaId]/page.tsx`, `app/viajes/[viajeId]/reservas/[reservaId]/editar/page.tsx`, `app/viajes/[viajeId]/reservas/FormularioReserva.tsx`
  - Acciones y componentes: `app/viajes/[viajeId]/reservas/acciones.ts`, `components/Filas.tsx`
  - E2E: `e2e/reservas.spec.ts`

**Interfaces:**
- Consumes: `parseMonto`, `esDudoso`, `lineas`, `filas`, `ResultadoFormulario` y `Database`.
- Produces:
  - `TIPOS: Record<TipoReserva, { etiqueta: string; seccion: string; fechas: 'fecha' | 'fechahora' }>`. Las etiquetas son "Transporte", "Alojamiento", "Paquete", "Alquiler de auto", "Entradas a parque" y "Excursión". Las secciones, "Transporte", "Alojamiento", "Paquetes", "Alquiler de auto", "Parques" y "Excursiones". Solo `parque` usa `'fecha'`.
  - `MEDIOS = { avion: 'Avión', micro: 'Micro', tren: 'Tren', barco: 'Barco' }`
  - `type FilaReserva = Omit<ReservaInsert, 'viaje_id'>`
  - `leerReserva(tipo: TipoReserva, form: FormData, opciones: { monedaViaje: string; incluida?: boolean }): ResultadoFormulario<FilaReserva & { incluidas?: FilaReserva[] }>`. Con `incluida: true` ignora precio, moneda, estado y grupo.
  - Claves del FormData:
    - Comunes: `titulo`, `estado` (`opcion` | `reservada`), `grupo`, `inicio`, `fin`, `ciudad`, `proveedor`, `codigo`, `precio`, `moneda`, `incluye`, `link` y `notas`.
    - transporte: `medio`, `tramos.N.{origen,destino,salida,llegada,numero}`, `escalas`, `terminal` y `pasajeros`.
    - alojamiento: `direccion`, `contacto`, `cancelacion_politica` y `cancelacion_limite`.
    - alquiler_auto: `retiro_lugar`, `devolucion_lugar`, `seguro` y `deposito`. `inicio` es el retiro y `fin` la devolución.
    - parque: `tipo_entrada` y `titulares`. `inicio` y `fin` son la validez.
    - excursion: `punto_encuentro` y `duracion`. `inicio` es la hora de encuentro.
    - paquete: `incluidas.N.{tipo,titulo,inicio,fin,ciudad}`.
  - Los campos propios de cada tipo van en `detalles`, con esos mismos nombres. Los tramos van como un array `detalles.tramos`.
  - Actions:
    - `crearReserva(viajeId, tipo, incluidaEn: string | null, prev, form)`: inserta con `id = crypto.randomUUID()` y después las incluidas con `incluida_en = id`, en un solo insert de array. Lleva el comentario `// shortcut: no es atómico; si falla el segundo insert queda el paquete solo y se muestra el error`. Redirige al detalle.
    - `editarReserva(viajeId, reservaId, tipo, prev, form)`: no cambia `estado` ni las incluidas.

- [ ] **Step 1: Escribir `leer.test.ts` (falla)**

```ts
const base = { monedaViaje: 'USD' }
// alojamiento ya reservado
const r = leerReserva('alojamiento', fd({ titulo: 'Hotel RIU', estado: 'reservada', ciudad: 'Miami',
  inicio: '2027-09-14T15:00', fin: '2027-09-18T11:00', precio: '920,23', moneda: 'USD', codigo: 'RZ51902',
  incluye: 'Desayuno\n\n Valija 23 kg ', link: 'riu.com/miami' }), base)
expect(r).toMatchObject({ ok: true, fila: { estado: 'reservada', precio_cents: 92023, moneda: 'USD',
  inicio: '2027-09-14T15:00:00', fin: '2027-09-18T11:00:00', incluye: ['Desayuno', 'Valija 23 kg'],
  link: 'https://riu.com/miami' } })
// errores
expect(leerReserva('alojamiento', fd({ titulo: 'X', ciudad: '', precio: '450,000' }), base))
  .toMatchObject({ ok: false, errores: { ciudad: 'Poné la ciudad: con ella se arma el itinerario.',
    precio: '¿Quisiste decir 450.000? Acá la coma separa los centavos.' } })
expect(leerReserva('excursion', fd({ titulo: 'X', precio: '0' }), base).errores.precio).toBe('Si no tiene costo, dejalo vacío.')
expect(leerReserva('excursion', fd({ titulo: 'X', precio: 'abc' }), base).errores.precio).toBe('Escribí el monto con números, por ejemplo 1.545,60.')
expect(leerReserva('excursion', fd({ titulo: 'X', link: 'javascript:alert(1)' }), base).errores.link).toBe('Pegá un link que empiece con https://.')
expect(leerReserva('excursion', fd({ titulo: 'X', inicio: '2027-09-10T10:00', fin: '2027-09-09T10:00' }), base).errores.fin)
  .toBe('Termina antes de empezar. Revisá las fechas.')
expect(leerReserva('excursion', fd({ titulo: '' }), base).errores.titulo).toBe('Poné un nombre.')
// sin precio → sin moneda; moneda vacía con precio → la del viaje
expect(leerReserva('excursion', fd({ titulo: 'X', precio: '' }), base).fila).toMatchObject({ precio_cents: null, moneda: null })
expect(leerReserva('excursion', fd({ titulo: 'X', precio: '10' }), base).fila.moneda).toBe('USD')
// transporte: título y fechas salen de los tramos
const t = leerReserva('transporte', fd({ medio: 'avion', titulo: '',
  'tramos.0.origen': 'Buenos Aires', 'tramos.0.destino': 'Panamá', 'tramos.0.salida': '2027-09-04T01:10', 'tramos.0.llegada': '2027-09-04T07:00',
  'tramos.1.origen': 'Panamá', 'tramos.1.destino': 'Miami', 'tramos.1.salida': '2027-09-04T09:00', 'tramos.1.llegada': '2027-09-04T16:15' }), base)
expect(t.fila).toMatchObject({ titulo: 'Buenos Aires → Miami', inicio: '2027-09-04T01:10:00', fin: '2027-09-04T16:15:00' })
expect(t.fila.detalles.tramos).toHaveLength(2)
expect(leerReserva('transporte', fd({ medio: 'micro', titulo: 'X' }), base).errores.tramos).toBe('Agregá al menos un tramo.')
// parque: fechas sin hora
expect(leerReserva('parque', fd({ titulo: '3-Day Ticket', inicio: '2027-09-06', fin: '2027-09-10' }), base).fila.inicio).toBe('2027-09-06T00:00:00')
// paquete con incluidas
const p = leerReserva('paquete', fd({ titulo: 'Disney', estado: 'reservada', precio: '2.305,76',
  'incluidas.0.tipo': 'alojamiento', 'incluidas.0.titulo': 'Art of Animation', 'incluidas.0.ciudad': 'Orlando',
  'incluidas.0.inicio': '2027-09-06T16:00', 'incluidas.0.fin': '2027-09-10T11:00' }), base)
expect(p.fila.incluidas).toEqual([expect.objectContaining({ tipo: 'alojamiento', titulo: 'Art of Animation', ciudad: 'Orlando', precio_cents: null })])
expect(leerReserva('paquete', fd({ titulo: 'X', 'incluidas.0.tipo': 'paquete', 'incluidas.0.titulo': 'Y' }), base).errores['incluidas.0.tipo'])
  .toBe('Un paquete no puede ir dentro de otro.')
// incluida: ignora la plata
expect(leerReserva('alojamiento', fd({ titulo: 'X', ciudad: 'Orlando', precio: '100', estado: 'reservada' }), { ...base, incluida: true }).fila)
  .toMatchObject({ precio_cents: null, moneda: null })
```

Run: `pnpm test`
Expected: FAIL.

- [ ] **Step 2: Implementar `lib/reservas/tipos.ts` y `lib/reservas/leer.ts`**

`leerReserva` valida con zod 4 y junta los errores por clave. Las fechas `datetime-local` (`YYYY-MM-DDTHH:MM`) se guardan con `:00` al final, y las de tipo `date`, con `T00:00:00`. Para el link: si no tiene esquema, le agrega `https://`, y si el esquema no es `http` ni `https`, da error.

Run: `pnpm test`
Expected: PASS.

- [ ] **Step 3: Formulario y pantallas**

- **Nueva:** sin `?tipo` muestra "¿Qué querés agregar?" con un pase enlace por tipo. Acepta `?grupo=` y `?incluida_en=`.
- **El formulario:**
  - Usa `useActionState` y muestra `<Campo>` con su error debajo.
  - Estado con dos chips: "Es una opción" y "Ya está reservada".
  - "Grupo de opciones (opcional)" con un `datalist` de los grupos del viaje y la ayuda "Las opciones del mismo grupo compiten entre sí: al reservar una, las otras se descartan."
  - Precio con `inputmode="decimal"`, que al salir del campo se reescribe con `formatNumero`, y su moneda.
  - "Qué incluye (uno por línea)", Link y Notas.
  - Después, los campos del tipo. `<Filas prefijo>` sirve para los tramos y las incluidas: es un cliente con "Agregá otro tramo" o "Agregá algo incluido" y "Sacá" por fila.
  - Las incluidas solo se cargan al crear el paquete. Al editarlo, se listan como enlaces a su propia edición.
- **Detalle:** el título y una frase con tipo, fechas (`rangoCorto` y `hora`) y ciudad. El código va en `.code`. También muestra qué incluye, link, notas y los datos del tipo. Si la reserva es incluida: "Incluida en {paquete}" (enlace) y "Sigue el estado del paquete." Si es un paquete, la lista de incluidas y "Agregá algo incluido" (`nueva?incluida_en=<id>`). Arriba va "Editá la reserva". Los botones de estado los suma la Task 8.

- [ ] **Step 4: Escribir `e2e/reservas.spec.ts` (alta y edición)**

Crea el alojamiento "Hotel RIU" ya reservado, Miami, 14 al 18 de septiembre, precio "920,23". El detalle muestra "14 al 18 de sep" y el código. Le cambia el código y el cambio se ve. Crea el paquete Disney con 1 incluida, y el detalle de Disney la lista.

Run: `pnpm test:e2e e2e/reservas.spec.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat: alta, edición y detalle de reservas por tipo"
```

---

### Task 8: Lista de reservas, comparar opciones y cambiar de estado

**Files:**
- Create: `lib/reservas/agrupar.ts`, `lib/reservas/agrupar.test.ts`, `components/Talon.tsx`
- Modify: `app/viajes/[viajeId]/reservas/page.tsx`, `app/viajes/[viajeId]/reservas/[reservaId]/page.tsx`, `app/viajes/[viajeId]/reservas/acciones.ts`, `e2e/reservas.spec.ts`

**Interfaces:**
- Consumes: `saldo`, `pagadoDe`, `formatMonto`, `TIPOS` y `<Confirmar>`.
- Produces:
  - `type ReservaLista = ReservaRow & { gasto: (GastoRow & { pagos: PagoRow[] }) | null; incluidas: ReservaRow[] }`
  - `agruparReservas(reservas: ReservaRow[], gastos: (GastoRow & { pagos: PagoRow[] })[]): { porDecidir: { nombre: string | null; tipo: TipoReserva; opciones: ReservaLista[] }[]; secciones: { tipo: TipoReserva; titulo: string; reservas: ReservaLista[]; descartadas: ReservaLista[] }[] }`
  - `filasComparacion(tipo: TipoReserva, opciones: ReservaRow[]): { rotulo: string; valores: string[]; mejor?: number }[]`
  - El talón de cada reserva sale de `saldo(gasto.total_cents, pagadoDe(gasto))`, con las funciones de la Task 1.
  - `<Talon variante="falta" | "pagado" saldo={Saldo} moneda={string} />`: marca porta `.stub` de las maquetas, con "Falta" y el monto, los 10 agujeros con `aria-hidden` y "de USD Y", o "Pago completo". En la variante "pagado" muestra "Pagado", el porcentaje y lo pagado. Por ahora es estático: la animación la suma la Task 11.
  - Actions:
    - `cambiarEstado(viajeId, reservaId, estado, prev): Promise<{ aviso?: string; error?: string }>`. Antes de cambiar el estado, busca las reservas que van a dejar `reservada` (la misma, o las del grupo que estén reservadas si el estado nuevo es `reservada`) y cuyo gasto tiene pagos. Si encuentra alguna, el aviso es `"{titulo} tenía pagos: su gasto sigue en Pagos."` (si son varias, una frase por cada una).
    - `borrarReserva(viajeId, reservaId)`: redirige a la lista de reservas.

- [ ] **Step 1: Escribir `agrupar.test.ts` (falla)**

- Tres opciones del grupo "Auto" dan un `porDecidir` con `nombre: 'Auto'`, 3 opciones ordenadas por `precio_cents` ascendente (las que no tienen precio van al final) y `tipo` del primero.
- Una opción sin grupo da un grupo propio con `nombre: null`.
- Las reservadas van en `secciones` en el orden paquete, transporte, alojamiento, alquiler_auto, parque y excursion. No aparecen las secciones vacías, y dentro de cada una se ordenan por `inicio` ascendente (las que no tienen fecha van al final) y después por `titulo`.
- Las incluidas no aparecen sueltas: van en `paquete.incluidas`.
- Las descartadas van en `seccion.descartadas` de su tipo. Una sección que tiene solo descartadas aparece igual.
- `gasto` se une por `reserva_id`.
- `filasComparacion('alquiler_auto', [312, 268, 405 en USD])` da una fila "Precio total" con `valores: ['USD 312,00','USD 268,00','USD 405,00']` y `mejor: 1`. Si las monedas son distintas, no hay `mejor`. Sin precio, el valor es "Sin precio".
- Los rótulos de cada tipo son:
  - transporte: "Precio total", "Salida", "Llegada", "Escalas" e "Incluye".
  - alojamiento: "Precio total", "Ciudad", "Fechas", "Cancelación" e "Incluye".
  - alquiler_auto: "Precio total", "Retiro", "Devolución", "Seguro" e "Incluye".
  - parque: "Precio total", "Entrada", "Validez" e "Incluye".
  - excursion: "Precio total", "Encuentro", "Duración" e "Incluye".
  - paquete: "Precio total", "Fechas" e "Incluye".

Run `pnpm test` (FAIL), implementá y volvé a correrlo (PASS).

- [ ] **Step 2: Pantalla de lista según `docs/design/maquetas/reservas.html`**

- Arriba va "Agregá una reserva".
- **Por decidir:**
  - Con 2 o más opciones, la tabla de comparación es un solo pase (`.cmp`). El encabezado de cada columna lleva el título y "Ver en la web" si hay link, y "la más barata" va en `mejor`. Al pie de cada columna hay un form con "Reservá", con `aria-label="Reservá {titulo}"`. Debajo: "Al reservar una, las otras pasan a descartadas. Podés volver atrás." y "Agregá otra opción" (`nueva?tipo=…&grupo=…`).
  - Con una sola opción, es un pase con "Reservá".
- **Secciones por tipo:** las reservas con gasto llevan `<Talon variante="falta">` y las que no, "Sin costo cargado". Los paquetes muestran sus incluidas y su `incluye` en `.inc`.
- **Descartadas:** van en `<details>` con el resumen "Descartadas ({n})". Cada una lleva la etiqueta `.tag.desc` "Descartada", el título `.struck` y el form "Volver a opción".
- Los estilos de cada página (`.cmp`, `.inc`, `.past`) se copian del `<style>` de `reservas.html` al final de `app/talon.css`, en una sección comentada `/* Reservas */`.

- [ ] **Step 3: Estado y borrado en el detalle**

- Opción: "Reservá" (sólido) y "Descartá".
- Reservada: "Pasala a opción".
- Descartada: "Volver a opción".
- Incluida: ningún botón.
- El aviso de `cambiarEstado` va debajo, en un `<p role="status">`.
- "Borrá la reserva" usa `<Confirmar>`. El texto suma "También se borran las {n} reservas incluidas." si las hay y "Su gasto tiene pagos: queda en Pagos como gasto sin reserva." si el gasto tiene pagos.

- [ ] **Step 4: Agregar a `e2e/reservas.spec.ts`**

Crea 3 opciones de alquiler de auto en el grupo "Auto Orlando → Miami", con precios 312, 268 y 405. En Por decidir hay una tabla con 3 columnas y "la más barata" va junto a la de 268. Toca "Reservá" en la de 268: queda en "Alquiler de auto" con "Falta" "USD 268,00", y "Descartadas (2)" lista las otras dos. "Volver a opción" en una de ellas la devuelve a Por decidir como opción única.

Run: `pnpm test:e2e e2e/reservas.spec.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat: lista de reservas, comparar opciones y cambiar de estado"
```

---

### Task 9: Adjuntos y portada

**Files:**
- Create: `supabase/migrations/<ts>_archivos.sql`, `supabase/tests/database/030-archivos.sql`, `lib/archivos.ts`, `lib/archivos.test.ts`, `components/SubirArchivo.tsx`, `e2e/fixtures/voucher.pdf` (PDF chico de una página), `e2e/adjuntos.spec.ts`
- Modify:
  - Reservas: `app/viajes/[viajeId]/reservas/[reservaId]/page.tsx` y `app/viajes/[viajeId]/reservas/acciones.ts`
  - Viajes: `app/viajes/FormularioViaje.tsx` y `app/viajes/acciones.ts`
  - Mis viajes: `app/page.tsx`

**Interfaces:**
- Produces (SQL):
  - `adjuntos(id uuid pk default gen_random_uuid(), viaje_id uuid not null, reserva_id uuid not null, foreign key (reserva_id, viaje_id) references reservas (id, viaje_id) on delete cascade, ruta text not null unique, nombre text not null, tipo_mime text not null, creado_en timestamptz not null default now())`, con grants y RLS iguales a los de la Task 6.
  - `privado.viaje_de_ruta(nombre text) returns uuid` (`immutable`): devuelve el primer segmento si es un uuid y null si no.
  - Buckets privados, creados con `insert into storage.buckets`: `adjuntos` (10485760 bytes; `application/pdf`, `image/png`, `image/jpeg`, `image/webp` e `image/heic`) y `portadas` (5242880 bytes; `image/png`, `image/jpeg` e `image/webp`).
  - Políticas sobre `storage.objects` para `authenticated`: select, insert y delete con `bucket_id in ('adjuntos','portadas') and privado.es_integrante(privado.viaje_de_ruta(name))`. No hace falta update porque las rutas no se repiten.
- Produces (TS):
  - `sanear(nombre: string): string`
  - `rutaAdjunto(viajeId: string, reservaId: string, id: string, archivo: string): string` → `` `${viajeId}/${reservaId}/${id}-${sanear(archivo)}` ``
  - `rutaPortada(viajeId: string, id: string, archivo: string): string`
  - `revisarArchivo(f: { size: number; type: string }, tipo: 'adjunto' | 'portada'): string | null`: devuelve el mensaje de error o null.
  - Actions: `registrarAdjunto(viajeId, reservaId, { ruta, nombre, tipo_mime })`, `borrarAdjunto(viajeId, adjuntoId)`, `ponerPortada(viajeId, ruta)` y `quitarPortada(viajeId)`. `ponerPortada` y `quitarPortada` borran el objeto anterior.
  - `borrarReserva` y `borrarViaje` cambian: juntan las rutas (los adjuntos de la reserva y de sus incluidas, o los de todo el viaje más la portada) antes del delete y las borran de Storage después.

- [ ] **Step 1: Escribir los tests (fallan)**

En `archivos.test.ts`:
- `sanear('Voucher Señor José (1).PDF')` da `'voucher-senor-jose-1.pdf'`: minúsculas, sin tildes, todo lo que no sea `[a-z0-9.]` pasa a `-`, sin guiones repetidos y conservando la extensión.
- `revisarArchivo({ size: 11e6, type: 'application/pdf' }, 'adjunto')` da `'Ese archivo pesa más de 10 MB.'`.
- `revisarArchivo({ size: 1e3, type: 'text/plain' }, 'adjunto')` da `'Subí un PDF o una imagen.'`.
- `revisarArchivo({ size: 6e6, type: 'image/jpeg' }, 'portada')` da `'La portada puede pesar hasta 5 MB.'`.

En `030-archivos.sql`:
- A inserta en `storage.objects (bucket_id, name)` el objeto `('adjuntos', '<V>/<reserva>/x.pdf')` y funciona.
- B inserta en la misma ruta y da `throws_ok` con `42501`.
- B ve 0 filas en `storage.objects` y en `adjuntos` de V.
- La ruta `'sin-uuid/x.pdf'` da `throws_ok` con `42501` y no un error de cast.

Run: `pnpm test && supabase test db`
Expected: FAIL.

- [ ] **Step 2: Migración y lógica**

Escribí `lib/archivos.ts` y la migración, y corré `supabase db reset && supabase test db && pnpm test`.
Expected: PASS.

- [ ] **Step 3: Interfaz**

- `<SubirArchivo>` es un cliente: input `file` con `accept` y `revisarArchivo`. Sube con `crearClienteNavegador().storage.from(bucket).upload(ruta, file)` y después llama a la action. Lleva el comentario `// shortcut: si la action falla queda el objeto huérfano en Storage; limpiar si molesta`.
- **Detalle de reserva:** la sección "Adjuntos" lista cada archivo con el nombre como enlace a una URL firmada de 1 hora (`createSignedUrls`, en el servidor) y "Borrá" en cada uno. Abajo va "Subí un voucher o QR".
- **Formulario del viaje (solo en edición):** "Portada (opcional)", con la vista previa y "Quitá la portada".
- **Mis viajes:** si el viaje tiene portada, la imagen va arriba del pase, con 120px de alto y `object-fit: cover`. Si no tiene, va la banda celeste.

- [ ] **Step 4: Escribir `e2e/adjuntos.spec.ts`**

Sube `voucher.pdf` a una reserva: aparece en la lista y `request.get(href)` devuelve 200. Lo borra y la lista queda vacía. Sube una portada y Mis viajes muestra `img`. Sube otro adjunto, guarda su `href` y borra la reserva: `request.get(href)` ya no devuelve 200, porque el objeto se borró de Storage.

Run: `pnpm test:e2e e2e/adjuntos.spec.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat: adjuntos de reservas y portada del viaje en Storage"
```

---

### Task 10: Pagos: compras, totales y gastos

**Files:**
- Create:
  - Lógica: `lib/pagos/armar.ts`, `lib/pagos/armar.test.ts`, `lib/pagos/leer.ts`, `lib/pagos/leer.test.ts`
  - Gasto: `app/viajes/[viajeId]/pagos/gasto/nuevo/page.tsx`, `app/viajes/[viajeId]/pagos/gasto/[gastoId]/page.tsx`, `app/viajes/[viajeId]/pagos/FormularioGasto.tsx`, `app/viajes/[viajeId]/pagos/acciones.ts`
  - Componentes y e2e: `components/TiraVence.tsx`, `e2e/pagos.spec.ts`
- Modify: `app/viajes/[viajeId]/pagos/page.tsx` y `app/viajes/[viajeId]/reservas/page.tsx` ("Agregá el costo" pasa a enlazar a `pagos/gasto/nuevo?reserva=<id>`)

**Interfaces:**
- Consumes: `saldo`, `totalesPorMoneda`, `pagadoDe`, `plazo`, `diasEntre`, `rangoCorto`, `fechaLarga`, `fechaCorta`, `<Talon>` y `<Confirmar>`.
- Produces:
  - `type PagoVista = { id: string; fecha: string; montoCents: number; moneda: string; equivalenteCents: number | null; cubreCents: number | null; quien: string; pagadoPor: string | null }`
  - `type Compra = Saldo & { id: string; concepto: string; categoria: CategoriaGasto; moneda: string; fechaLimite: string | null; reserva: { id: string; titulo: string; estado: EstadoReserva; inicio: string | null; fin: string | null } | null; pagos: PagoVista[]; sinEquivalencia: number }`
  - `armarPagos(entrada: { gastos: (GastoRow & { pagos: PagoRow[] })[]; reservas: ReservaRow[]; integrantes: IntegranteRow[]; yo: string; hoy: string; monedaViaje: string }): { totales: TotalMoneda[]; compras: Compra[]; vencen: (Compra & { plazo: string })[]; sinCosto: ReservaRow[] }`
  - `CATEGORIAS: Record<CategoriaGasto, string>`: "Alojamiento", "Transporte", "Paquete", "Alquiler de auto", "Parques", "Actividades" y "Otros".
  - `leerGasto(form: FormData, monedaViaje: string): ResultadoFormulario<{ concepto: string; categoria: CategoriaGasto; total_cents: number; moneda: string; fecha_limite: string | null }>`
  - Actions: `crearGasto(viajeId, reservaId: string | null, prev, form)`, `editarGasto(viajeId, gastoId, prev, form)` y `borrarGasto(viajeId, gastoId)`. Si `borrarGasto` recibe `23503`: "Tiene pagos cargados. Borralos primero si querés borrar el gasto."

- [ ] **Step 1: Escribir los tests (fallan)**

En `armar.test.ts` se usan los datos reales: Disney 230576 con pagos 40000 y 36016; Universal 194220 con 26800, 36000 y 36000; RIU 92023 sin pagos y `fecha_limite '2027-09-07'`. Todo en USD, con `yo` como integrante "Martín".
- `totales[0]` tiene `totalCents 516819`, `pagadoCents 174816`, `faltaCents 342003` y `pct 34`.
- Las `compras` van en el orden RIU, Disney y Universal: primero por `fechaLimite` (las que no tienen van al final) y después por `concepto`.
- Los pagos van ordenados por `fecha` ascendente, con `quien: 'Vos'`.
- Con `hoy: '2026-11-13'`, `vencen` queda vacío. Con `'2027-08-10'`, trae el RIU con `plazo: 'Vence en 28 días'`. Una compra completa nunca está en `vencen`.
- Un pago ARS 140000000 con equivalente 100000 a un gasto en USD suma 100000 a lo pagado. Sin equivalente, suma 0 y da `sinEquivalencia: 1`.
- `pagado_por` de otra persona da su nombre, y null da `'Alguien que ya no está en el viaje'`.
- `sinCosto` incluye 2 vuelos y el Airbnb reservados sin gasto. No incluye las opciones ni las incluidas.
- Un gasto en ARS hace que haya 2 `totales`, con USD primero.

En `leer.test.ts`:
- Sin total: `'Poné el total.'`.
- `'450,000'`: el mensaje dudoso.
- `'0'`: `'El total tiene que ser mayor que cero.'`.
- Sin concepto: `'Poné qué es.'`.
- `fecha_limite ''` queda null y `categoria` vacía queda `'otros'`.

Run: `pnpm test`
Expected: FAIL.

- [ ] **Step 2: Implementar `armar.ts` y `leer.ts`**

Run: `pnpm test`
Expected: PASS.

- [ ] **Step 3: Pantalla de Pagos según `docs/design/maquetas/pagos.html`**

- Arriba, una `<TiraVence>` por cada compra que esté en `vencen`. Es un enlace a `#<gastoId>` con "{plazo}" en ámbar y "**{concepto}** · faltan {formatMonto}".
- "Total cargado", con el rótulo de la moneda: un pase por cada `TotalMoneda`, con "Falta pagar {falta} de {total}." y "Ya pagaron {pagado}.", y `<Talon variante="pagado">`. Si `sinCosto` tiene algo, se suma "No incluye las {n} reservas que todavía no tienen costo cargado." (en singular si es una).
- Al costado:
  - `<details>` "Sin costo cargado ({n})", donde cada ítem lleva "Agregá el costo".
  - "Agregá un gasto sin reserva".
- **Compras:**
  - Cada compra es un pase con `id={gastoId}`. El título enlaza a la edición del gasto.
  - Debajo, "{Categoría} · {rangoCorto}" si tiene reserva, y "Vence el {fechaLarga}" o "Sin fecha límite cargada".
  - Si `reserva.estado !== 'reservada'`: "La reserva pasó a {opción|descartada}."
  - Historial de pagos:
    - El monto en negrita, con "{fechaCorta} · {quien}".
    - Si la moneda es otra: "= USD X" o "sin equivalencia: no resta todavía".
    - Si no hay pagos: "Todavía no hay pagos."
  - `<Talon variante="falta">`, y "Pagado de más: {demas}" si corresponde.
- Los estilos van del `<style>` de `pagos.html` a `/* Pagos */`, al final de `app/talon.css`.

- [ ] **Step 4: Formulario de gasto**

Campos: "Qué es", Categoría, Total con su moneda y "Fecha límite de pago (opcional)", con la ayuda "Si se paga unos días antes, poné la fecha que da.". Con `?reserva=` se precargan el concepto, la categoría (`categoria_de`) y la moneda de la reserva o del viaje. Si esa reserva ya tiene gasto, redirige a su edición. La edición suma "Borrá el gasto" con `<Confirmar>`.

- [ ] **Step 5: Escribir `e2e/pagos.spec.ts` (compras)**

El RIU reservado con 920,23 aparece en Pagos con "Falta", "USD 920,23" y "de USD 920,23", y el total en "USD 920,23". Un vuelo reservado sin precio muestra "Sin costo cargado (1)". "Agregá el costo" con un total de "1.200" pasa a Compras, el total suma "USD 2.120,23" y "Sin costo cargado" desaparece.

Run: `pnpm test:e2e e2e/pagos.spec.ts`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add -A && git commit -m "feat: pagos por compra, totales por moneda y gastos"
```

---

### Task 11: Hoja de pago, deshacer y el momento animado

**Files:**
- Create: `lib/pagos/hoja.ts`, `lib/pagos/hoja.test.ts`, `components/HojaPago.tsx`, `components/Aviso.tsx`, `components/Recien.tsx`
- Modify: `components/Talon.tsx`, `app/viajes/[viajeId]/layout.tsx` (envuelve todo en `<RecienProvider>`), `app/viajes/[viajeId]/pagos/page.tsx`, `app/viajes/[viajeId]/pagos/acciones.ts`, `e2e/pagos.spec.ts`

**Interfaces:**
- Consumes: `parseMonto`, `esDudoso`, `formatMonto`, `formatNumero`, `hoyISO`, `Compra` y `<Talon>`.
- Produces:
  - `leerPago(form: FormData, monedaGasto: string): ResultadoFormulario<{ id: string; fecha: string; monto_cents: number; moneda: string; equivalente_cents: number | null; pagado_por: string | null }>`. Claves: `id`, `fecha`, `monto`, `moneda`, `equivalente`, `nose` y `pagado_por`.
  - `cubre(p: { monedaGasto: string; moneda: string; montoCents: number; equivalenteCents: number | null }): number | null`
  - `fraseDespues(compra: { moneda: string; faltaCents: number }, moneda: string, montoCents: number, cubreCents: number | null): string`
  - Actions:
    - `cargarPago(viajeId, gastoId, prev, form): Promise<{ ok: true; pagoId: string; aviso: string } | { ok: false; error: string }>`. Si el insert da `23505`, devuelve `ok`.
    - `editarPago(viajeId, pagoId, prev, form)`.
    - `borrarPago(viajeId, pagoId): Promise<{ ok: true; pago: PagoRow; aviso: string } | { ok: false; error: string }>`.
    - `restaurarPago(viajeId, pago: PagoRow)`: reinserta con el mismo id.
  - `<RecienProvider>` y `useRecien(): { recien: { gastoId: string; moneda: string; pagoId: string } | null; marcar(r): void; limpiar(): void }`
  - `<Aviso texto deshacer?: () => Promise<void> onCerrar />`
  - `<HojaPago compra={Compra} integrantes={{ id: string; nombre: string; soyYo: boolean }[]} pago?: PagoVista abierta onCerrar />`
  - `<Talon>` suma la prop `gastoId?` (o `moneda` en la variante "pagado") para saber si está recién cambiado.

- [ ] **Step 1: Escribir `hoja.test.ts` (falla)**

```ts
const id = crypto.randomUUID()
expect(leerPago(fd({ id, fecha: '2026-11-13', monto: '300', moneda: 'USD', pagado_por: '' }), 'USD'))
  .toEqual({ ok: true, fila: { id, fecha: '2026-11-13', monto_cents: 30000, moneda: 'USD', equivalente_cents: null, pagado_por: null } })
expect(leerPago(fd({ id, fecha: '2026-11-13', monto: '1.400.000', moneda: 'ARS', equivalente: '1.000' }), 'USD').fila.equivalente_cents).toBe(100000)
expect(leerPago(fd({ id, fecha: '2026-11-13', monto: '1.400.000', moneda: 'ARS', nose: 'on' }), 'USD').fila.equivalente_cents).toBeNull()
expect(leerPago(fd({ id, fecha: '2026-11-13', monto: '1.400.000', moneda: 'ARS' }), 'USD').errores.equivalente)
  .toBe('Poné cuánto cubrió en USD, o marcá "Todavía no lo sé".')
expect(leerPago(fd({ id, fecha: '2026-11-13', monto: '' , moneda: 'USD' }), 'USD').errores.monto).toBe('Poné el monto.')
expect(leerPago(fd({ id, fecha: '2026-11-13', monto: '450,000', moneda: 'USD' }), 'USD').errores.monto)
  .toBe('¿Quisiste decir 450.000? Acá la coma separa los centavos.')
expect(leerPago(fd({ id, fecha: '', monto: '1', moneda: 'USD' }), 'USD').errores.fecha).toBe('Poné la fecha del pago.')
expect(leerPago(fd({ id: 'x', fecha: '2026-11-13', monto: '1', moneda: 'USD' }), 'USD').ok).toBe(false)
const disney = { moneda: 'USD', faltaCents: 154560 }
expect(fraseDespues(disney, 'USD', 30000, 30000)).toBe('Cargás USD 300,00. Después de este pago faltan USD 1.245,60.')
expect(fraseDespues(disney, 'USD', 154560, 154560)).toBe('Cargás USD 1.545,60. Con este pago, la compra queda paga.')
expect(fraseDespues(disney, 'USD', 200000, 200000)).toBe('Cargás USD 2.000,00. Ojo: es USD 454,40 más de lo que falta.')
expect(fraseDespues(disney, 'ARS', 140000000, null)).toBe('Cargás ARS 1.400.000,00. Queda sin restar de lo que falta hasta que sepas cuánto cubrió.')
expect(cubre({ monedaGasto: 'USD', moneda: 'USD', montoCents: 30000, equivalenteCents: null })).toBe(30000)
expect(cubre({ monedaGasto: 'USD', moneda: 'ARS', montoCents: 1, equivalenteCents: null })).toBeNull()
```

Run `pnpm test` (FAIL), implementá `hoja.ts` (los textos salen de `revisar()` en `docs/design/maquetas/talon.js`) y volvé a correrlo (PASS).

- [ ] **Step 2: Hoja, aviso y la marca de recién cambiado**

- **`<HojaPago>`:**
  - Sigue la sección "Hoja (`dialog`)" de `DESIGN.md` y porta `abrir`, `revisar` y `guardar` de `talon.js`.
  - Es un `<dialog>` que se abre con `showModal()`. Arriba dice "Falta {X} de {Y}".
  - El input oculto `id` lleva un `crypto.randomUUID()`, generado cada vez que se abre la hoja.
  - Fecha (por defecto, `hoyISO()`), y Monto con su moneda (por defecto, la del gasto).
  - "Todo lo que falta: {X}" es una píldora punteada.
  - El bloque de equivalencia solo aparece si la moneda es distinta, con "Todavía no lo sé".
  - "Quién pagó" va en chips: primero "Vos", que viene elegido, y después los nombres.
  - La línea en vivo usa `aria-live="polite"` con `fraseDespues`. El monto se reescribe al salir del campo.
  - Los errores van en una caja de tinta con `role="alert"`.
  - Botones "Cancelar" y "Cargá el pago". Este último se deshabilita mientras `pending`.
  - En modo edición, el título es "Editá el pago" y los botones son "Guardá los cambios" y "Borrá el pago".
  - Al cerrarse, devuelve el foco a quien la abrió.
- **`<Aviso>`:** porta `avisar()` de `talon.js` (líneas 106–123), con `role="status"`. Se va a los 9s y no se va mientras el puntero o el foco estén encima. Cuando salen, se va a los 4s.
- **Después de `cargarPago` con `ok`:** `marcar({ gastoId, moneda, pagoId })`, `router.refresh()` y aviso "Pago cargado en {concepto}: {monto}." con Deshacer. Deshacer hace `limpiar()`, `borrarPago` y `router.refresh()`, sin animar, y devuelve el foco al botón que abrió la hoja.
- **Después de borrar un pago:** aviso "Pago borrado de {concepto}: {monto}." con Deshacer, que llama a `restaurarPago`.
- **`<Talon>`:** guarda los valores anteriores en un `ref`. Si `recien` coincide y cambiaron, porta `contar()` (700ms, expo-out) y `perforar()` (de a un agujero cada 90ms) de `talon.js`, líneas 41–63. Con `prefers-reduced-motion`, los valores cambian de golpe.
- **La marca:** el pase de la compra y el del total de esa moneda llevan `.fresh`. El pago nuevo lleva `.nuevo` con `<span className="vh">Nuevo:</span>` y `scrollIntoView({ block: 'nearest' })`.
- **En la página de Pagos:**
  - Cada compra lleva "Cargá un pago".
  - Cada pago del historial es un `button.pay` que abre la hoja en modo edición.

- [ ] **Step 3: Agregar a `e2e/pagos.spec.ts`**

- En el RIU, "Cargá un pago" con "300" muestra "Cargás USD 300,00. Después de este pago faltan USD 620,23.". "Cargá el pago" deja el talón en "USD 620,23" y el aviso muestra "Pago cargado en Hotel RIU: USD 300,00.". "Deshacer" vuelve el talón a "USD 920,23".
- Con `dblclick` sobre "Cargá el pago", al recargar hay un solo pago (Review Focus 2).
- Un pago en ARS 1.400.000 con "Todavía no lo sé" aparece en el historial con "sin equivalencia" y el talón no cambia.
- Editar un pago a 400 se refleja en el talón.
- Borrar un pago y después "Deshacer" lo restaura.

Run: `pnpm test:e2e && pnpm test && supabase test db && pnpm typecheck`
Expected: todo PASS.

- [ ] **Step 4: Commit**

```bash
git add -A && git commit -m "feat: hoja de pago con deshacer y el talón que se perfora"
```

---

### Task 12: Despliegue y carga del viaje real

Esta task publica cosas y crea cuentas. **Cada paso marcado con (usuario) se confirma con el usuario antes de hacerlo.**

**Files:**
- Create: `supabase/migrations/<ts>_ping.sql`, `app/api/ping/route.ts`, `vercel.json`

**Interfaces:**
- Produces:
  - `public.ping() returns integer`: `language sql`, `stable`, `set search_path = ''` y `select 1`, con `grant execute … to anon`.
  - `GET /api/ping`: si el header `Authorization` no es `Bearer ${CRON_SECRET}`, devuelve 401. Si lo es, llama a `rpc('ping')` y devuelve `{ ok: true }`.
  - `vercel.json`: `{ "regions": ["gru1"], "crons": [{ "path": "/api/ping", "schedule": "0 12 */3 * *" }] }`.

- [ ] **Step 1: Ping con test**

Escribí la migración y la ruta. Para probarla localmente, `curl -i localhost:3000/api/ping` da 401 y `curl -i -H "Authorization: Bearer $CRON_SECRET" localhost:3000/api/ping` da 200 con `{"ok":true}`. Después, commit.

- [ ] **Step 2 (usuario): Proyecto de Supabase**

Se crea en la región São Paulo y se conecta con `supabase link`. Las migraciones se suben con `supabase db push --remote`. En Auth:
- Site URL y Redirect URLs: `https://<dominio>/**` y `http://localhost:3000/**`.
- Proveedor Google: el usuario crea el cliente OAuth en Google Cloud, con la redirect `https://<ref>.supabase.co/auth/v1/callback`.
- SMTP propio: el SMTP de Supabase no le manda mails a quien no está en el equipo del proyecto, y en los proyectos gratis nuevos no deja editar las plantillas. Le proponemos Gmail con contraseña de aplicación o Resend con dominio, y el usuario elige.
- Plantillas de link mágico y de confirmación, pegadas de `supabase/plantillas/link-magico.html`.

- [ ] **Step 3 (usuario): Vercel**

El repo tiene que estar en GitHub, o se despliega con la CLI `vercel`; el usuario elige. Se cargan las variables `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` y `CRON_SECRET`, y se hace el deploy.

- [ ] **Step 4: Prueba en producción**

Los dos entran (uno con Google y el otro con link mágico desde el celular), crean Orlando + Miami, se invitan y cargan Disney, Universal y el RIU con los 5 pagos del Excel (Disney: 400 y 360,16; Universal: 268, 360 y 360). Pagos tiene que mostrar "Falta pagar USD 3.420,03 de USD 5.168,19" y el talón del total en "Pagado 34%".

- [ ] **Step 5: Commit final y cierre**

```bash
git add -A && git commit -m "chore: ping programado y despliegue en Vercel"
```

---

## Auto-chequeo (hecho al escribir el plan)

- **Cobertura del spec, §5.1–5.3:**
  - Login con Google y link mágico: Task 3.
  - Mis viajes con estados, cuenta regresiva y portada: Tasks 4 y 9.
  - Crear y editar viaje sin la pregunta "¿organizado?": Task 4.
  - Roles y permisos: Tasks 2 y 5.
  - Link de invitación regenerable: Tasks 2 y 5.
  - Tipos de reserva y campos de §6.2: Task 7.
  - Paquete con incluidas cargadas en el mismo formulario, que siguen su estado: Tasks 6 y 7.
  - Estados, grupos y comparación: Tasks 6 y 8.
  - Adjuntos: Task 9.
  - Un gasto por compra, gastos sin reserva y fecha límite: Tasks 6 y 10.
  - Pago con equivalencia y quién pagó: Tasks 6 y 11.
  - Pendiente y pagado de más: Tasks 1 y 10.
  - Totales por moneda: Tasks 1 y 10.
  - Reserva que deja de estar reservada o se borra, con aviso: Tasks 6 y 8.
  - Ping contra la pausa: Task 12.
  - §5.4–5.7 quedan para los planes siguientes, como se dijo arriba.
- **Lo que dejé afuera y por qué:**
  - El selector de compra dentro de la hoja: solo hace falta cuando se abre desde el Resumen, así que va con el Plan 2.
  - Deshacer una edición de pago: el spec no lo pide.
  - Seed de datos de desarrollo: los e2e crean sus propios datos.
  - ESLint: `tsc` y los tests alcanzan por ahora.
- **Tipos:** `ResultadoFormulario`, `Saldo`, `TotalMoneda`, `Compra`, `PagoVista`, `pagadoDe` y `FilaReserva` se definen una vez y se usan con el mismo nombre en las tasks siguientes.
