# Borrar la cuenta y salir de un viaje: plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** que cualquiera pueda borrar su cuenta o salirse de un viaje sin que el grupo pierda el viaje, el organizador ni lo que se pagó.

**Architecture:**
- Quien se va no se borra del viaje. Su fila de `integrantes` queda marcada con `se_fue_en`, y `pagos` y `gastos_viaje` siguen apuntando a ella.
- Una función de la base, `privado.irse`, es la única regla de "ya no está". La usan tres RPC: sacar a alguien, salir del viaje y borrar la cuenta. Borrar la cuenta pasa todo en una transacción y termina con `delete from auth.users`.
- El servidor borra antes, con la API de Storage, los viajes donde la persona está sola.
- Las pantallas muestran solo a los activos, y a quien se fue como "Sofi (ya no está)" donde figura que pagó.

**Tech Stack:** Next.js 16.4.6, React 19, @supabase/ssr 0.12.7 + supabase-js 2.119.0, Supabase CLI, pgTAP, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-11-19-borrar-cuenta-design.md` (commit `4a1de2a`).

## Global Constraints

- **Next.js 16** (AGENTS.md): antes de escribir acciones o páginas, leer `node_modules/next/dist/docs/01-app/01-getting-started/07-mutating-data.md` y `node_modules/next/dist/docs/01-app/02-guides/forms.md`.
- **Base local con datos reales:**
  - Nunca `supabase db reset`.
  - Las migraciones se aplican con `supabase migration up`. Los archivos se crean a mano, con timestamp posterior a `20261119160000`.
  - `supabase test db` corre solo en local, nunca contra la nube.
- **Tipos:** después de cada migración, correr `pnpm tipos`, que regenera `lib/supabase/tipos.ts`.
- **Funciones nuevas en la base:**
  - Las `security definer` van en `privado`, con `set search_path = ''`, y cada una lleva `revoke execute … from public`.
  - Cada una tiene un wrapper invoker en `public`, con `revoke execute … from public, anon` y `grant … to authenticated`, como `regenerar_link`.
  - Los `create function` nuevos no heredan el `revoke` de la migración de viajes.
- **Errores de la base:** `raise exception '<código>'` da P0001. La única excepción es `solo_organizador`, que va con `errcode = '42501'`, como hoy.
- **Datos de prueba:** los nombres son Caro, Dani, Chiara y similares, y los viajes son los del Excel (Orlando + Miami, Salta, Bariloche). Nada de códigos de reserva ni de nombres reales.
- **Textos:**
  - Wording honesto: ningún texto dice que se avisa a alguien ni que la cuenta se puede recuperar.
  - Voseo rioplatense. Los botones dicen "Borrar mi cuenta" y "Salí del viaje", como en el spec.
- **Sin señal:** lo que borra o saca a alguien va con `solo-red`.
- **e2e:**
  - Levantar `pnpm dev -H 127.0.0.1 -p 3000` en segundo plano, correr `pnpm test:e2e --workers=1` y al terminar matar solo ese PID. El proceso ajeno en 0.0.0.0:3000 no se toca.
  - Antes de una corrida completa, reiniciar Supabase con `supabase stop` (sin `--no-backup`) y `supabase start`, porque hay un tope de 100 mails por hora.
- **Git:**
  - Se trabaja en la rama `borrar-cuenta`.
  - Merge y push a `main` solo con todo en verde y el OK del dueño, porque cada push a main publica.
  - No commitear `skills-lock.json`, `.claude/skills/security-audit/` ni `grep.exe.stackdump`.

## Decisiones que se apartan del diseño

Las tomé al leer el código, y el dueño las puede cambiar:

- **Validación de quién pagó.**
  - La regla "un activo, o la misma persona que ya figuraba" se aplica donde hoy ya hay validación: `quienValido` en `app/viajes/[viajeId]/pagos/acciones.ts`.
  - Al reservar con "ya pagó X" (`reservar`) sigue como hoy: la hoja ofrece solo activos y la FK exige que sea del viaje.
- **Deshacer.** `restaurarPago` y `restaurarGastoViaje` aceptan a cualquiera del viaje, también a quien ya no está, porque vuelven a poner la misma fila que se acaba de borrar.
- **Gastos en el teléfono.** Los gastos del día suben desde la cola directo a la base, sin pasar por el servidor. Si quien pagó se fue mientras esperaban, igual suben con su nombre. Es mejor eso que perder el gasto.
- **Equipaje al volver.** Quien vuelve recibe las cuatro secciones por un trigger nuevo, `equipaje_al_volver`, que corre en el `update` que lo reactiva y reusa `privado.equipaje_de_entrada()`.
- **Cerrar la sesión.** Después de borrar la cuenta se usa `signOut({ scope: 'local' })`. La base ya borró las sesiones de esa cuenta, y un cierre global le pediría a Auth una cuenta que ya no existe.
- **Otros teléfonos.** En otros teléfonos la sesión sigue hasta que vence el token (como mucho una hora), y mientras tanto no se ve ningún viaje. Va a `docs/pendientes.md`, junto con la cuenta borrada desde el panel.
- **Salí del viaje.**
  - La acción devuelve `null` en vez de hacer `redirect`, y la navegación la hace el cliente, porque antes tiene que borrar la copia guardada.
  - Se borra la copia entera con `borrarGuardado()`: guarda un solo viaje a la vez y se vuelve a armar al abrir la app.
- **Orden de los candidatos.** Al elegir quién sigue organizando, los candidatos aparecen por nombre.

## Review Focus

1. **Pantalla vieja.**
   - Caso: A abre "Borrar tu cuenta" y, mientras la mira, B se va del único viaje que compartían. A queda solo en ese viaje.
   - Qué tiene que pasar: `borrar_mi_cuenta` da `solo_en_viaje` y no borra nada. A ve "Algo cambió en tus viajes. Volvé a abrir esta pantalla."
   - Tests: pgTAP en Task 1 y el mensaje en Task 3.
2. **Alguien que ya se había ido de un viaje y después borra la cuenta.**
   - Qué tiene que pasar: esa fila vieja no traba el borrado y queda con `usuario_id` en null.
   - Test: pgTAP en Task 1.
3. **Un sucesor inválido en el mapa** (de otro viaje, o alguien que ya se fue).
   - Qué tiene que pasar: da error y no cambia nada. La cuenta sigue y los otros viajes siguen iguales.
   - Test: pgTAP en Task 1.
4. **Editar un pago o un gasto del día de alguien que ya no está.**
   - Sin tocar quién pagó: guarda, y sigue diciendo "(ya no está)".
   - Si se lo pasa a otra persona que ya no está (con un pedido armado a mano): da "Elegí quién pagó de la lista."
   - Test: e2e en Task 6.
5. **Un viaje con alguien que ya se fue.**
   - Qué tiene que pasar: "Viajan" no lo muestra y el Resumen no lo cuenta. Si todos los demás se fueron, "Salí del viaje" no aparece.
   - Test: e2e en Task 5.

---

### Task 1: la regla de "ya no está" en la base

**Files:**
- Create: `supabase/migrations/20261119170000_irse.sql`
- Create: `supabase/tests/database/150-irse.sql`
- Modify:
  - `supabase/tests/database/010-viajes.sql` (líneas 70-80)
  - `supabase/tests/database/110-valija.sql:48`
  - `supabase/tests/database/120-equipaje.sql:54`
- Modify, generados o señalados por el compilador:
  - `lib/supabase/tipos.ts`
  - Los fixtures de `lib/resumen.test.ts`, `lib/pagos/armar.test.ts` y `lib/gastosViaje.test.ts`.

**Interfaces:**
- Produces:
  - `integrantes.se_fue_en timestamptz` (null mientras sigue en el viaje).
  - `integrantes.usuario_id uuid` nullable, FK `integrantes_usuario_id_fkey … on delete set null`.
  - `viajes.creado_por uuid` nullable, FK `viajes_creado_por_fkey … on delete set null`.
  - `privado.irse(p_integrante uuid, p_sucesor uuid) returns void`. Errores: `ya_se_fue`, `solo_en_viaje`, `sucesor_invalido`.
  - `public.sacar_integrante(p_viaje uuid, p_integrante uuid) returns void`. Errores: `solo_organizador` (42501), `no_a_vos_mismo`, y los de `irse`.
  - `public.salir_del_viaje(p_viaje uuid, p_sucesor uuid default null) returns void`. Errores: `no_es_integrante`, y los de `irse`.
  - `public.borrar_mi_cuenta(p_sucesores jsonb default '{}') returns void`. Toma un mapa `{ "<viaje_id>": "<integrante_id>" }`. Errores: los de `irse`.
  - `IntegranteRow` (`lib/supabase/filas.ts`) gana `se_fue_en: string | null` y queda con `usuario_id: string | null`.

- [ ] **Step 1: escribir `150-irse.sql`.** Usar `tests.crear_usuario`, `tests.como` y `reset role`, como en `010-viajes.sql`.

  **Armado:**
  - A crea el viaje V (`2027-09-04`→`2027-09-18`). B y C se suman con el token.
  - B tiene un pago en V: un gasto con un pago `pagado_por = ib`, insertado como superusuario.

  **`irse`**, llamado como superusuario:
  - `irse(ia, ic)` pasa el rol a C, y A queda `integrante` con `se_fue_en` puesto y su `usuario_id` igual.
  - `irse(ia, null)` sobre otro viaje pasa el rol al activo con el `creado_en` más viejo. Para el desempate, crear dos con el mismo `creado_en` y comprobar que gana el `id` menor.
  - Un sucesor de otro viaje, uno que ya se fue, o la misma fila dan `throws_ok(…, 'P0001', 'sucesor_invalido')`.
  - Sobre la última fila activa da `solo_en_viaje`.
  - Sobre una fila que ya se fue da `ya_se_fue`.
  - Después de `irse(ib, null)`:
    - `count(*)` de `equipaje` y `valija` con `integrante_id = ib` es 0.
    - El pago de B sigue con `pagado_por = ib`.
    - El token de `invitaciones` cambió (`isnt`).

  **Acceso de quien se fue:**
  - Como B, ya ido: 0 filas en `viajes`, `integrantes` y `equipaje` de V.
  - `update integrantes set nombre = 'Hack' where id = ib` no cambia nada.
  - `ver_invitacion(tok)` da `ya_integrante = false`.

  **Volver:**
  - Como B, `unirse_a_viaje(tok_nuevo)` devuelve V.
  - La fila `ib` es la misma: `count(*)` de `integrantes` con `usuario_id = b` en V es 1, `se_fue_en` es null y `rol` es `integrante`.
  - B tiene 4 filas de `equipaje`.
  - El pago sigue en `ib`.

  **`sacar_integrante`:**
  - Como B, que no organiza: `throws_ok(…, '42501')`.
  - Como el organizador sobre sí mismo: `no_a_vos_mismo`.
  - Como el organizador sobre C: deja `se_fue_en` en C.

  **`salir_del_viaje`:**
  - Como el único activo: `solo_en_viaje`.
  - Como alguien que no está en el viaje: `no_es_integrante`.
  - Como organizador, con `p_sucesor`: el rol pasa a ese sucesor.

  **`borrar_mi_cuenta`:**
  - Si quien llama está solo en un viaje W: `solo_en_viaje`, y `auth.users` sigue teniendo su fila. Esto cubre el foco 1 de Review Focus.
  - Si el mapa trae un sucesor que ya se fue: `sucesor_invalido`, y no cambia nada (la cuenta sigue y el rol de V sigue igual). Esto cubre el foco 3.
  - Si no:
    - Su fila en `auth.users` desaparece.
    - Todas sus filas quedan con `se_fue_en` puesto y `usuario_id` en null, también la de un viaje del que ya se había ido antes. Esto cubre el foco 2.
    - Cada viaje compartido tiene exactamente un `organizador` activo.

  **Permisos:** `has_function_privilege('anon', …, 'execute')` es false para las tres RPC de `public`.

- [ ] **Step 2: ajustar los tests que hoy borran integrantes a mano.**
  - `010-viajes.sql`:
    - "A saca a B" pasa a `select public.sacar_integrante(:'v', <ib>)`, y se comprueba `se_fue_en is not null` en vez de `count = 0`.
    - "A no se saca a sí mismo" pasa a `throws_ok(…, 'P0001', 'no_a_vos_mismo')`.
    - Las comprobaciones del link no cambian.
  - `110-valija.sql:48` y `120-equipaje.sql:54`: `select privado.irse(:'ib', null)` en vez del `delete`. Las comprobaciones siguen iguales.
  - Actualizar cada `plan(N)`.

- [ ] **Step 3: verificar que fallan.** Correr `supabase test db`. Tienen que fallar `150-irse.sql` (no existe `privado.irse`) y los tres archivos modificados.

- [ ] **Step 4: escribir la migración `20261119170000_irse.sql`.**
  - **Columnas y FK:** `add column se_fue_en timestamptz`. Para `integrantes.usuario_id` y `viajes.creado_por`: `drop not null`, `drop constraint <nombre>_fkey`, y `add constraint <nombre>_fkey foreign key (…) references auth.users on delete set null`.
  - **Funciones de acceso:** `create or replace` de `privado.es_integrante`, `privado.es_organizador` y `privado.es_mio`, agregando `and se_fue_en is null`. `es_mio` cubre las políticas de valija y equipaje.
  - **Política de update:** `drop` y `create` de `integrantes_update`, con `using (usuario_id = (select auth.uid()) and se_fue_en is null)`, y el mismo `with check`.
  - **`privado.unirse_a_viaje`:**
    - Copiar la versión de `20261119150000_topes.sql`, que recorta a 60.
    - El `on conflict (viaje_id, usuario_id)` pasa a `do update set se_fue_en = null, rol = 'integrante' where public.integrantes.se_fue_en is not null`.
  - **Trigger `equipaje_al_volver`:** `after update of se_fue_en on public.integrantes for each row when (old.se_fue_en is not null and new.se_fue_en is null) execute function privado.equipaje_de_entrada()`.
  - **`privado.irse`:** los pasos 0 a 4 del spec.
    - Usa `v` = el `viaje_id` de la fila.
    - Paso 0: `perform 1 from public.viajes where id = v for update`.
    - El sucesor por defecto sale de `where viaje_id = v and se_fue_en is null and usuario_id is not null and id <> p_integrante order by creado_en, id limit 1`.
    - El paso 2 borra `valija` y después `equipaje`.
    - `solo_en_viaje` se aplica a cualquier fila, organice o no.
  - **`privado.sacar_integrante`:** primero `es_organizador(p_viaje)`. Después comprueba que la fila es de `p_viaje` (si no, `no_es_integrante`) y que no es la propia (`no_a_vos_mismo`). Por último, `irse(p_integrante, null)`.
  - **`privado.salir_del_viaje`:** busca la fila activa de `auth.uid()` en `p_viaje` (si no está, `no_es_integrante`) y llama a `irse(fila, p_sucesor)`.
  - **`privado.borrar_mi_cuenta`:**
    - `for f in select id, viaje_id from public.integrantes where usuario_id = auth.uid() and se_fue_en is null order by viaje_id loop`. El orden fijo evita bloqueos cruzados.
    - Para cada fila: `perform privado.irse(f.id, (p_sucesores ->> f.viaje_id::text)::uuid)`.
    - Al final, `delete from auth.users where id = (select auth.uid())`.
  - **Wrappers y grants:** wrappers invoker en `public` para las tres RPC. `revoke`/`grant` según Global Constraints. `privado.irse` no lleva `grant` a nadie.
  - **Lo que queda igual:** `integrantes_delete`, el `grant delete` y `rotar_link`. Se sacan en la Task 8.

- [ ] **Step 5: aplicar y verificar.** Correr `supabase migration up` y después `supabase test db`. Tiene que dar PASS en todos los archivos.

- [ ] **Step 6: tipos.** Correr `pnpm tipos` y después `pnpm typecheck`.
  - Los errores que marque se arreglan sin cambiar el comportamiento. A los fixtures de tests les falta `se_fue_en: null`. Una comparación `usuario_id === user?.id` sigue andando con null.
  - Correr `pnpm test`. Tiene que dar PASS.

- [ ] **Step 7: commit.**
  ```bash
  git add supabase/ lib/
  git commit -m "feat(db): quien se va queda como \"ya no está\" y borrar la cuenta pasa el viaje a otro"
  ```

### Task 2: las reglas de la pantalla, sin base

**Files:**
- Create: `lib/integrantes.ts`
- Test: `lib/integrantes.test.ts`

**Interfaces:**
- Consumes: `IntegranteRow` (Task 1).
- Produces (`lib/integrantes.ts`):
  ```ts
  type Estado = { usuario_id: string | null; se_fue_en: string | null }
  export const activo: (i: Estado) => boolean
  export const nombreVisible: (i: Estado & { nombre: string }) => string // "Sofi (ya no está)"
  export type Quien = { id: string; nombre: string; soyYo: boolean; activo: boolean } // nombre ya es el visible
  export function quienesDe(integrantes: IntegranteRow[], usuarioId: string | undefined): Quien[] // soyYo primero
  export type AlIrme =
    | { tipo: 'se-borra' }
    | { tipo: 'elegir'; candidatos: { id: string; nombre: string }[] } // activos menos yo, por nombre
    | { tipo: 'pasa'; a: string }                                       // nombre del activo más antiguo
    | { tipo: 'te-vas'; organiza: string | null }
  export type FilaIntegrante = Pick<IntegranteRow, 'id' | 'nombre' | 'rol' | 'creado_en' | 'usuario_id' | 'se_fue_en'>
  export function alIrme(viaje: { inicio: string; fin: string }, integrantes: FilaIntegrante[], yo: string, hoy: string): AlIrme // yo = id de integrante
  export function armarSucesores(viajes: { id: string; nombre: string; al: AlIrme }[], elegidos: Record<string, string>):
    { ok: true; sucesores: Record<string, string> } | { ok: false; falta: string } // falta = nombre del viaje
  ```

- [ ] **Step 1: tests en `lib/integrantes.test.ts`.**

  **`activo`:**
  - `{ usuario_id: 'u', se_fue_en: null }` es `true`.
  - Con `se_fue_en: '2026-11-19T00:00:00Z'` es `false`.
  - Con `usuario_id: null` es `false`.

  **`nombreVisible`:** de `{ nombre: 'Sofi', usuario_id: 'u', se_fue_en: '…' }` sale `'Sofi (ya no está)'`.

  **`quienesDe`:** con [Dani, yo=Caro, Sofi que se fue] y el uid de Caro, el primero es `{ nombre: 'Caro', soyYo: true, activo: true }` y Sofi viene como `{ nombre: 'Sofi (ya no está)', activo: false }`.

  **`alIrme`**, con hoy = `'2026-11-19'`:
  - Si todos los demás se fueron, da `{ tipo: 'se-borra' }`.
  - Si yo no organizo, da `{ tipo: 'te-vas', organiza: 'Chiara' }`.
  - Si organizo y el viaje es pasado (`fin < hoy`), da `{ tipo: 'pasa', a: <el activo de creado_en más viejo> }`.
    - Si el más viejo se fue, se saltea.
    - Si hay empate de `creado_en`, gana el `id` menor.
  - Si organizo un viaje en curso (`inicio <= hoy <= fin`) o próximo, da `elegir`.
    - Los candidatos van ordenados por nombre, sin mí y sin los que se fueron.

  **`armarSucesores`:**
  - Un `elegir` con un solo candidato entra solo en `sucesores`.
  - Uno con dos candidatos y sin elegido da `{ ok: false, falta: 'Bariloche' }`.
  - Con el elegido, entra.
  - `pasa`, `te-vas` y `se-borra` no van en el mapa.

- [ ] **Step 2: correrlos.** `pnpm test lib/integrantes.test.ts` tiene que dar FAIL, porque el módulo no existe.

- [ ] **Step 3: implementar `lib/integrantes.ts`.** "Pasado", "en curso" y "próximo" se calculan con la misma comparación que `clasificarViajes` (`lib/viajes.ts`).

- [ ] **Step 4: verificar.** `pnpm test lib/integrantes.test.ts` tiene que dar PASS.

- [ ] **Step 5: commit.** `git commit -m "feat: reglas de quién sigue organizando y de quién ya no está"`

### Task 3: las acciones del servidor

**Files:**
- Create:
  - `lib/borrarViaje.ts`
  - `app/nombre/borrar/acciones.ts`
- Modify:
  - `app/viajes/acciones.ts` (`borrarViaje`)
  - `lib/supabase/server.ts`
  - `app/viajes/[viajeId]/integrantes/acciones.ts`

**Interfaces:**
- Consumes:
  - Las RPC de la Task 1.
  - `alIrme` y `armarSucesores` de la Task 2.
- Produces:
  - `borrarViajeConArchivos(supabase: SupabaseClient<Database>, viajeId: string): Promise<'ok' | 'solo_organizador' | 'archivos'>`. Va en `lib/borrarViaje.ts`, que no es un archivo `'use server'`, para que no quede expuesta como acción.
  - `misViajesConIntegrantes = cache(async (): Promise<{ yo: string; viaje: { id: string; nombre: string; inicio: string; fin: string }; integrantes: FilaIntegrante[] }[]>)`.
    - Va en `lib/supabase/server.ts`.
    - `yo` es el id de la fila de quien llama.
    - Una sola consulta: `from('integrantes').select('id, viajes(id, nombre, inicio, fin, integrantes(id, nombre, rol, creado_en, usuario_id, se_fue_en))').eq('usuario_id', uid)`. RLS ya deja afuera los viajes de los que se fue.
  - `borrarMiCuenta(elegidos: Record<string, string>): Promise<{ error: string } | null>`, en `app/nombre/borrar/acciones.ts`.
  - `salirDelViaje(viajeId: string, sucesor: string | null): Promise<Estado>` y `sacarIntegrante(viajeId, integranteId)`, que llama a la RPC. Las dos en `integrantes/acciones.ts`.

- [ ] **Step 1: extraer `borrarViajeConArchivos`.**
  - Tiene el cuerpo actual de `borrarViaje` sin el `redirect`.
  - `borrarViaje` la llama y conserva sus dos mensajes y el `redirect('/')`.
  - Verificar con `pnpm test:e2e --workers=1 e2e/viajes.spec.ts e2e/adjuntos.spec.ts`. Tiene que dar PASS sin cambios.

- [ ] **Step 2: `sacarIntegrante` y `salirDelViaje`.**
  - `sacarIntegrante` pasa a `supabase.rpc('sacar_integrante', { p_viaje, p_integrante })`, con el mismo mensaje de error.
  - `salirDelViaje` llama a `salir_del_viaje` y hace `revalidatePath('/', 'layout')`. Si sale bien devuelve `null`.
  - Si la base da `solo_en_viaje`, devuelve `general: 'Ya no queda nadie más en el viaje. Si querés, eliminalo desde Ajustes.'`.
  - Si da otro error: `'No pudimos sacarte del viaje. Probá de nuevo.'`.
  - Verificar con `pnpm test:e2e --workers=1 e2e/invitacion.spec.ts`. Tiene que dar PASS: "Eliminá del viaje" sigue igual por fuera.

- [ ] **Step 3: `borrarMiCuenta`.**
  1. Sin usuario, devuelve error.
  2. `misViajesConIntegrantes()` y `alIrme(…, hoyISO())` para cada viaje.
  3. A cada viaje `se-borra` le corre `borrarViajeConArchivos`. Si uno no da `'ok'`, devuelve `` `No pudimos borrar "${nombre}". Probá de nuevo.` `` sin seguir.
  4. Arma `armarSucesores(…, elegidos)`.
     - Si falta un sucesor, devuelve `` `Elegí quién sigue organizando ${falta}.` ``.
     - Al RPC solo van los sucesores de viajes `elegir`. Los `pasa` van sin sucesor, así la base usa al más antiguo.
  5. Llama al RPC `borrar_mi_cuenta`.
     - Si da `solo_en_viaje` o `sucesor_invalido`, devuelve `'Algo cambió en tus viajes. Volvé a abrir esta pantalla.'`.
     - Si da otro error: `'No pudimos borrar tu cuenta. Probá de nuevo.'`.
  6. `supabase.auth.signOut({ scope: 'local' })` y devuelve `null`.
  - Esta acción se prueba con el e2e de la Task 4.

- [ ] **Step 4: verificar.** `pnpm typecheck` y `pnpm test` tienen que dar PASS.

- [ ] **Step 5: commit.** `git commit -m "feat: acciones para borrar la cuenta y salir del viaje"`

### Task 4: la pantalla "Borrar tu cuenta"

**Files:**
- Modify:
  - `lib/colaGastos.ts`
  - `components/Salir.tsx`
  - `app/nombre/page.tsx`
  - `e2e/ayudantes.ts`
- Create:
  - `components/ElegirSucesor.tsx`
  - `app/nombre/borrar/page.tsx`
  - `app/nombre/borrar/BorrarCuenta.tsx`
- Test: `e2e/borrar-cuenta.spec.ts`

**Interfaces:**
- Consumes: `misViajesConIntegrantes`, `borrarMiCuenta` (Task 3), `alIrme`, `armarSucesores` (Task 2).
- Produces:
  - `subirAntesDeSalir(usuarioId: string): Promise<Pendiente[]>`, en `lib/colaGastos.ts`.
    - Hace lo que hoy hace `Salir.tsx`: espera la vuelta en marcha y corre `subirPendientes` con un tope de 5 s.
    - Devuelve los pendientes de esa cuenta con `subidoEn === null`.
    - Quien llama filtra el resultado. Salir cuenta todos. Borrar y salir del viaje cuentan solo los que tienen `error === null`; salir del viaje, además, solo los de ese viaje (`viajeId`).
  - `ElegirSucesor({ nombre, candidatos, valor, onCambio }: { nombre: string; candidatos: { id: string; nombre: string }[]; valor: string | undefined; onCambio: (id: string) => void })`, un grupo de radios con el nombre del viaje como leyenda. La usa también la Task 5.
  - `cuentaExiste(email: string): boolean`, en `e2e/ayudantes.ts`.
    - Valida el mail contra el formato de `mailNuevo()` antes de armar el SQL, como `objetosEnStorage`.
    - Con `psql`: `select count(*) from auth.users where email = '…'`.

- [ ] **Step 1: e2e en `e2e/borrar-cuenta.spec.ts`.**

  **Test `borrar la cuenta pasa el viaje compartido y borra el viaje solo`:**
  - A (Caro) crea "Orlando + Miami" (2027-09-04→18) y "Salta" (2027-02-01→05).
  - B (Dani) se suma a Orlando con el link.
  - A va a `/nombre`, toca el link "Borrar mi cuenta" y llega a `/nombre/borrar`. Ahí ve:
    - "Se borran, porque estás solo", con Salta.
    - "Elegí quién sigue organizando", con Orlando + Miami y el radio "Dani" ya marcado.
    - "Lo que pagaste queda en cada viaje, con tu nombre."
  - A toca "Borrar mi cuenta". La URL pasa a `/login` y `cuentaExiste(a)` da `false`.
  - B, en `/viajes/<orlando>/integrantes`: `fila(b, 'Dani')` contiene "vos · organiza", y "Caro" no aparece.
  - `/viajes/<salta>` ya no existe. Por SQL: `select count(*) from viajes where id = '<salta>'` da 0.

  **Test `con un gasto sin subir no deja borrar`:**
  - Usa el `context.route` de `pagos.spec.ts:509` que corta el POST a `gastos_viaje`.
  - A anota "Top Golf" y va a `/nombre/borrar`.
  - Al tocar "Borrar mi cuenta" aparece "Tenés 1 gasto que todavía no se subió. Esperá a tener buena señal y probá de nuevo.".
  - La URL sigue igual y `cuentaExiste(a)` da `true`.

- [ ] **Step 2: correrlo.** `pnpm test:e2e --workers=1 e2e/borrar-cuenta.spec.ts` tiene que dar FAIL, porque no hay link ni página.

- [ ] **Step 3: extraer `subirAntesDeSalir`.** `Salir.tsx` pasa a usarla, sin cambiar lo que muestra. Verificar con `pnpm test:e2e --workers=1 e2e/pagos.spec.ts -g "Salí de tu cuenta"`. Tiene que dar PASS.

- [ ] **Step 4: la página y el link.**
  - **`app/nombre/page.tsx`:**
    - Si `usuario?.nombre`, suma al pie un `<Link className="linkbtn solo-red" href="/nombre/borrar">Borrar mi cuenta</Link>`.
    - Va junto a "Dejalo como está", dentro de `.pie-pase`.
  - **`page.tsx` (Server Component):**
    - Arma la lista con `misViajesConIntegrantes()` y `alIrme(…, hoyISO())`.
    - Le pasa a `BorrarCuenta` la lista y `usuarioId`.
    - Usa el maquetado `entrada`/`pase-entrada` de `/nombre` y las clases que ya existen.
  - **`BorrarCuenta.tsx` (cliente):**
    - Muestra los cuatro grupos del boceto del spec. Cada grupo aparece solo si tiene algún viaje.
      - Para `pasa`: "Salta 2025: ahora organiza Sofi".
      - Para `te-vas`: "Cumple de Juan, que organiza Juan".
    - Usa un `ElegirSucesor` por cada viaje `elegir`.
    - Al tocar "Borrar mi cuenta":
      1. Si `armarSucesores` da `falta`, muestra `` `Elegí quién sigue organizando ${falta}.` `` y no sigue.
      2. Corre `subirAntesDeSalir(usuarioId)` y filtra los que tienen `error === null`. Si queda alguno, muestra el texto del test, en singular o en plural, y no sigue.
      3. Llama a `borrarMiCuenta(elegidos)`.
         - Si sale bien: `borrarPendientesDe(usuarioId)`, `borrarGuardado()` y `location.assign('/login')`.
         - Si sale mal: muestra el error en un `role="alert"` dentro de `main`.
    - El botón va con `solo-red` y `aria-busy` mientras trabaja, igual que en `Salir`. "Cancelar" es un link a `/nombre`.

- [ ] **Step 5: verificar.** `pnpm test:e2e --workers=1 e2e/borrar-cuenta.spec.ts e2e/nombre.spec.ts` tiene que dar PASS.

- [ ] **Step 6: commit.** `git commit -m "feat: borrar la cuenta desde la pantalla del nombre"`

### Task 5: Integrantes muestra solo a los activos, y "Salí del viaje"

**Files:**
- Modify:
  - `app/viajes/[viajeId]/integrantes/page.tsx`
  - `app/viajes/[viajeId]/editar/page.tsx`
  - `app/viajes/[viajeId]/page.tsx`
  - `lib/resumen.ts`
  - `lib/resumen.test.ts`
- Create: `app/viajes/[viajeId]/integrantes/SalirDelViaje.tsx`
- Test: `e2e/borrar-cuenta.spec.ts`

**Interfaces:**
- Consumes:
  - `activo` y `alIrme` (Task 2).
  - `ElegirSucesor` y `subirAntesDeSalir` (Task 4).
  - `salirDelViaje` (Task 3).

- [ ] **Step 1: tests.**
  - **Vitest, en `lib/resumen.test.ts`:** con un integrante que se fue, `viajan` no lo nombra ni lo cuenta.
  - **e2e `salir de un viaje que organiza otro`:**
    - C (Chiara) crea Bariloche y B (Dani) se suma.
    - C abre "Salí del viaje", ve "Dani" ya marcado y cancela.
    - B toca "Salí del viaje" y la hoja dice "Lo que cargaste y pagaste queda en el viaje, con tu nombre.".
    - B confirma. B queda en `/`, Bariloche ya no está en Mis viajes y `/viajes/<id>` da 404.
    - C, en Integrantes, ve un solo `listitem` en "Viajan" y no ve "Salí del viaje". El Resumen de C no nombra a Dani. Esto cubre el foco 5.

- [ ] **Step 2: correrlos.** `pnpm test lib/resumen.test.ts` y `pnpm test:e2e --workers=1 e2e/borrar-cuenta.spec.ts -g "salir de un viaje"` tienen que dar FAIL.

- [ ] **Step 3: implementar.**
  - **Filtro `activo` en:**
    - La lista de `integrantes/page.tsx`. Al `select`, sumar `se_fue_en` y `creado_en`. `integrantes.length === 1` pasa a contar a los activos.
    - Los nombres de `editar/page.tsx` (sumar `se_fue_en` al `select`).
    - `solo` en `app/viajes/[viajeId]/page.tsx`.
    - `otros` en `lib/resumen.ts`.
  - **Sin cambios, porque RLS ya oculta las filas de quien se fue:** `app/page.tsx`, `app/api/guardar/route.ts`, `app/nombre/acciones.ts` y `valija/page.tsx`. Todos filtran por el `usuario_id` de quien llama.
  - **`integrantes/page.tsx`:** calcula el `AlIrme` con las fechas de `viajeDe(viajeId)` y `hoyISO()`. Hoy pide el viaje solo para quien organiza; ahora lo pide siempre.
  - **`SalirDelViaje`:**
    - Es un botón `linkbtn solo-red` con una hoja `dialog.sheet`, como `Confirmar`.
    - Aparece solo si hay otro integrante activo.
    - Recibe `viajeId`, `usuarioId` y el `AlIrme` ya calculado en el servidor.
    - Según el `AlIrme`:
      - `elegir`: un `ElegirSucesor`.
      - `pasa`: `` `Va a organizar ${a}.` ``.
      - `te-vas`: no muestra nada más.
    - Antes de confirmar:
      1. `subirAntesDeSalir(usuarioId)`, filtrando por `viajeId` y por `error === null`. Si queda alguno, muestra el mismo aviso que borrar la cuenta.
      2. `salirDelViaje(viajeId, sucesor ?? null)`.
      3. Si sale bien: `borrarGuardado()` y `location.assign('/')`.

- [ ] **Step 4: verificar.** `pnpm test`, el e2e de Step 1 y `e2e/invitacion.spec.ts` tienen que dar PASS.

- [ ] **Step 5: commit.** `git commit -m "feat: salí del viaje, e integrantes muestra solo a quienes siguen"`

### Task 6: quién pagó, en todas las pantallas

**Files:**
- Modify, las páginas que arman `quienes` a mano (pasan a `quienesDe`), todas bajo `app/viajes/[viajeId]/`:
  - `pagos/page.tsx`
  - `hoy/page.tsx`
  - `reservas/page.tsx`
  - `reservas/nueva/page.tsx`
  - `reservas/[reservaId]/page.tsx`
  - `reservas/[reservaId]/editar/page.tsx`
- Modify, las hojas que eligen quién pagó, y lo que les pasa la lista (cambian el tipo local por `Quien`):
  - `components/HojaPago.tsx`
  - `components/HojaGastoViaje.tsx`
  - `app/viajes/[viajeId]/reservas/CamposCobro.tsx`
  - `app/viajes/[viajeId]/reservas/HojaReservar.tsx`
  - `app/viajes/[viajeId]/reservas/BotonesEstado.tsx`
  - `app/viajes/[viajeId]/reservas/FormularioReserva.tsx`
  - `app/viajes/[viajeId]/hoy/Hoy.tsx`
  - `app/viajes/[viajeId]/pagos/GastosViaje.tsx`
- Modify, el resto:
  - `lib/pagos/armar.ts` (el mapa `nombres`)
  - `app/viajes/[viajeId]/pagos/acciones.ts` (`quienValido`)
  - `lib/pagos/armar.test.ts`
- Test: `e2e/borrar-cuenta.spec.ts`

**Interfaces:**
- Consumes: `Quien`, `quienesDe`, `nombreVisible` y `activo` (Task 2).
- Produces: `quienValido(supabase, viajeId: string, quien: string | null, actual?: string | null): Promise<boolean>`. Da `true` si `quien` es null, si es un activo de ese viaje, o si `quien === actual` y es de ese viaje.

- [ ] **Step 1: tests.**
  - **Vitest, en `lib/pagos/armar.test.ts`:** un pago con `pagado_por` de alguien que se fue tiene `quien: 'Sofi (ya no está)'`, y `totales` no cambian.
  - **e2e `quien se fue sigue en lo que pagó y al volver lo recupera`:**
    - A crea el viaje y B (Dani) se suma.
    - B anota el gasto del día "Cena", pagado por Vos.
    - A anota el total que ve de Gastos del día y saca a B.
    - En `/pagos`, la fila "Cena" de A contiene "Dani (ya no está)", y el total es el mismo.
    - A abre la hoja de "Cena": el radio "Dani (ya no está)" está marcado. Guarda sin cambios y sigue "Dani (ya no está)". Esto cubre el foco 4.
    - En la hoja "Anotá un gasto del día" no hay radio de Dani.
    - B usa el link nuevo y toca "Unirme al viaje". En `/pagos`, B ve "Cena" pagada por "Vos", y A la ve con "Dani" sin "(ya no está)".
    - B ve las cuatro secciones de entrada en Valija.
  - **En el primer test de la Task 4:** antes de borrar, A anota "Top Golf". Después, B ve "Caro (ya no está)" en esa fila, con el mismo total.

- [ ] **Step 2: correrlos.** `pnpm test lib/pagos/armar.test.ts` y el e2e tienen que dar FAIL.

- [ ] **Step 3: implementar.**
  - **Lista de quién pagó:** `quienesDe(integrantes ?? [], user?.id)` reemplaza los seis `.map(…).sort(…)`.
  - **Nombres en los pagos:** en `armarPagos`, `nombres` usa `nombreVisible(i)`. `armarGastosViaje` y `armarGastosHoy` ya reciben `quienes`, con el nombre visible.
  - **Las hojas que eligen quién pagó:**
    - `HojaPago` y `HojaGastoViaje` listan `integrantes.filter((i) => i.activo || i.id === <el pagado_por original>)`.
    - `CamposCobro` y `HojaReservar` listan solo `activo`.
  - **Pagos:** el "Ya pagaste" de la página de Pagos cuenta solo a los activos.
  - **`quienValido`:**
    - Selecciona `id, usuario_id, se_fue_en`.
    - `cargarPago` lo llama sin `actual`.
    - `editarPago` le pasa el `pagado_por` actual, que se suma a su `select`.
    - `editarGastoViaje` lee `ticket_ruta, pagado_por` antes de validar y le pasa ese `pagado_por`.
    - `restaurarPago` y `restaurarGastoViaje` le pasan `actual = pagado_por`. Ver Decisiones.

- [ ] **Step 4: verificar.** `pnpm typecheck`, `pnpm test`, y los e2e `e2e/borrar-cuenta.spec.ts`, `e2e/pagos.spec.ts`, `e2e/hoy.spec.ts` y `e2e/reservas.spec.ts` tienen que dar PASS.

- [ ] **Step 5: commit.** `git commit -m "feat: quien ya no está sigue figurando en lo que pagó"`

### Task 7: todo en verde y publicar la primera parte

Ningún paso de esta tarea publica sin el OK del dueño. Pedirlo antes de cada uno.

- [ ] **Step 1: verificar todo.**
  - Reiniciar Supabase.
  - Correr `supabase test db`, `pnpm typecheck`, `pnpm test`, `pnpm build` y `pnpm test:e2e --workers=1` (los tres proyectos).
  - Tiene que dar todo PASS.
- [ ] **Step 2: anotar en `docs/pendientes.md`,** en "Base de datos y seguridad":
  - Una cuenta borrada desde el panel de Supabase queda como "ya no está", pero sin traspaso: si organizaba, el viaje queda sin organizador.
  - En otros teléfonos, la sesión de una cuenta borrada sigue hasta que vence el token (hasta una hora) y no ve ningún viaje.
  - Commit.
- [ ] **Step 3: la migración a la nube, con el OK del dueño.** Primero va la migración y después el código.
  - Usar la llave de `.env.supabase.local` y verificar con `supabase projects list` que se ve solo "Talón".
  - Correr `supabase db push --remote --dry-run`. Tiene que mostrar solo `20261119170000_irse`. Después, `--remote --yes`.
  - Con SQL de solo lectura en la nube:
    - `se_fue_en` existe.
    - Las tres RPC existen y `anon` no puede ejecutarlas.
    - `integrantes_delete` sigue.
- [ ] **Step 4: el código, con el OK del dueño.**
  - Merge de `borrar-cuenta` en `main` y push. El código publicado todavía usa el `delete` de "Sacar", y por eso esa política sigue hasta la Task 8.
  - Ver el deploy en verde con `gh api repos/martingiando/talon/commits/<sha>/status`.
- [ ] **Step 5: prueba en el iPhone.** El dueño prueba en la app publicada, con cuentas de prueba: borrar la cuenta, salir del viaje y sacar a alguien.

### Task 8: sacar el borrado directo de integrantes

Se hace después de que la Task 7 esté publicada.

**Files:**
- Create: `supabase/migrations/20261119180000_sin_borrar_integrantes.sql`
- Modify: `supabase/tests/database/150-irse.sql`

- [ ] **Step 1: test.**
  - En `150-irse.sql`, como el organizador: `throws_ok(format($q$delete from public.integrantes where id = '%s'$q$, :'ic'), '42501')`.
  - Actualizar `plan(N)`.
  - Correr `supabase test db`. Tiene que dar FAIL, porque el `delete` todavía anda.
- [ ] **Step 2: migración.** `drop policy integrantes_delete on public.integrantes; revoke delete on public.integrantes from authenticated;`.
- [ ] **Step 3: aplicar y verificar.**
  - Correr `supabase migration up`, `supabase test db` y `pnpm tipos`.
  - Tiene que dar PASS, y `tipos.ts` no debería cambiar.
  - Commit en `main`.
- [ ] **Step 4: publicar, con el OK del dueño.**
  - `db push --remote --dry-run` (solo esta migración) y después `--yes`, y push a main.
  - Verificar en la nube que `integrantes_delete` ya no está.
