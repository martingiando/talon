# Días: el itinerario día por día (Plan 2)

Fecha: 2026-11-14. Implementa el §5.4 del spec de la Fase 1 (`docs/superpowers/specs/2026-11-13-travelapp-fase1-design.md`) y lo que el Resumen dejó para este plan (§5.5: días sin planes y próximo evento). Hoy y el modo sin conexión (§5.6) van en el Plan 3.

Las decisiones marcadas **(decisión mía)** no salieron del usuario. Son propuestas que se pueden corregir.

## Intención

Reemplazar la parte de calendario del Excel: una grilla semanal donde cada día dice en qué ciudad duermen y qué hacen (llegadas con hora, check-in y checkout, el parque del día, planes libres). El usuario y su pareja van a pasar unas 20 líneas de una vez, sobre todo desde la compu. Después lo van a consultar desde el celu.

Lo que hace que valga más que el Excel es que **lo que ya está en las reservas aparece solo**: no hay que copiar horarios de vuelos ni check-ins. A mano se escriben solo los planes propios.

## Metas

- Una pestaña **Días** con todos los días del viaje. Cada día lleva su ciudad, sus eventos automáticos y sus planes.
- **Cargar un plan es tan rápido como escribir en una celda:** el usuario escribe en el mismo día "10:00 Magic Kingdom", da Enter y el plan queda cargado. Esta forma la eligió el usuario.
- Los planes se pueden vincular a una reserva, se arrastran entre días, se reordenan dentro del día y también se mueven con "Mover a otro día".
- El Resumen suma **lo próximo** y los **días libres**.

## No metas

- La vista Hoy, el modo sin conexión, los links a Google Maps y el resaltado de "hoy" (Plan 3).
- Editar una reserva desde Días: tocar un evento lleva a la reserva.
- Planes que duran varios días, planes que se repiten, o arrastrar varios planes a la vez.
- Zonas horarias. Las horas son locales, como en el pasaje (§5.4 del spec).
- Exportar a Google Calendar (Fase 3).

## Anti-metas (sería un fracaso aunque funcione)

- **Que cargar las 20 líneas sea más lento que en el Excel.** Después de cada Enter, el campo queda vacío y con el foco puesto, sin esperar al servidor.
- **Que arrastrar en el celu rompa el scroll** de la lista de días.
- **Perder planes:** cuando cambian las fechas del viaje, se borra la reserva vinculada o falla el guardado.
- **Que un evento automático diga algo distinto de su reserva:** los eventos se calculan siempre desde las reservas y nunca se copian.
- **Que parezca una planilla** (dirección visual del brief y de DESIGN.md).

## Restricciones

- **Next 16.4.6:** antes de escribir código, leer `node_modules/next/dist/docs/` (lo pide AGENTS.md).
- **Estilos:** CSS plano en `app/talon.css` con los tokens existentes. No hay Tailwind.
- **Datos:**
  - **RLS por viaje:** solo los integrantes ven y editan los planes.
  - **Permisos de la tabla nueva:** las migraciones hacen `revoke all … from anon, authenticated` antes de los grants explícitos, como las tablas anteriores.
- **La base local tiene los datos de prueba de la pareja:**
  - La migración nueva se aplica con `supabase migration up`, nunca con `supabase db reset`.
  - Nunca correr `pnpm build` sin avisar: lo usa el server de la red local.
- **Librerías:** se prefiere una librería conocida antes que código propio para algo no trivial. Lo dijo el usuario: "prefiero una librería antes que reinventar la rueda".

## Enfoques considerados (para el arrastre)

| Enfoque | Qué es | Por qué sí / por qué no |
| --- | --- | --- |
| **A. React Aria drag and drop** | Cada día es una lista de React Aria (`GridList` con `useDragAndDrop`) y los planes pasan de una lista a otra, como su ejemplo de tablero kanban | **Elegido por el usuario.** Ya está instalado (`react-aria-components` 1.22), anda con mouse, táctil, teclado y lector de pantalla. Costo: los días se arman sobre un componente de lista con foco propio y hay que estilarlo. |
| B. Arrastre nativo del navegador | HTML5 drag and drop hecho a mano | Descartado: en el celu anda distinto en iPhone y en Android, y con teclado no anda. Habría que programar el indicador de dónde cae. |
| C. dnd-kit | Librería nueva de arrastre | Descartado: React Aria ya resuelve lo mismo y cubre la accesibilidad que pide DESIGN.md. |
| Sin arrastre | Solo "Mover a otro día" | Descartado: el spec pide arrastrar. Igual "Mover a otro día" queda como camino seguro en el celu y con teclado. |

