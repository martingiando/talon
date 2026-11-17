# Equipaje por secciones: plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** La Valija se divide en secciones desplegables:
- Vienen cuatro de entrada, vacías: Documentación, Bolso de mano, Carry on y Valija.
- Se pueden sumar secciones con cualquier nombre.
- Cada sección se renombra y se borra.
- Lo que ya estaba cargado pasa a la sección Valija.

**Architecture:**
- **Base:** una tabla `equipaje` para las secciones, con la misma RLS que `valija`. `valija` gana `seccion_id`, con una clave compuesta que obliga a que la sección sea del mismo dueño y del mismo viaje.
- **Secciones de entrada:** las cuatro las crea la base, con un trigger al entrar a un viaje y con la migración para quien ya está.
- **Pantalla:** cada sección es un `<details>` cuyo `<summary>` muestra el nombre, la cuenta y la flechita. El navegador abre y cierra sin red, y el contenido cerrado sigue en el HTML que se guarda para usar sin señal.

**Tech Stack:** Next 16.4.6 (App Router, server actions), React 19, Supabase (Postgres + pgTAP), Vitest, Playwright, CSS plano.

**Spec:** `docs/superpowers/specs/2026-11-17-equipaje-secciones-design.md`, aprobado por el usuario el 2026-11-17. Si el plan y el spec chocan, manda el spec. Maqueta aprobada: opción A de https://claude.ai/artifact/3mrU2ixuazq1bqfpiwH6JV.

## Global Constraints

**Las frases fijas, exactamente así:**
- "Organizá tu equipaje" (el `h1` de la página) y "Equipaje" (el `<title>`, con `tituloViaje`).
- "Solo lo ves vos."
- "Tu equipaje" (`aria-label` y `title` del ícono de la barra).
- **La cuenta total:** "Te faltan N de M", "Te falta 1 de M", "Está todo".
- **La cuenta de cada sección:** "Faltan N de M", "Falta 1 de M", "Está todo". Si la sección está vacía, nada.
- **Las cuatro de entrada, en este orden:** "Documentación", "Bolso de mano", "Carry on", "Valija".
- **Una sección vacía:** "Anotá lo que va acá y tildalo cuando lo guardes."
- **Sin ninguna sección:** "Sumá un equipaje para empezar a anotar."
- **El campo para agregar:** placeholder "Agregá algo para llevar", nombre accesible "Agregá algo para llevar en <nombre>".
- **Cambiar el nombre:** "Cambiar el nombre", con nombre accesible "Cambiar el nombre de <nombre>". El campo tiene nombre accesible "Nombre de <nombre>". Botones "Guardar" y "Cancelar".
- **Borrar una sección:** "Borrar <nombre>".
  - Con una cosa, la pregunta dice "¿Borrar <nombre> con la cosa que tiene?".
  - Con N cosas, "¿Borrar <nombre> con las N cosas que tiene?".
  - El botón de la pregunta dice "Borrar".
- **Sumar equipaje:** el botón "Sumar equipaje". El campo, con etiqueta "Nombre del equipaje" y placeholder "Por ejemplo, Valija 2". Botones "Sumar" y "Cancelar".
- **Errores:** "No pudimos guardar. Probá de nuevo.", "Eso ya no está en tu valija." y "Esa sección ya no está."

**Límites de texto**
- El nombre de una sección tiene de 1 a 40 caracteres, y se puede repetir. El texto de una cosa sigue de 1 a 80.

**Lo que no cambia**
- La URL sigue siendo `/viajes/<id>/valija`.
- No se suma nada que no esté en el spec: mover cosas entre secciones, reordenar, recordar qué estaba abierto, copiar de otro viaje.

**Estilos**
- CSS plano en `app/talon.css`, con los tokens que ya usa la valija (`--ink`, `--ink2`, `--rule`, `--pass`, `--r`, `--shadow`, `--band`, `--font-body`). Nada de colores sueltos.
- La tarea de la pantalla carga la skill `impeccable` y mira el resultado a 320, 390, 768 y 1280px.

**Next**
- Antes de escribir código de Next, leer la guía que corresponda en `node_modules/next/dist/docs/` (AGENTS.md).
- Si `next dev` vuelve a escribir su bloque en AGENTS.md, no se saca.
- Sin dependencias nuevas.

