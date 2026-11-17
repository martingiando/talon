# Gastos del día: con o sin señal, y con foto del ticket

Fecha: 2026-11-16. Trae al MVP dos cosas que estaban para la Fase 2:
- "Gastos del día con foto del ticket" (§9 del spec de la Fase 1). Los gastos del día ya existen; acá se suma la foto.
- La parte chica de "Editar sin conexión": **anotar** un gasto del día sin señal.

El checklist del viaje, que también se eligió traer, es otro trabajo y va después.

Las decisiones marcadas **(decisión mía)** no salieron del usuario. Son propuestas que se pueden corregir.

## Intención

Lo que dijo el usuario:
- "Tenemos que dar la posibilidad de subir el gasto en el momento, sea con o sin conexión. O también poder cargarlo luego."
- "Imaginate que tuvimos un largo día de parques de diversiones y luego fuimos a un Mall. A la noche vuelvo al hotel y cargo todos los gastos del día juntos."
- "La foto al ticket puede ser con la cámara del celular, no necesito sacarle una foto al ticket y que quede el gasto 'a medio subir'. La foto siempre es opcional, es un control de gastos propio, no para presentárselo a un contador."
- "Poder categorizar el gasto que estás cargando, nos va a servir para un futuro." Para después queda el presupuesto por categoría de la Fase 2.
- "Recordá mantener la estética de la app."

El viaje es Orlando + Miami, del 4 al 18 de septiembre de 2027. En los parques la señal es débil y puede no haber roaming. Usan iPhone, con la app agregada a la pantalla de inicio.

## Metas

- **Anotar un gasto del día desde Hoy y desde Pagos, con señal o sin ella.**
  - Sin señal, el gasto queda guardado en el teléfono y se sube solo cuando hay conexión.
  - Mientras tanto, se ve en Hoy con "Se sube cuando haya señal": en "Gastos de hoy" si es de hoy, o en "Por subir" si es de otro día.
- **Cargar varios seguidos**, por ejemplo a la noche en el hotel, sin volver a abrir la hoja para cada uno.
- **Foto del ticket, opcional.** Se saca con la cámara o se elige de las fotos del celu.
- **Categoría obligatoria** en los gastos nuevos y al editar.
- **Hoy muestra lo gastado ese día:** el total en el pase del día (opción C) y la lista al pie.

## No metas

- **Gastos a medias.** No se guarda un gasto sin monto, ni una foto sola para completar después.
- **Editar o eliminar sin señal un gasto que ya se subió.** Eso sigue necesitando conexión. Un gasto que todavía está solo en el teléfono sí se puede editar o eliminar sin señal, porque el cambio es local.
- **Ver la foto de un ticket sin conexión** (decisión mía).
- **Pagos sin conexión.** La pestaña sigue llevando a "Esto necesita conexión".
- **Cargar sin señal un pago de una compra** (Disney, RIU).
- **Leer el ticket con IA.** La IA está frenada hasta decidir la monetización.
- **Dividir gastos** entre integrantes (Fase 2).
- **Subir en segundo plano con la app cerrada.** El iPhone no lo permite.
- **El checklist del viaje.** Es otro trabajo.

## Anti-metas (sería un fracaso aunque funcione)

- **Perder un gasto anotado sin señal:** por cerrar la app, por recargar, por cerrar sesión o porque la subida falló.
- **Que un gasto quede repetido** porque se intentó subir dos veces.
- **Que algo parezca subido sin estarlo.** Tampoco puede decir "Se sube cuando haya señal" cuando ya no se va a poder subir nunca.
- **Que la foto no suba con señal débil** por pesar demasiado.
- **Que deje de verse como Talón** o pase a parecer una planilla (DESIGN.md).

## Restricciones