## Cómo funciona

### Los días

- **Qué días se muestran:** uno por cada fecha del viaje, de `inicio` a `fin`, ambos incluidos.
- **Ciudad del día:** la del alojamiento reservado esa noche, suelto o incluido en un paquete. Si esa noche no hay alojamiento, va la de la noche anterior. Es la misma cuenta que ya hace el Resumen (`lib/resumen.ts`), así que se reutiliza.
- **Día sin ciudad** (no hay alojamiento esa noche ni la anterior): la banda va en gris neutro y en lugar de la ciudad dice "Sin alojamiento" **(decisión mía)**.
- **Color de cada ciudad:** el mismo que le da el Resumen, por orden de aparición (`--orl`, `--mia`, `--ciudad-3..5`).
- **Encabezado:** "4 al 18 de septiembre", y debajo "15 días: 8 en Orlando y 7 en Miami. La ciudad de cada día sale de dónde duermen esa noche." (texto de la maqueta).
- **Ancla de cada día:** `id` con la fecha, para que el Resumen pueda linkear a un día.
- **Ruta y pestaña:** `/viajes/[viajeId]/dias`. Las pestañas quedan Resumen, Días, Reservas y Pagos.

**Cómo se ve:** maqueta `docs/design/maquetas/dias.html` y el componente "Día" de DESIGN.md.
- **Celular:** lista de días. Cada día es un pase con banda de 6px del color de su ciudad, y la fecha va en una columna de 64px.
- **Tablet:** dos columnas.
- **Compu (≥1024px):** grilla de 7 columnas que arranca el lunes. El encabezado ocupa las columnas vacías antes del primer día, y cada día mide al menos 168px.
- **Día libre:** hueco punteado, sin sombra, con "Día libre" y "Agregá un plan".

### Eventos automáticos

Salen de las reservas con estado `reservada`. Las incluidas en un paquete heredan el estado del paquete. Las opciones y las descartadas no aparecen. El paquete en sí no genera eventos, pero sus incluidas sí.

| Tipo | Eventos |
| --- | --- |
| Transporte | Por cada tramo: "Salida a {destino}" a la hora de salida, el día de la salida, y "Llegada a {destino}" a la hora de llegada, el día de la llegada. Si no tiene tramos, se usan `inicio` y `fin` con el título de la reserva. |
| Alojamiento | "Check-in {título}" en `inicio` y "Checkout {título}" en `fin`. |
| Alquiler de auto | "Retiro del auto" en `inicio` y "Devolución del auto" en `fin`. Si hay lugar cargado, va en texto chico. |
| Excursión | "{título}" a la hora de encuentro (`inicio`). |
| Parque | Ninguno: las entradas tienen un período de validez, no un día fijo. |
| Paquete | Ninguno propio. |

Detalles **(decisiones mías)**:
- **Nombres de lugar:** en el destino de un tramo se saca lo que va entre paréntesis al final, así "Miami (MIA)" queda "Miami". DESIGN.md no quiere códigos de aeropuerto.
- **Escalas:** cuando una misma reserva tiene tramos seguidos y uno llega el mismo día en que sale el siguiente, se muestran como un solo viaje. Queda "08:10 Salida a Orlando · escala en Miami" y "19:45 Llegada a Orlando", en vez de cuatro renglones. Si la conexión es al día siguiente, son dos viajes.
- **Las 00:00 cuentan como "sin hora".** Los calendarios guardan 00:00 cuando no se escribió hora, así que esa hora se muestra sin número. El costo: un vuelo que de verdad sale a las 00:00 aparece sin hora.
- **Tocar un evento** lleva al detalle de su reserva. Una incluida lleva al detalle de la incluida.
- **Lo que se lee en voz alta:** cada evento lleva el texto oculto "(de una reserva)".

### Planes

- **Qué tiene un plan:** día, hora (opcional), título, lugar (opcional), notas (opcional), reserva vinculada (opcional) y su posición.
- **Fecha suelta:** un plan guarda su fecha, no un número de día. Así no depende de las fechas del viaje.