**Base de datos**
- La migración se escribe a mano y se aplica local con `supabase migration up`.
- Nunca `supabase db reset`. Nunca `supabase test db` contra la nube.
- Nada contra la nube hasta la Tarea 5, y ahí solo con el OK del usuario.

**Secretos y procesos**
- Nunca imprimir `CRON_SECRET`, la service role key, `JWT_SECRET` ni la llave de `.env.supabase.local`.
- Nunca matar procesos node en general, ni el proceso ajeno que escucha en `0.0.0.0:3000`.
- No tocar el viaje real del usuario, ni "Prueba e2e" ni "Prueba Hoy".

**e2e**
- Levantar `pnpm dev -H 127.0.0.1 -p 3000` en segundo plano.
- Correr `pnpm test:e2e --workers=1 --project=chromium <spec>`.
- El proyecto `sin-conexion` arma su propio build en `.next-e2e` y lo sirve en el 3100.
- Al terminar, apagar solo el PID que se levantó.

**Rama y commits**
- Se trabaja en la rama `equipaje`, que sale de `main`.
- Commits en castellano, terminados con:
  ```
  Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
  Claude-Session: https://claude.ai/code/session_01UEXEjKXgqihsUs1RaSWKut
  ```
- Nada de push hasta la Tarea 5: un push a `main` publica en producción.

## Review Focus

1. **Sumar una sección y agregarle algo enseguida**, sin esperar a que se guarde. Las acciones van en fila, así que la cosa se guarda en la sección nueva y no da "Eso ya no está". Test e2e en la Tarea 3.
2. **Falla al sumar una sección:** la sección desaparece, el nombre vuelve al campo y se ve "No pudimos guardar. Probá de nuevo.". Test e2e en la Tarea 3.
3. **Lo cargado antes de la migración:** cada cosa queda en la sección "Valija" de su dueño, y quien no tenía nada igual recibe las cuatro. Se verifica con la base local en la Tarea 1, porque pgTAP corre después de la migración.
4. **Una cosa en una sección ajena:** un id de sección de otro integrante, mandado a mano, lo rechaza la base (23503). La organizadora no ve las secciones de nadie. Tests pgTAP en la Tarea 1.
5. **Un nombre de 40 caracteres** en un celular de 320px: baja de renglón sin empujar la cuenta ni la flechita fuera de la pantalla. Se mira con `impeccable` en la Tarea 3.

---

### Task 1: Las secciones en la base

**Files:**
- Create: `supabase/migrations/20261117130000_equipaje.sql`
- Create: `supabase/tests/database/120-equipaje.sql`
- Modify: `supabase/tests/database/110-valija.sql` (sus inserts ahora llevan `seccion_id`)
- Modify: `lib/supabase/tipos.ts` (con `pnpm tipos`), `lib/supabase/filas.ts`

**Interfaces:**
- Produces:
  - **`public.equipaje`** con:
    - `id uuid pk default gen_random_uuid()`;
    - `viaje_id uuid not null`, con FK a `viajes` y `on delete cascade`;
    - `integrante_id uuid not null`;
    - `nombre text not null check (length(btrim(nombre)) between 1 and 40)`;
    - `creado_en timestamptz not null default now()`;
    - `foreign key (integrante_id, viaje_id) references public.integrantes (id, viaje_id) on delete cascade`;
    - `unique (id, integrante_id, viaje_id)`;
    - un índice en `viaje_id`.
  - **Grants y RLS en `equipaje`**, igual que `valija`: `revoke all` a `anon` y `authenticated`, `grant select, insert, update, delete` a `authenticated`, y cuatro políticas con `privado.es_mio(integrante_id)`.
  - **`valija.seccion_id uuid not null`**, con:
    - `foreign key (seccion_id, integrante_id, viaje_id) references public.equipaje (id, integrante_id, viaje_id) on delete cascade`;
    - un índice en `seccion_id`.
  - **`privado.equipaje_de_entrada()`**:
    - `returns trigger`, `security definer`, `set search_path = ''`;
    - `after insert on public.integrantes for each row`;
    - crea las cuatro de entrada para `new.id` y `new.viaje_id`.
  - **El orden:** las secciones se leen `order by creado_en, id`. Las cuatro de entrada se insertan con `creado_en = now() + n * interval '1 microsecond'` (n = 1..4, con `unnest(...) with ordinality`), para que salgan en orden aunque estén en la misma transacción.
  - **`export type EquipajeRow = Tabla["equipaje"]["Row"]`** en `filas.ts`.