- **Next 16.4.6.** Antes de escribir código, leer las guías de `node_modules/next/dist/docs/` que correspondan (AGENTS.md).
- **Cada push a main publica en Vercel.**
  - Con cada publicación cambian los identificadores de las server actions. Un gasto guardado en el teléfono antes de un deploy no podría subirse después con una server action. Por eso la subida no usa server actions (ver Enfoques).
  - Migraciones antes que el código: `supabase db push --remote --dry-run` y después `--remote --yes`, con `supabase orgs list` mostrando "Talón" (memoria del deploy).
  - Antes del push, los tests en verde.
- **Base local:** la migración se aplica con `supabase migration up`. Nunca `supabase db reset`. Nunca `supabase test db` contra la nube.
- **iPhone:**
  - No hay sincronización en segundo plano. La subida se intenta cuando la app está abierta.
  - La app instalada no pierde lo que guarda; Safari sí lo borra si el sitio no se usa en 7 días.
  - La app ya pide `navigator.storage.persist()`.
- **Storage:** el bucket `adjuntos` ya existe. Es privado, acepta hasta 10 MB y admite `image/jpeg`, `image/png`, `image/webp` e `image/heic`. Sus políticas dejan leer, subir y borrar a los integrantes del viaje según el primer tramo de la ruta, y **no tienen update**: subir de nuevo a la misma ruta falla con "ya existe" en vez de pisar.
- **Librerías:** se prefiere una conocida antes que código propio (pedido del usuario). Para guardar en el teléfono, **`idb-keyval`**.
- **Estilos:** CSS plano en `app/talon.css`, con los tokens existentes, siguiendo DESIGN.md. No hay Tailwind.

## Enfoques considerados

### Cómo se anota sin señal

| Enfoque | Qué es | Por qué sí / por qué no |
| --- | --- | --- |
| **A. Todo gasto nuevo pasa primero por el teléfono** | Al anotar, el gasto y su foto se guardan en el teléfono (IndexedDB) y en seguida se suben a Supabase desde el navegador, como ya se suben los adjuntos. Sin señal quedan esperando y se suben cuando hay conexión. | **Elegido por el usuario.** Hay un solo camino para guardar, con o sin señal: el que se usa todos los días con conexión es el mismo del parque. No depende de las server actions, que cambian con cada deploy. Contra: la validación del formulario corre en el celu. El usuario aclaró que ya pasa en el frontend, y la base sigue frenando lo inválido con sus checks y RLS. |
| B. Dos caminos | Con señal, la server action de ahora. Sin señal, una cola en el teléfono. | Descartado: dos caminos que pueden comportarse distinto, y el de sin señal se usaría poco, así que un error ahí aparecería en el parque. |
| C. Que el service worker repita el pedido | La cola de Serwist reenvía los POST que fallaron. | Descartado: el POST de una server action deja de servir con el siguiente deploy, y el iPhone no tiene sincronización en segundo plano. |

### Dónde va en Hoy