**Carga rápida (opción B, elegida por el usuario).**
- **Dónde está:** cada día tiene al pie un "Agregá un plan". En el celu y la tablet se ve en todos los días, con planes o sin ellos, y así se cierra el pendiente de DESIGN.md "Agregar plan en días con planes" **(decisión mía)**. En la compu aparece al pasar el mouse o con el foco, como en la maqueta.
- **Cómo se usa:** al tocarlo se vuelve un campo de texto. Enter guarda, y el campo queda vacío y con foco para el siguiente. Escape lo cierra y descarta lo escrito, porque es un gesto explícito. Salir del campo solo lo cierra si está vacío: si quedó texto sin Enter, el campo sigue abierto con ese texto, así no se pierde ni se guarda algo que nadie confirmó **(decisión mía)**.
- **La hora:** si el texto empieza con una hora, esa es la hora del plan y el resto es el título.
  - Se aceptan `H:MM` o `HH:MM` ("9:30", "10:00") y una hora seguida de `h` o `hs`, con o sin espacio ("10 h", "10hs").
  - Las horas van de 0 a 23 y los minutos de 0 a 59.
  - "2 parques" o "25:00 algo" no son hora: todo el texto queda como título **(decisión mía)**.
- **Respuesta inmediata:** el plan aparece en el día enseguida, sin esperar al servidor. Cada renglón enviado se sigue por separado, así se pueden cargar varios seguidos aunque el primero todavía no haya vuelto **(decisión mía)**.
- **Si un guardado falla:** ese renglón queda en el día, marcado "No se guardó" con su texto, y con dos botones: "Reintentá" y "Sacalo". No vuelve al campo, porque el campo ya puede tener el renglón siguiente **(decisión mía)**. Lo que se puede validar antes de mandar (título vacío o demasiado largo) se avisa en el mismo campo, sin enviarlo.

**Orden dentro del día.**
- **Con hora:** los planes con hora y los eventos con hora se ordenan por hora.
- **Plan sin hora:** queda donde se lo pone, por ejemplo "Viaje a Orlando" entre el checkout de las 10:00 y el check-in de las 15:00, como en la maqueta.
- **Plan sin hora recién cargado:** va al final del día.
- **Eventos sin hora:** van después de los que tienen hora.
- **Si cambia la hora de un evento:** el plan sin hora mantiene su lugar respecto de la hora que tenía al lado cuando lo pusieron. Si el checkout pasa de las 10:00 a las 12:00, "Viaje a Orlando" puede quedar antes del checkout, y se acepta **(decisión mía)**.
- **Plan con hora arrastrado dentro de su día:** no cambia de lugar, porque su lugar lo da la hora.
- **Plan con hora arrastrado a otro día:** cambia de día y mantiene su hora.

**Arrastrar (opción A).**
- **Qué se arrastra:** solo los planes. Los eventos automáticos no se mueven, pero sí sirven de referencia de dónde cae el plan.
- **Celu:** el arrastre no puede robarle el scroll a la lista.
- **Teclado y lector de pantalla:** se usa el arrastre accesible de React Aria.

**Hoja del plan.** Tocar un plan abre una hoja como la de pago (`components/HojaPago.tsx`). Tiene estos campos:
- **Título.**
- **Hora:** con un `TimeField` de React Aria, de 24 h, con el mismo estilo que los campos de fecha.
- **Día:** con `CampoFecha`, que abre en el mes del viaje. Este campo es el "Mover a otro día".
- **Lugar.**
- **Notas.**
- **De qué reserva es:** un select con todas las reservas en estado reservada: las sueltas, los paquetes y las incluidas en un paquete. Cada opción dice el título y qué es: "Hotel RIU (Alojamiento)", "Disney (Paquete)", o "3-Day Ticket (en Disney)" para una incluida. Primero van las que cubren ese día (empiezan ese día o antes y terminan ese día o después) y después el resto, por fecha **(decisión mía)**. El vínculo nunca se pone solo.

La hoja también tiene "Borrá el plan", que se puede deshacer con el `Aviso` de siempre.

**Planes vinculados.**
- **Cómo se ve:** el plan muestra en texto chico de qué reserva es, con la forma de la maqueta: "Magic Kingdom · entrada Disney, día 1". Cuál de estas formas lleva depende del tipo de la reserva **(decisión mía)**. Así funciona tanto si la entrada se cargó como reserva de tipo parque (suelta o dentro del paquete) como si quedó solo en el "qué incluye" del paquete y el plan se vinculó al paquete:
  - **Parque:** "· entrada {título}, día N".
  - **Paquete:** "· {título}, día N".
  - **Cualquier otro tipo:** "· {título}" ("Pileta · Hotel RIU"), sin día.