- [ ] **Step 1: Crear la rama** `equipaje` desde `main`. Sumar el spec y este plan en un commit: "docs(equipaje): el diseño y el plan".
- [ ] **Step 2: Escribir `120-equipaje.sql`**, siguiendo `110-valija.sql`. A crea V y queda de organizadora. Como superusuario, B entra a V. C no está en V. Casos:
  - Como A, `is(array_agg(nombre order by creado_en, id))` de sus secciones en V es `'{Documentación,Bolso de mano,Carry on,Valija}'`. Lo mismo para B, porque el trigger también corre al entrar.
  - Como A, `count(*)` de `equipaje` en V es 4: no ve las de B.
  - Como A, `lives_ok` al sumar "Bolso de ski" con su `integrante_id`, y queda último en el orden.
  - Como A, `throws_ok '42501'` al sumar una sección con el `integrante_id` de B.
  - `throws_ok '23514'` con nombre `'  '` y con 41 caracteres.
  - Como A, `lives_ok` al agregar una cosa a su sección "Valija".
  - Como A, `throws_ok '23503'` al agregar una cosa con su `integrante_id` pero el id de la sección "Valija" de B.
  - Como B, un update y un delete sobre una sección de A afectan 0 filas.
  - Como A, borrar su "Valija" borra la cosa que tenía: 0 cosas en V.
  - Como C, `throws_ok '42501'` al sumar en V.
  - Como superusuario, borrar el integrante B deja 0 secciones de B.
- [ ] **Step 3: Correr `pnpm test:db`.** Esperado: FAIL, `relation "public.equipaje" does not exist`.
- [ ] **Step 4: Antes de migrar, anotar las cosas que ya hay en la base local.** La URL de la base sale de `supabase status`. Con `psql`, o con `docker exec` sobre el contenedor de la base, contar las filas de `valija` (pueden ser cero, de los e2e). Si es cero, insertar una a mano como superusuario en un integrante cualquiera de un viaje de prueba, así la migración tiene algo que mover.
- [ ] **Step 5: Escribir la migración.** El orden:
  1. la tabla, el índice, los grants y las políticas;
  2. el trigger;
  3. las cuatro de entrada para cada integrante que ya existe, con un solo `insert … select` sobre `integrantes` cruzado con el `unnest`;
  4. `valija.seccion_id` nullable;
  5. un `update` que la llena con la sección "Valija" del mismo `integrante_id` y `viaje_id`;
  6. `set not null`, la FK compuesta y el índice.
- [ ] **Step 6: Aplicarla y verificar lo movido.** Correr `supabase migration up`. Con la misma consulta del Step 4, verificar:
  - toda fila de `valija` tiene `seccion_id`;
  - esa sección se llama "Valija" y es del mismo integrante;
  - cada integrante tiene sus cuatro secciones;
  - el número de cosas es el mismo que antes.

  Si el Step 4 insertó una fila, borrarla.
- [ ] **Step 7: Actualizar `110-valija.sql`.** Cada insert de cosa lleva el id de la sección "Valija" del dueño: tomarlo con `\gset` después de crear los integrantes. Los casos y lo que prueban no cambian.
- [ ] **Step 8: Regenerar los tipos.** Correr `pnpm tipos`. Con `git diff lib/supabase/tipos.ts`, revisar que solo se sumen `equipaje` y `valija.seccion_id`. Sumar `EquipajeRow` en `filas.ts`.
- [ ] **Step 9: Verificar.** `pnpm test:db` en verde. `pnpm typecheck` puede fallar en `app/viajes/[viajeId]/valija/acciones.ts`, porque al insert le falta `seccion_id`: lo arregla la Tarea 3, y no se toca acá.
- [ ] **Step 10: Commit** "feat(equipaje): las secciones en la base, con las cuatro de entrada".

### Task 2: El nombre y la cuenta de cada sección

**Files:**
- Modify: `lib/valija.ts`, `lib/valija.test.ts`

**Interfaces:**
- Produces, en `lib/valija.ts`:
  - **`limpiarNombre(s: unknown): string | null`.** Es igual que `limpiarTexto` pero de 1 a 40 caracteres. Reusar la misma limpieza: espacios repetidos o saltos de línea quedan en un espacio.
  - **`faltaEnSeccion(items: { hecho: boolean }[]): string`.** Sin cosas devuelve `''`. Con todo tildado, `'Está todo'`. Si no, `'Falta 1 de M'` o `'Faltan N de M'`.
  - `cuantoFalta` sigue igual: es la cuenta total.