Las maquetas están en el tablero "Talón: opciones de pantallas", fila "Hoy: gastos del día, con o sin señal" (https://claude.ai/artifact/Nhgwydv7X8WbaTXaPraUT2).

| Opción | Qué es | Por qué sí / por qué no |
| --- | --- | --- |
| A. Al pie de Hoy | "Gastos de hoy" después de "Esta noche", con la lista, el total y el botón. | Descartada: para anotar hay que bajar hasta el final. |
| B. Botón arriba, lista al pie | Un botón ancho debajo del pase del día. | Descartada por el usuario frente a la C. |
| **C. En el pase del día** | Debajo de un filete punteado, dentro del pase del día: "Hoy gastaron USD 210,00" y el botón "Anotá un gasto". La lista va al pie. | **Elegida por el usuario.** Al abrir la app se ve cuánto llevan gastado ese día y el botón queda a mano, sin empujar lo que hay que hacer. |

**Texto de un gasto que todavía no se subió:** "Se sube cuando haya señal". Lo eligió el usuario entre tres. El aviso de sin conexión usa el mismo verbo.

**Un gasto pendiente de otro día.** Sin señal, Pagos no abre y Hoy muestra solo el día de hoy. Un gasto anotado sin señal con otro día (lo de ayer, cargado a la mañana en el parque) no aparecería en ningún lado. Había tres salidas:
- **Un bloque "Por subir" en Hoy:** elegido por el usuario.
- Sin señal, el día queda fijo en hoy: descartado, porque no deja cargar lo de ayer sin señal.
- Aceptar ese hueco: descartado, porque da la sensación de que el gasto se perdió.

## Cómo funciona

### 1. La base

- **Migración nueva:** `gastos_viaje.ticket_ruta text null`, con un check para que la ruta sea del mismo viaje: `ticket_ruta like viaje_id::text || '/gastos/%'`.
- **Ruta de la foto:** `{viajeId}/gastos/{gastoId}/{fotoId}.jpg` **(decisión mía)**.
  - El `fotoId` se genera en el teléfono al elegir la foto.
  - Si se reintenta, la ruta es la misma y Storage contesta "ya existe". Eso cuenta como subida.
  - Cambiar la foto genera otro `fotoId`, y por eso otra ruta.
- **`categoria` sigue aceptando null en la base,** porque hay gastos viejos sin categoría. Lo obligatorio está en el formulario.
- Se actualizan `lib/supabase/tipos.ts` y `GastoViajeRow`.

### 2. Anotar: siempre primero en el teléfono

Al tocar "Anotá el gasto" o "Anotá y seguí":
1. Se valida en el teléfono con `leerGastoViaje`, que pasa a exigir la categoría ("Elegí una categoría."). Los errores van en su campo y la hoja queda abierta.
   - **Al construirlo cambió:** el error va en el recuadro `.err` de la hoja (el primero que haya), como en el resto de la app, y no en su campo.
2. Si hay foto, se achica con la misma función que la portada: hasta 1600 px de ancho, JPEG al 82%. Hoy es privada de `components/SubirArchivo.tsx`; se mueve a un lugar compartido.
3. Se guarda en IndexedDB una entrada con el usuario, el viaje, la fila ya validada (con su `id`, que ya se genera en el teléfono), la foto (Blob) y su `fotoId`.
4. Aparece en la lista como pendiente y se intenta subir.

**La subida,** entrada por entrada:
1. Si tiene foto, se sube a `adjuntos`. Si contesta "ya existe", cuenta como subida.
2. Se inserta el gasto con su `id` y su `ticket_ruta`. Si la base contesta que el `id` ya existe (23505), cuenta como subido.
3. Se refrescan los datos de la página y se borra la entrada del teléfono.
   - Pero la copia guardada de Hoy puede tener hasta 10 minutos. Si la entrada se borrara ya, recargar sin señal escondería un gasto que sí se subió, y parecería perdido. Por eso, después de subir se fuerza un guardado nuevo de la copia del viaje, o bien la entrada queda marcada como subida hasta que haya una copia más nueva. Elige quien construye.
   - Puede pasar que el insert llegue a la base, que la respuesta se pierda y que después se edite la entrada en el teléfono. En ese caso, el reintento recibe "ya existe". Si la entrada cambió en el teléfono, se actualiza el gasto con los valores locales, para que la edición no se pierda.

**Cuándo se intenta subir:**
- al anotar;
- al abrir cualquier página de la app;
- cuando vuelve la conexión (`online`);
- cuando se vuelve a la app (`visibilitychange`).

Se sube de a una entrada y nunca dos veces a la vez, aunque haya dos pestañas abiertas. Aun así, cada paso tiene que funcionar bien si se repite.

**Cuando la subida falla:**
- **Por red o porque la base no contestó:** la entrada queda como está y se reintenta en el próximo disparo.
- **Por la sesión:** si se venció y no se puede renovar, la entrada queda y se sube cuando esa misma cuenta vuelva a entrar.
- **Porque la base lo rechaza para siempre** (ya no es integrante, el viaje se borró, la base no acepta los datos):
  - La entrada queda en el teléfono con el motivo.
  - En la lista, en vez de "Se sube cuando haya señal", la fila dice "No se pudo subir" y el motivo en palabras, con borde de tinta, como "Sin alojamiento para esta noche".
  - Al tocarla se abre la hoja para corregirlo o eliminarlo **(decisión mía)**.
- **Cuenta:** solo se suben las entradas de la cuenta que tiene la sesión abierta.

### 3. La hoja (`components/HojaGastoViaje.tsx`)

Ver el tablero "La hoja, igual en las tres". Los campos van en este orden:
1. "Qué fue", con el foco.
2. "Monto" y "Moneda".
3. "Día". Arranca en la fecha del reloj del teléfono, como Hoy, y no en la hora de Buenos Aires que usa `hoyISO()`. En Orlando, entre las 23 y la medianoche, Buenos Aires ya está en el día siguiente, y el gasto quedaría con fecha de mañana. Si hoy no está dentro del viaje, el día arranca vacío, como ahora.
4. Los chips "Pagó".
5. Los chips "Categoría", sin "(opcional)": Comida, Salidas, Compras, Transporte y Otros. Ninguno viene elegido.
6. **"Foto del ticket (opcional)".**

La foto va al final y no arriba: primero se completa lo obligatorio **(decisión mía, cambia lo que se habló antes)**.
- **Sin foto:** el botón de contorno "Sumá la foto del ticket". Es un `input type=file` con `accept="image/*"` y sin `capture`, para que el iPhone ofrezca la cámara o la fototeca **(decisión mía)**.
- **Con foto:** la miniatura, "Se sube junto con el gasto." y los enlaces "Cambiala" y "Sacala".

**Al construirlo cambió:** los errores de la hoja no van debajo de su campo: el primero va en el recuadro `.err`, arriba del pie, como en el resto de la app.

**El pie, al anotar:**
- En el celular va en dos renglones: arriba "Cancelar" y "Anotá y seguí", abajo el sólido "Anotá el gasto" a todo el ancho. Desde 768px van en una fila.
- **"Anotá y seguí"**:
  - La hoja queda abierta, con un `id` nuevo.
  - Conserva Día, Moneda y Pagó. Limpia Qué fue, Monto, Categoría y Foto **(decisión mía: los gastos de un mismo día suelen tener categorías distintas)**.
  - El foco vuelve a "Qué fue". Arriba aparece "Anotado: Top Golf, USD 120,00." con `role="status"`.
  - Sin "Deshacer": lo anotado se corrige desde la lista.
- **"Anotá el gasto"** cierra la hoja y avisa con la cinta "Gasto anotado: Top Golf, USD 120,00.".
  - Si no se pudo subir en el momento, la cinta suma "Se sube cuando haya señal."
  - Su Deshacer saca el gasto del teléfono si todavía no se subió, o lo borra como ahora si ya se subió.

**Editar:**
- **Un gasto ya subido:** igual que hoy, con conexión y por la server action de editar. Al pie, Cancelar, "Eliminá el gasto" y "Guardá los cambios", sin "Anotá y seguí".
  - Sin señal, esas filas no abren la hoja: se ven como texto **(decisión mía)**.
  - Si tiene foto, la hoja muestra la miniatura. Al tocarla se ve grande y necesita conexión. Cambiar o sacar la foto se guarda con "Guardá los cambios", y el archivo viejo se borra al guardar.
- **Un gasto que todavía está en el teléfono:** se abre la misma hoja sobre la entrada local, con o sin señal. Guardar la cambia y eliminar la saca.

**Eliminar un gasto subido con foto:** el archivo queda en Storage, para que Deshacer recupere el gasto entero. Queda en `docs/pendientes.md` como `shortcut:` de limpieza **(decisión mía)**.

### 4. Hoy (opción C)

- **Lo que necesita la página:** Hoy pasa a traer también los gastos del viaje, los integrantes, quién es "Vos" y la moneda del viaje. Así la hoja funciona desde la copia guardada, sin señal.
- **El pase del día:**
  - Debajo de "Orlando · día 9 de 15" va un filete punteado de 1px en `rule`. No lleva muescas, porque no es lo que hay que tener a mano ni un talón.
  - Debajo del filete, a la izquierda, el rótulo chico "Hoy gastaron" y el monto en Barlow 700 a 19px, con una línea por moneda si hay más de una.
  - A la derecha, el botón sólido "Anotá un gasto".
  - Sin gastos ese día, a la izquierda dice "Todavía no anotaron gastos hoy." en tinta suave **(decisión mía)**.
- **"Gastos de hoy"** va al pie, después de "Esta noche" (el último día, después de lo del día):
  - Un pase con la lista de Pagos (`ul.hist`): "**Top Golf** · USD 120,00 · Vos", con un ícono chico de ticket si tiene foto.
  - Los gastos pendientes van en un renglón punteado en `dash`, como los cobros programados, con "Se sube cuando haya señal" debajo en tinta suave.
  - Debajo del pase, en tinta suave, el desglose por categoría: "Salidas USD 120,00 · Comida USD 90,00".
  - Sin gastos ese día, la sección no aparece.
- **"Por subir"** (elegido por el usuario):
  - Va debajo de "Gastos de hoy", o en su lugar si ese día no tiene gastos.
  - Aparece solo cuando hay gastos de **otros días** que están en este teléfono sin subir, incluidos los que no se pudieron subir.
  - Es un pase con el mismo `ul.hist`. Cada renglón lleva el día adelante: "sáb 11 · **The Cheesecake Factory** · USD 90,00 · Chiara". Debajo, "Se sube cuando haya señal", o "No se pudo subir" y el motivo.
  - Van del más viejo al más nuevo **(decisión mía)**.
  - Al tocar un renglón se abre la hoja sobre esa entrada, para corregirla o eliminarla.
  - No suma a "Hoy gastaron", porque no son de hoy.
  - Desde 768px va en la columna derecha, debajo de "Gastos de hoy".
- **El total incluye los gastos de ese teléfono que todavía no se subieron.** Un gasto que está en el teléfono y también llegó de la base se cuenta una sola vez, por su `id`.
- **Desde 768px,** "Gastos de hoy" va en la columna derecha, debajo de "Esta noche" (tablero "C en la compu").
- **Fuera del viaje** no hay gastos en Hoy, como ahora.

### 5. Pagos

"Gastos del viaje" usa la misma hoja y el mismo camino por el teléfono. Los gastos pendientes de ese teléfono se suman a su día con el renglón punteado, y el total los incluye.

### 6. Sin conexión

- **El botón "Anotá un gasto" no lleva `.solo-red`:** se ve y funciona sin señal.
- **El aviso de Hoy** pasa a decir: "Sin conexión. Ves lo que se guardó hoy a las 08:12. Los gastos que anotes se suben cuando vuelva la señal." En Días, en el detalle y en Mis viajes sigue "Para cargar o cambiar algo, necesitás conexión.", porque ahí no se anotan gastos **(decisión mía)**.

### 7. Cerrar sesión y cambiar de cuenta

- **"Salí de tu cuenta"** primero intenta subir lo pendiente. Si queda algo, pregunta con el diálogo de confirmar que ya existe: "Tenés 2 gastos que todavía no se subieron. Si salís, se pierden." Las opciones son Cancelar y "Salí igual" **(decisión mía)**.
  - "Salí igual" borra del teléfono los gastos pendientes de esa cuenta, igual que hoy se borra la copia guardada. Así el diálogo dice la verdad y nada queda a la vista de quien use el teléfono después.
  - La anti-meta de "perder un gasto por cerrar sesión" se refiere a perderlo sin aviso.
- **Si la sesión se cortó sin "Salí de tu cuenta"** (se venció, o alguien entró con otra cuenta en el mismo teléfono), las entradas de la cuenta anterior no se borran ni se muestran. Se suben cuando esa cuenta vuelve a entrar **(decisión mía: evita perder gastos)**. "Salí igual" no toca las entradas de otras cuentas.

### 8. Documentación

- **DESIGN.md:** actualizar Hoy (el pase del día, "Gastos de hoy" y "Por subir"), Gastos del viaje (la hoja, la foto, "Anotá y seguí", el renglón pendiente y el de error, la categoría obligatoria) y Sin conexión (el aviso de Hoy y el botón que queda).
- **Spec de la Fase 1 (§9):** anotar que los gastos del día con foto y anotar sin conexión se trajeron al MVP.
- **`docs/pendientes.md`:** el archivo de la foto que queda en Storage al eliminar un gasto.

## Pruebas

- **Unit:**
  - `leerGastoViaje` con la categoría obligatoria.
  - La subida:
    - funciona y saca la entrada;
    - "ya existe", en la foto o en el gasto, cuenta como subido;
    - un error de red deja la entrada como estaba;
    - un rechazo de la base la marca con su motivo;
    - solo sube las entradas de la cuenta abierta.
  - Armar "Gastos de hoy", "Por subir" y el total del pase del día:
    - filtra por el día;
    - los pendientes de otros días van a "Por subir", del más viejo al más nuevo, y no suman al total;
    - junta los del teléfono con los de la base sin repetir;
    - da un total por moneda y el desglose por categoría.
- **pgTAP (local):** `ticket_ruta` de otro viaje no entra.
- **e2e (Playwright):**
  - Con señal, anotar con foto (una imagen de prueba): aparece en Hoy y en Pagos con el ícono.
  - "Anotá y seguí" deja la hoja abierta con el mismo día y la misma persona que pagó.
  - Sin señal (`context.setOffline(true)`) sobre Hoy guardado:
    - anotar muestra la fila "Se sube cuando haya señal" y el total la incluye;
    - recargar sin señal la mantiene;
    - anotar con el día de ayer lo muestra en "Por subir", y tocarlo abre la hoja;
    - al volver la señal se sube y aparece en Pagos.
  - "Salí de tu cuenta" con algo pendiente pregunta antes de salir.
- **En el iPhone, a mano:**
  - Pasos: anotar en modo avión con una foto de la cámara, cerrar la app, abrirla con señal y ver que se subió. Revisar que se vea en el otro teléfono.
  - Hace falta un viaje con hoy dentro de sus fechas. Quien construye propone cuál y cómo se borra después, y lo borra solo con permiso.
  - Los pasos se suman a la lista de `docs/red-local.md`.

## Para quien lo construya

**Leer antes:**
- `lib/sinConexion.ts`, `components/Guardado.tsx`, `components/SinRed.tsx` y `app/sw.ts`: cómo se guarda hoy y cómo se esconde lo que edita sin red.
- `components/HojaGastoViaje.tsx`, `app/viajes/[viajeId]/pagos/acciones.ts` y `lib/gastosViaje.ts`.
- `components/SubirArchivo.tsx`: cómo se sube a Storage desde el navegador.
- La sección "Gastos del viaje" de DESIGN.md.

**Lo que decidís vos:**
- Los nombres de la base y del almacén en IndexedDB.
- Cómo se evita subir lo mismo dos veces a la vez.
- Cómo se entera la página de que la cola cambió.
- Cómo se abre la foto grande: una URL firmada o una ruta propia de la app.
- Cómo se prueba IndexedDB en los unit, por ejemplo inyectando el almacén o con `fake-indexeddb` como dependencia de desarrollo.
- Dónde se monta lo que dispara la subida, para que corra en cualquier página.
