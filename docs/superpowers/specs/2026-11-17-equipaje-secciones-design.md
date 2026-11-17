# Equipaje por secciones: la Valija dividida en desplegables

Fecha: 2026-11-17. Sigue al spec `2026-11-17-valija-design.md` (la Valija ya publicada). El pedido salió de la Product Owner después de probar la app publicada. Eligió la opción A entre tres maquetas (Artifact "Equipaje por secciones", https://claude.ai/artifact/3mrU2ixuazq1bqfpiwH6JV): "así es exactamente como lo imaginaba".

Las decisiones marcadas **(decisión mía)** no salieron de ella. Son propuestas que se pueden corregir. La maqueta A las muestra todas, y ella la aprobó así.

## Intención

Hoy la Valija es una sola lista. La Product Owner quiere organizar lo que lleva por bulto (documentos, bolso de mano, carry on, valija) y sumar los bultos propios de cada viaje ("Valija 2", "Bolso de ski"). Lo pidió "para mejor organización" y "para que sea 100% personalizable".

## Qué cambia y qué no

**Sigue igual que en el spec de la Valija:**
- Es personal y privada. Nadie más la ve, ni el organizador, y la base lo niega.
- Una por persona y por viaje.
- No hay fechas, avisos ni sugerencias de cosas.
- Se tilda, se corrige el texto en el lugar, se borra cada renglón.
- Sin señal se lee y no se cambia.
- Se entra por el ícono al lado de la tuerca.

**Cambia:**
- La lista se divide en **secciones**. Cada cosa pertenece a una sola sección.
- **Vienen cuatro secciones de entrada, vacías:** Documentación, Bolso de mano, Carry on y Valija, en ese orden. Son nombres de bultos, no cosas, así que no contradicen el "no viene cargada" del spec anterior: la lista de cosas sigue arrancando vacía.
- **Se suman secciones** con el nombre que uno escriba.
- **Cada sección se renombra y se borra**, también las cuatro de entrada **(decisión mía, mostrada en la maqueta)**.
- La pantalla pasa a llamarse **"Organizá tu equipaje"**, porque "Valija" ahora es una de las secciones.

## Enfoques (cómo se ven las secciones)

- **A. Desplegables.** Un renglón por sección, con flechita y cuánto falta. Se toca y se abre su lista.
- **B. Pestañas arriba.** Una fila de pestañas y abajo la lista elegida. Con más de tres no entran en el ancho del celular.
- **C. Todo a la vista.** Todas las secciones abiertas una debajo de la otra. La pantalla queda larga.

**La Product Owner eligió A.** Es lo que había imaginado, y con todo cerrado se ve en una pantalla qué falta en cada bulto.

## Diseño

### Datos

**Una tabla nueva para las secciones** (nombre a elección del plan, por ejemplo `equipaje`), con:
- `id`, `viaje_id`, `integrante_id` (el dueño), `nombre`, `creado_en`.
- `nombre` lleva el mismo chequeo que `valija.texto`, pero de 1 a 40 caracteres **(decisión mía)**.
- El dueño es la misma clave compuesta `(integrante_id, viaje_id)` a `integrantes (id, viaje_id)` con `on delete cascade`, como `valija`.
- La misma RLS que `valija` en las cuatro operaciones, con `privado.es_mio`.
- Los nombres repetidos se permiten **(decisión mía)**: no hacen daño y validarlos agrega un error que explicar.

**`valija` gana la columna de su sección**, `not null`, con `on delete cascade`: al borrar una sección se borran sus cosas. La FK a la sección tiene que garantizar que la sección es del mismo dueño y del mismo viaje que la cosa, por ejemplo con una clave compuesta `(seccion_id, integrante_id, viaje_id)`. Así una cosa no puede quedar en una sección ajena aunque alguien mande un id de otro. Cómo se arma queda para el plan.

**Las cuatro de entrada se crean en la base:**
- **Para quien entra a un viaje desde ahora:** un trigger en el alta de `integrantes` las crea. Todo integrante tiene usuario, así que no se crean para nadie que no exista.
- **Para quien ya está en un viaje:** la migración las crea para cada integrante existente.

**Lo que ya está cargado:** la migración mueve cada cosa de `valija` a la sección "Valija" de su dueño. Hay datos reales en producción, porque la Product Owner ya la está usando. No se pierde ni se cambia nada más.

**Orden:** las secciones van en el orden en que se crearon, y las cuatro de entrada en el orden de arriba. Las cuatro se crean en la misma transacción, así que `now()` no alcanza para ordenarlas. El plan elige cómo: una columna de orden o un `creado_en` escalonado. Las cosas siguen en el orden en que se cargaron.

**Sin `db reset`:** migración nueva y regenerar `lib/supabase/tipos.ts`, como en la Valija.

### La pantalla (`/viajes/<id>/valija`)

La URL no cambia, para no tocar lo que se guarda sin señal ni los links que ya existan **(decisión mía)**. El título de la página (`<title>`) pasa a "Equipaje".

**Arriba:**
- "Organizá tu equipaje" con la cuenta total: "Te faltan 8 de 14", o "Está todo".
- Debajo, "Solo lo ves vos." Hoy dice "Solo la ves vos.", y "lo" concuerda con "equipaje".

**Cada sección es un renglón con su nombre y su cuenta** ("Falta 1 de 3", "Faltan 2 de 4", "Está todo"), más una flechita que apunta a la derecha cerrada y gira al abrirse. Si la sección está vacía, no muestra cuenta.
- Tocar el renglón la abre o la cierra. Es un botón con `aria-expanded`.
- Se pueden tener varias abiertas a la vez.
- **Al entrar, todas cerradas (decisión mía, así está en la maqueta):** lo primero que se ve es cuánto falta en cada una. Abrir y cerrar no se guarda: es estado de la pantalla. Tildar, agregar o corregir no cierra lo abierto.

**Una sección abierta** muestra, en este orden:
- Sus renglones, iguales que hoy: caja para tildar, texto que se corrige en el lugar y botón para borrar.
- Si está vacía, la línea "Anotá lo que va acá y tildalo cuando lo guardes.".
- El campo "Agregá algo para llevar", que agrega a esa sección. Enter agrega y deja el campo listo, como hoy.
- Dos acciones: "Cambiar el nombre" y "Borrar <nombre>".

**Cambiar el nombre:** el nombre pasa a ser un campo con "Guardar" y "Cancelar". Enter guarda y Escape cancela. Un nombre vacío no se guarda y queda el anterior, igual que con las cosas.

**Borrar una sección:**
- **Si tiene cosas, pregunta antes** con el `Confirmar` de la app, la misma hoja que se usa para otros borrados: "¿Borrar <nombre> con las N cosas que tiene?" **(decisión mía: en la maqueta la pregunta aparecía en el lugar, y acá se usa el componente que ya existe)**.
- Si está vacía, se borra directo.
- Después de borrarla, el foco pasa a la sección que sigue o, si no hay, a "Sumar equipaje".

**Al final, "Sumar equipaje":**
- Abre un campo "Nombre del equipaje" ("Por ejemplo, Valija 2") con "Sumar" y "Cancelar".
- Al sumar, la sección nueva aparece al final, abierta, con el foco en su campo para agregar.

**Si alguien borra todas las secciones,** queda solo "Sumar equipaje" con una línea que explica para qué es **(decisión mía)**.

**Dos teléfonos a la vez:** se mantiene lo que ya hace la Valija. Si tocás algo que ya no está, aparece "Eso ya no está en tu valija." y se va de la pantalla.
- Agregar a una sección que se borró en el otro teléfono da ese mismo aviso.
- Si renombrás una sección que ya no está, aparece "Esa sección ya no está." **(decisión mía)**.

**El ícono de la barra:** `aria-label` y `title` pasan a "Tu equipaje". El dibujo no cambia.

### Sin señal

- La página sigue en la lista de lo que se guarda (`urlsAGuardar`), y la copia se refresca después de cada cambio como hoy (`refrescarCopia`).
- Sin señal se abren y cierran las secciones, que no necesitan red.
- No se tilda, agrega, corrige, renombra, borra ni suma: todo eso va con `solo-red`, como hoy.

## Lo que queda afuera (se puede sumar si hace falta)

- Pasar una cosa de una sección a otra. Por ahora se borra y se vuelve a escribir.
- Reordenar secciones o cosas a mano.
- Recordar qué secciones quedaron abiertas.
- Copiar el equipaje de otro viaje.
- Tildar sin señal.

## Para el plan

**Tests:**
- La privacidad de la tabla nueva en pgTAP. Otro integrante, también el organizador, no lee, agrega, cambia ni borra secciones ajenas.
- Que una cosa no pueda ir a una sección ajena.
- Que el trigger y la migración dejen las cuatro de entrada en orden.
- Que lo cargado antes termine en "Valija".

**e2e:**
- Abrir y cerrar una sección.
- Agregar en una sección y que la cuenta del renglón y la total se actualicen.
- Sumar, renombrar y borrar una sección, con la pregunta cuando tiene cosas.
- Que sin señal se lea, se abra y no se pueda cambiar.

**A actualizar:**
- Los tests que buscan "Tu valija" o el título "Valija": `e2e/valija.spec.ts` y `e2e/sin-conexion.spec.ts`.
- `cuantoFalta` en `lib/valija.ts`: la cuenta de cada renglón lleva otra frase ("Faltan 2 de 4", sin "Te").

**Migración en producción:** con el OK del usuario, como siempre. `db push --dry-run`, revisar, y después `db push`.

**El orden al publicar (decisión mía):** primero la migración y enseguida el push a main.
- Entre los dos, la versión publicada todavía no manda la sección. Si en esos minutos alguien agrega una cosa, ve "No pudimos guardar. Probá de nuevo." y el texto vuelve al campo.
- No se pierde nada. Por eso no vale la pena hacer que la base acepte cosas sin sección.