- [ ] **Step 1: Escribir los tests.**
  - `limpiarNombre('  Bolso de ski ')` → `'Bolso de ski'`. `limpiarNombre('x'.repeat(40))` → 40 caracteres.
  - `limpiarNombre('x'.repeat(41))`, `limpiarNombre('   ')` y `limpiarNombre(null)` → `null`.
  - `faltaEnSeccion([])` → `''`. Con 2 sin tildar de 4 → `'Faltan 2 de 4'`. Con 1 de 3 → `'Falta 1 de 3'`. Con todo tildado → `'Está todo'`.
- [ ] **Step 2: Correr `pnpm test lib/valija.test.ts`.** Esperado: FAIL, `limpiarNombre is not a function`.
- [ ] **Step 3: Implementar las dos funciones.**
- [ ] **Step 4: Correr los mismos tests.** Esperado: PASS.
- [ ] **Step 5: Commit** "feat(equipaje): el nombre y la cuenta de cada sección".

### Task 3: La pantalla en secciones

**Files:**
- Modify: `app/viajes/[viajeId]/valija/acciones.ts`, `app/viajes/[viajeId]/valija/page.tsx`, `app/viajes/[viajeId]/valija/Valija.tsx`, `components/Barra.tsx`, `app/talon.css`
- Test: `e2e/valija.spec.ts` (se reescribe con las secciones)

**Interfaces:**
- **Consumes:**
  - de la Tarea 1: `EquipajeRow`, y `ValijaRow` con `seccion_id`;
  - de la Tarea 2: `limpiarNombre`, `faltaEnSeccion`;
  - lo que ya existe: `limpiarTexto`, `cuantoFalta`, `nuevoId`, `useSinRed`, `refrescarCopia` y `Confirmar` (`components/Confirmar.tsx`).
- **Produces, en `acciones.ts`:** todas devuelven `Promise<Resultado>`, el mismo tipo de hoy.
  - **`agregarCosa(viajeId, c: { id: string; integranteId: string; seccionId: string; texto: string })`**: cambia la de hoy. Valida `seccionId` con `UUID`. Un 23505 sigue siendo ok. Un 23503 (la sección ya no está) hace `revalidatePath` y devuelve "Eso ya no está en tu valija.".
  - **`sumarSeccion(viajeId, s: { id: string; integranteId: string; nombre: string })`**: valida con `UUID` y `limpiarNombre`. Un 23505 es ok.
  - **`renombrarSeccion(viajeId, id: string, nombre: string)`**: usa `count: 'exact'`. Con 0 filas hace `revalidatePath` y devuelve "Esa sección ya no está.".
  - **`borrarSeccion(viajeId, id: string)`**: 0 filas es ok.
  - `tildarCosa`, `editarCosa` y `borrarCosa` no cambian.
- **Produces, en `page.tsx`:**
  - Trae, en paralelo, el integrante, `equipaje` (`order by creado_en, id`) y `valija`.
  - Pinta `<Valija viajeId yo secciones items armadoEn />`.
  - `generateMetadata` usa `tituloViaje(viajeId, 'Equipaje')`.