- **Cómo se cuenta el día:** N es el orden de esa fecha entre las fechas distintas que tienen planes vinculados a esa misma reserva. Dos planes del mismo día con la misma entrada (un park hopper) son el mismo día N. Si la reserva tiene planes vinculados en una sola fecha, no se muestra "día 1".
- **Qué pasa con la reserva:** si se borra, el plan queda sin vínculo, no se borra. Si deja de estar reservada, el vínculo se guarda pero no se muestra **(decisión mía)**.

### Fuera de las fechas del viaje (decisión mía)

Los planes cuyo día queda fuera del viaje (porque se cambiaron las fechas) y los eventos de reservas que caen fuera (un vuelo que sale la noche anterior) no se borran ni se esconden. Van al final, en un grupo "Fuera de las fechas del viaje", ordenados por fecha. Cada día de ese grupo es un pase sin banda de ciudad. Desde la hoja se pueden mover a un día del viaje.

### Resumen

- **Lo próximo:** el primer evento o plan desde hoy, contando la fecha y la hora. Ejemplo: "sáb 4 de sep, 08:10 · Salida a Orlando". Va junto a la cuenta regresiva y linkea al día. Cuando el viaje terminó, no aparece. Durante el viaje también se muestra, porque Hoy recién llega en el Plan 3.
- **Días libres:** en Huecos, junto a "Noches sin alojamiento". Es la tira punteada de DESIGN.md, por ejemplo "**15, 16 y 17 de sep** · Miami", con "3 días libres" a la derecha.
  - Se agrupan los días libres seguidos que tienen la misma ciudad.
  - Cada tira linkea al primer día de su grupo en Días.
  - Un día libre es un día sin planes ni eventos. Un día con solo un checkout no es libre.
  - Un día libre es información, no alerta (DESIGN.md).

## Pruebas

- **Unit:**
  - Armar los días a partir de viaje, reservas y planes: ciudad por día, eventos por tipo, escalas, las 00:00 sin hora, el orden mixto y el grupo fuera de fechas.
  - El parseo de la carga rápida.
  - Días libres y lo próximo.
- **pgTAP:**
  - Un integrante crea, edita y borra planes.
  - Alguien que no es integrante no ve ni toca nada.
  - Un plan no puede vincularse a una reserva de otro viaje.
  - anon no tiene acceso.
- **e2e:**
  - Cargar "10:00 Magic Kingdom" con Enter y que aparezca con su hora. Cargar el siguiente sin tocar nada más.
  - Mover un plan a otro día desde la hoja.
  - Arrastrar un plan a otro día con el teclado (el arrastre accesible de React Aria).
  - Vincular a una reserva y ver "· entrada …".
  - Borrar y deshacer.
  - El Resumen muestra los días libres y lo próximo.
- **Visual:** capturas a 390, 768 y 1280 de Días con el viaje de prueba, más el Resumen.

## Para quien lo construya

- **Arrastre:** leer la doc de drag and drop de React Aria antes de armar los días. Está en línea (`https://react-aria.adobe.com/dnd.md`, `GridList.md` y `examples/kanban.md`); en `node_modules` no viene.
  - **Eventos fijos:** en React Aria 1.22 un ítem deshabilitado tampoco se puede tocar ni enfocar, así que eso no sirve para los eventos. Lo que encontré: los eventos van en la lista sin botón de arrastre, y los datos que entregan al arrastrarse tienen un tipo que ninguna lista acepta, así que no se pueden soltar en ningún lado. Si aparece una forma mejor, gana esa y se anota. Lo que no se puede negociar es que solo se muevan los planes.
  - **Links:** un ítem de `GridList` no puede ser un `<a>`. Los eventos navegan con `href` en el ítem y `RouterProvider` de React Aria conectado al router de Next.
- **Reutilizar del Resumen:** la cuenta de ciudad por noche está metida adentro de `armarResumen` (`lib/resumen.ts`), que no la exporta y no usa la noche anterior. Los colores de ciudad están en `app/viajes/[viajeId]/page.tsx`. Hay que sacar las dos cosas a un módulo compartido para que Días y el Resumen digan siempre lo mismo.
  - **Celu:** comprobar a 390px, con emulación táctil, que la lista se puede scrollear sin arrastrar sin querer.
- **Lo que decidís vos:**
  - Nombres de tabla y columnas, la clave de orden de los planes sin hora, y los índices.
  - Cómo se arma la respuesta inmediata de la carga rápida (por ejemplo, `useOptimistic` de React 19).
  - El CSS de cada estado del arrastre (lo que se arrastra, dónde cae, lo que no se puede soltar), con los tokens y la regla de foco de DESIGN.md.
- **Sin deploy.** El server de la red local se reconstruye solo cuando el usuario lo pida.