- [ ] **Step 1: Reescribir `e2e/valija.spec.ts`.**
  - Para abrir o cerrar una sección se hace click en su `<summary>`. Para buscarla, usar la sección cuyo nombre es exactamente ese: "Valija" no tiene que encontrar "Valija 2".
  - Seguir contando las acciones con `contarAcciones`.

  **Test "el equipaje: las cuatro de entrada, agregar, tildar, editar y borrar":**
  - "Tu equipaje" en la barra lleva a la página. Se ven "Organizá tu equipaje" y "Solo lo ves vos.".
  - Están las cuatro, en orden y cerradas.
  - Se abre "Valija". En "Agregá algo para llevar en Valija": "Lentes" y Enter, y enseguida "Cámara de fotos" y Enter. Quedan los dos, en orden, y el campo vacío con el foco. El summary de Valija dice "Faltan 2 de 2" y arriba dice "Te faltan 2 de 2".
  - Al tildar "Lentes", dice "Falta 1 de 2" y "Te falta 1 de 2". Después de recargar está todo cerrado, y al abrir Valija "Lentes" sigue tildado.
  - **Editar y borrar:** se pasan, dentro de Valija, las mismas pruebas que tiene hoy `e2e/valija.spec.ts`: editar, Escape, texto vacío, borrar y adónde va el foco.
  - **Abrir otra no cierra la primera:** con Valija abierta se abre "Bolso de mano" y se agrega "Auriculares". Valija sigue abierta, el summary de Bolso de mano dice "Falta 1 de 1" y la cuenta de arriba lo suma.

  **Test "sumar, renombrar y borrar equipaje":**
  - **Sumar:** "Sumar equipaje", y en "Nombre del equipaje" se escribe "Bolso de ski" y Enter. La sección aparece última, abierta, con el foco en "Agregá algo para llevar en Bolso de ski".
  - **Agregar enseguida** (Review Focus 1): sin esperar, "Antiparras" y Enter. Después de recargar, "Antiparras" está en Bolso de ski.
  - **Renombrar:** "Cambiar el nombre de Bolso de ski". El campo "Nombre de Bolso de ski" trae "Bolso de ski". Se escribe "Bolso de snowboard" y Enter: el summary dice eso, también después de recargar.
  - **Nombre vacío:** con el campo vacío, "Guardar" deja el nombre anterior.
  - **Borrar una vacía:** se abre "Carry on" y se toca "Borrar Carry on". Se va sin preguntar, y el foco pasa al summary de "Valija".
  - **Borrar una con cosas:** "Borrar Bolso de snowboard" pregunta "¿Borrar Bolso de snowboard con la cosa que tiene?". Con "Borrar" se va, también después de recargar, y el foco pasa a "Sumar equipaje".

  **Test "si falla, lo escrito vuelve al campo":** es el de hoy, adentro de Valija. Con el mismo `page.route`, "Sumar equipaje" con "Valija 2" (Review Focus 2):
  - aparece "No pudimos guardar. Probá de nuevo.";
  - no queda ninguna sección "Valija 2";
  - el campo "Nombre del equipaje" vuelve a decir "Valija 2".

  **Test "lo que se borró desde otro teléfono se va de la pantalla al tocarlo":** es el de hoy, adentro de Valija. Además:
  - El otro teléfono borra la sección "Documentación", y en el primero se agrega algo ahí. Aparece "Eso ya no está en tu valija." y la sección se va.
  - El otro teléfono borra "Carry on", y en el primero se le cambia el nombre. Aparece "Esa sección ya no está." y la sección se va.
- [ ] **Step 2: Correr el spec.** Esperado: FAIL, no está "Tu equipaje".
- [ ] **Step 3: Las acciones**, con lo de Interfaces.
- [ ] **Step 4: `page.tsx`**, con lo de Interfaces.
- [ ] **Step 5: `Valija.tsx`.**

  **El estado:** un solo `useOptimistic` sobre `{ secciones, cosas }`. A los cambios de hoy se suman `sumar`, `renombrar` y `borrarSeccion`, que también saca las cosas de esa sección. `hacer` queda igual: con error, `siFalla`, y si sale bien, `refrescarCopia`.

  **Arriba:** el `h1` "Organizá tu equipaje" con `cuantoFalta` de todas las cosas, y "Solo lo ves vos.".

  **Cada sección:**
  - Es un `<details>` con `key` igual al id de la sección. Al entrar están todas cerradas.
  - No se controla `open` desde React, así abrir y cerrar sobrevive a las re-renderizaciones.
  - El `<summary>` tiene el nombre, `faltaEnSeccion` y la flechita (un SVG `class="ico"`, como la de la barra), y sin el marcador del navegador. El `<summary>` ya se anuncia como desplegable con su estado: eso cumple el `aria-expanded` del spec.
  - Adentro, en este orden: los renglones de hoy (el mismo `Renglon`), o la línea de la sección vacía; el formulario para agregar; y las acciones.

  **Las acciones de una sección:**
  - "Cambiar el nombre" cambia la fila por un formulario con el campo, "Guardar" y "Cancelar". Enter guarda, Escape cancela, y vacío o igual al nombre de antes no guarda.
  - "Borrar <nombre>", si la sección está vacía, es un botón que borra directo.
  - Si tiene cosas, es `<Confirmar clase="linkbtn">` con la pregunta de las Global Constraints. Su `accion` llama a `hacer` y no devuelve nada, así la hoja se cierra.
  - Después de borrar, el foco va al `<summary>` de la sección que seguía o, si no había, a "Sumar equipaje".

  **Sumar equipaje:**
  - "Sumar equipaje" muestra el formulario. Al sumar, el id sale de `nuevoId()`.
  - La sección nueva se abre (`open = true` por ref, una sola vez) y el foco va a su campo para agregar.
  - Si falla, el nombre vuelve al campo.

  **Sin señal:**
  - El checkbox y el texto quedan `disabled`, como hoy.
  - Los formularios, "Cambiar el nombre", "Borrar <nombre>" y "Sumar equipaje" llevan `solo-red`. El `<summary>` no: se abre y se cierra sin red.

  **Sin secciones:** la línea "Sumá un equipaje para empezar a anotar." y "Sumar equipaje".
- [ ] **Step 6: El ícono en `Barra.tsx`.** `aria-label` y `title` pasan a "Tu equipaje", y el comentario de arriba se actualiza. Nada más cambia.
- [ ] **Step 7: Los estilos** en `app/talon.css`, al lado de los de la valija. El summary repite el renglón cerrado de la maqueta A: nombre en `--font-body` 600, la cuenta como `.lbl` y la flechita que gira 90° con `details[open]`. Respetar `prefers-reduced-motion`. Cada sección es una tarjeta como `.valija-lista`, separada de la siguiente. Cargar `impeccable` y mirar 320, 390, 768 y 1280px, en claro y oscuro. Con un nombre de 40 caracteres a 320px, el nombre baja de renglón y la cuenta y la flechita quedan a la vista (Review Focus 5).
- [ ] **Step 8: Correr el spec, `pnpm test`, `pnpm typecheck` y `pnpm lint`.** Esperado: todo en verde.
- [ ] **Step 9: Commit** "feat(equipaje): la pantalla en secciones desplegables".

### Task 4: Sin señal y la suite entera

**Files:**
- Modify: `e2e/sin-conexion.spec.ts` (el test de la valija)

- [ ] **Step 1: Adaptar "la valija se lee sin conexión, al día, y no se puede cambiar".**
  - Abrir "Valija" antes de agregar "Lentes" y "Pasaporte".
  - La espera de la copia (`checked=""` en `talon-viaje`) sigue igual, porque las secciones cerradas están en el HTML.
  - Sin conexión, entrar por "Tu equipaje", abrir "Valija" y comprobar lo de hoy.
  - Comprobar también que no se ven "Sumar equipaje" ni "Cambiar el nombre de Valija".
- [ ] **Step 2: Correrlo con el proyecto `sin-conexion`.** Esperado: PASS. Si falla, el arreglo va en la Tarea 3.
- [ ] **Step 3: Suite completa.** Correr `pnpm test`, `pnpm test:db`, `pnpm typecheck`, `pnpm lint` y todos los e2e de chromium y de `sin-conexion`. Esperado: verde.
- [ ] **Step 4: Commit** "test(equipaje): se lee sin señal y las secciones se abren".

### Task 5: Publicar (solo con el OK del usuario)

- [ ] **Step 1: Pedir el OK del usuario** para subir la migración y publicar. Avisar que, entre los dos pasos, si alguien agrega una cosa desde la versión vieja ve "No pudimos guardar. Probá de nuevo.".
- [ ] **Step 2: Revisar la llave de la CLI.** Con la llave de `.env.supabase.local`, `supabase projects list` muestra solo "Talón" (`ieiuzyeeoxczfecekemj`).
- [ ] **Step 3: Subir la migración.** `supabase db push --remote --dry-run`: esperado, solo `20261117130000_equipaje.sql`. Después, `supabase db push --remote --yes`.
- [ ] **Step 4: Publicar enseguida.** Merge de `equipaje` a `main` y push. Esperar a que Vercel termine: `gh api repos/{owner}/{repo}/commits/<sha>/status` tiene que decir `success`.
- [ ] **Step 5: Mirar la app publicada** en https://talon-sigma.vercel.app, en un viaje propio de prueba. No tocar el viaje real ni "Prueba e2e".
  - Están las cuatro secciones.
  - Sumar, renombrar y borrar una sección.
  - Agregar y tildar dentro de una sección.
- [ ] **Step 6: Avisarle al usuario** que la esposa ya puede probarla. Lo que tenía cargado está en la sección Valija.
