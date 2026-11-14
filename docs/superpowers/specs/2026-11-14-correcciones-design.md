# Correcciones antes del Plan 3

Fecha: 2026-11-14. Son correcciones que el usuario encontró al cargar el viaje real desde el iPhone. Van antes del Plan 3 (Hoy y sin conexión, `2026-11-14-hoy-sin-conexion-design.md`).

Las decisiones marcadas **(decisión mía)** no salieron del usuario. Son propuestas que se pueden corregir. Las respuestas del usuario se citan como tales.

## Intención

Cargar el viaje real tiene que ser más fácil que el Excel. Hoy no lo es por cinco problemas:
- **En el iPhone no se puede cargar una hora.** Por eso los vuelos y los alojamientos quedan "sin hora", y "Lo próximo" muestra el check-in en lugar del vuelo.
- **Una reserva no se puede cargar completa de una vez.** Lo que ya está pago, la fecha límite, un cobro automático o un pago en el hotel se agregan después, en otra pantalla, y hay que descubrir dónde.
- **El transporte se carga como una lista genérica de tramos.** El usuario piensa en otros términos: ida, o ida y vuelta.
- **La plata tiene casos que no entran:**
  - el pago que se cobra solo en una fecha;
  - el extra que se paga aparte (el equipaje);
  - la excursión que todavía no tiene precio;
  - los gastos del día durante el viaje (Top Golf, The Cheesecake Factory).
- **Algunos textos suenan raros** ("Sacá") o esconden información (la lista de pagos crece sin límite).

## Metas

1. Fecha y hora se cargan en campos separados en todos los formularios, y la hora anda en el iPhone.
2. Si no hay hora, en un mismo día el vuelo va antes que el check-in, tanto en "Lo próximo" como en Días.
3. El transporte se carga como "Solo ida" o "Ida y vuelta".
4. Al crear una reserva se elige cómo se paga:
   - lo pago yo, con la fecha límite;
   - ya está pago, con la fecha del pago;
   - se cobra solo, con la fecha del cobro;
   - se paga en el alojamiento.
5. "Todavía no tiene precio" se puede marcar en cualquier reserva.
6. Un pago puede decir qué se pagó. Si es un extra, suma al total de la compra.
7. Cada compra muestra el último pago y "Ver los N anteriores".
8. "Sacá" y "Sacalo" pasan a "Borrá" y "Borralo". "Sacá del viaje" pasa a "Eliminá del viaje".
9. Pagos suma una sección "Gastos del viaje" para los gastos del día, con su propio total.

## No metas

- Hoy y el modo sin conexión (Plan 3).
- Dividir gastos entre integrantes (Fase 2).
- Foto del ticket en un gasto del día (Fase 2).
- Convertir monedas.
- Cuotas con varios cobros automáticos armadas de una vez. Cada cobro programado se carga como un pago, uno por uno.
- Anotar un gasto del día desde Hoy. Queda para cuando exista Hoy.

## Anti-metas

- **Que cargar una reserva sea más lento que antes.** Lo nuevo aparece solo cuando hace falta: la vuelta, al elegir "Ida y vuelta"; la fecha del pago, al elegir "Ya está pago".
- **Que los totales mientan:**
  - un cobro programado no cuenta como pagado antes de su fecha;
  - un extra no se pierde del total;
  - los gastos del día no se mezclan con lo que falta pagar de las compras.
- **Que un dato guardado cambie de significado.** Las reservas que ya están cargadas se siguen viendo y editando igual. Los tramos guardados se leen como ida y vuelta.
- **Perder datos de la base local.** Las migraciones se aplican con `supabase migration up` y nunca con `supabase db reset`.

## Respuestas del usuario

- **Cobro programado:** "Lo da por pagado". El día del cobro pasa solo a pagado y dice "Se cobró solo el 22 de ago". Si el cobro falló, se edita a mano.
- **Extra (equipaje):** "Sí, suma al total". El vuelo pasa de USD 3.200 a USD 3.300, y el desglose lo dice.
- **Gastos del día:** "Van aparte". Tienen su propia sección y su propio total por moneda, sin mezclarse con lo que falta pagar.
- Separar fecha y hora, transporte de ida o de ida y vuelta, "ya está pago" con su fecha, la fecha límite al crear la reserva, el pago en el alojamiento, "todavía no tiene precio", el concepto de un pago, mostrar solo el último pago y "Borrá" en lugar de "Sacá" salieron del pedido del usuario.

## Restricciones

- **Next 16.4.6:** antes de escribir código, leer la guía que corresponda en `node_modules/next/dist/docs/` (lo pide AGENTS.md).
- **Base local:** tiene el viaje real de la pareja.
  - Migraciones nuevas con `supabase migration up`, nunca con `db reset`.
  - Se escriben a mano. Nunca `db diff -f`.
  - Cada tabla nueva lleva `revoke all … from anon, authenticated` antes de los grants, como las anteriores.
- **`pnpm build` reescribe lo que sirve el server de la red local.** Avisar antes.
- **Estilos:** CSS plano en `app/talon.css`, con los tokens de DESIGN.md. Las pantallas siguen DESIGN.md, y cada cambio de UI pasa por la skill de diseño (`impeccable`), como pidió el usuario.
- **Librerías:** se prefiere una conocida antes que código propio.

## Cómo funciona

### 1. La hora en el iPhone (error)

**Causa:**
- En iOS, React Aria les cambia el rol a los segmentos de fecha y hora: pasan de `spinbutton` a `textbox` (`useDateSegment.mjs`, "spinbuttons cannot be focused with VoiceOver on iOS").
- `components/Fecha.tsx` usa `[role=spinbutton]` para saber si el toque cayó en un segmento. En el iPhone nunca coincide, así que cualquier toque abre el calendario, y el calendario no tiene hora.
- El mismo selector está en `alSalir` (Fecha.tsx) y en `CampoHora` (Hora.tsx). Por eso el arreglo de "lo que se ve es lo que se manda" no anda en el iPhone. Además, en iOS `aria-valuenow` es null, así que leer el valor de ahí también falla.

**Arreglo:**
- Identificar los segmentos por algo que no dependa del rol, como `data-type`.
- Leer su valor sin `aria-valuenow`.
- Un test e2e confirma que tocar el segmento de la hora deja escribirla y no abre el calendario. Para que pruebe de verdad el caso del iPhone:
  - Necesita un proyecto WebKit en `playwright.config.ts`, que hoy solo tiene Chromium. Hay que bajar WebKit una vez.
  - Necesita un script de inicio que ponga `navigator.platform = 'iPhone'`. React Aria decide si es iOS mirando `navigator.platform`, y la emulación de Playwright no lo cambia: sin el script, el test pasaría por el camino de escritorio.

### 2. Fecha y hora en campos separados

- **Rangos** (alojamiento, paquete, alquiler de auto y excursión):
  - El campo de rango pasa a ser solo de fechas.
  - Debajo van dos campos de hora (`CampoHora`, 24 h, con la caja de las fechas), lado a lado desde 480px:

    | Tipo | Fechas | Horas |
    | --- | --- | --- |
    | Alojamiento | Check-in · Checkout | Hora de check-in (opcional) · Hora de checkout (opcional) |
    | Alquiler de auto | Retiro · Devolución | Hora de retiro (opcional) · Hora de devolución (opcional) |
    | Excursión | Encuentro · Hasta | Hora de encuentro (opcional) · Hora de fin (opcional) |
    | Paquete | Empieza · Termina | Sin horas **(decisión mía: las horas van en sus partes)** |
    | Parque | Válida desde · Válida hasta | Sin horas, como ahora |

- **Cómo se guarda:** igual que ahora. `inicio` y `fin` juntan la fecha y la hora, y la hora vacía se guarda como 00:00, que la app ya lee como "sin hora".
- **Un rango del mismo día con una sola hora:**
  - **El problema:** una excursión con hora de encuentro y sin hora de fin, o un vuelo que llega el mismo día sin hora de llegada, dejan `fin` (00:00) antes que `inicio`. Hoy eso lo rechazan `leerReserva` (`lib/reservas/leer.ts`) y el check `fin >= inicio` de la base.
  - **El arreglo:** cuando a uno de los dos le falta la hora, se comparan solo las fechas. Cambia en `leerReserva` y en una migración que reescribe el check. Es el único cambio de esquema de esta parte.
- **Al editar:** una reserva guardada muestra la hora en su campo. Las 00:00 se ven vacías.
- **Las partes de un paquete** (las filas de "Qué incluye" al crearlo) quedan solo con fechas. Si una parte necesita hora, se le carga editándola **(decisión mía)**.

### 3. Lo próximo y el orden sin hora

Un evento sin hora se ubica según lo que suele pasar en un día de viaje **(decisión mía)**:
- **El checkout y la devolución del auto van al principio del día**, antes de los eventos con hora. Primero se deja el hotel y después se sale.
- **El check-in y el retiro del auto van al final**, después de los eventos con hora. Primero se llega y después se entra al hotel.
- **La salida, la llegada y la excursión sin hora** van después de los que tienen hora, como ahora.
- **Si dos eventos sin hora quedan juntos,** el orden es checkout, devolución del auto, salida, llegada, retiro del auto, excursión y check-in.

Vale para Días (`eventosDe` / `armarDias`) y para "Lo próximo", que sale de los mismos días. Entre eventos con hora manda la hora, como ahora. Los planes sin hora siguen el `orden` que ya tienen respecto de los eventos que tienen al lado.

### 4. Transporte: solo ida o ida y vuelta

El bloque "Cuándo" del transporte pasa a ser así:
- **Chips "Solo ida" / "Ida y vuelta"**, con la misma forma que "Es una opción / Ya está reservada". El usuario pidió un checkbox, pero los chips son el control de DESIGN.md para elegir uno de dos **(decisión mía)**. Arranca en "Solo ida".
- **Ida:**
  - "Sale de" y "Llega a", lado a lado.
  - Salida: día y hora.
  - Llegada: día y hora (opcional). El día se completa solo con el de la salida y se puede cambiar, para un vuelo que llega al día siguiente.
  - "Número de vuelo o servicio (opcional)".
- **Vuelta** (solo con "Ida y vuelta"): los mismos campos. "Sale de" y "Llega a" vienen completos con los de la ida al revés, y se pueden cambiar.
- **Lo básico del transporte:**
  - "Medio".
  - "Empresa", que es `proveedor` con otro rótulo para este tipo (aerolínea, línea de micro, naviera…).
  - "Código de reserva".
  - El nombre sigue saliendo de los tramos si se deja vacío.
- **Escalas:** siguen en "Más datos", como texto.

**Cómo se guarda:** en `detalles.tramos`, como ahora. La ida es el tramo 1 y la vuelta, el tramo 2. Además, `detalles.ida_y_vuelta: true` marca la vuelta, porque con los tramos solos no se distingue de una conexión. Las lecturas que dependen de esto:
- **Días** (`armar.ts`): hoy une un tramo al anterior si sale el día en que el otro llegó (una escala). La vuelta nunca se une a la ida, así que un ida y vuelta en el día (un ferry, un micro) aparece como dos viajes.
- **El nombre automático:** para un ida y vuelta es "Buenos Aires ⇄ Miami", no "Buenos Aires → Buenos Aires".
- **La tabla de comparación:** en un ida y vuelta, "Llegada" es la llegada de la ida, no la vuelta a casa.

**Reservas que ya están cargadas:**
- Con un tramo, se abren como "Solo ida".
- Con dos tramos, se abren como "Ida y vuelta" si el segundo sale de donde llegó el primero, vuelve a donde salió el primero y no es una escala según la regla de Días. Al guardarlas se marcan.
- Con dos tramos que forman una conexión, o con más de dos (hay datos de prueba así), el formulario muestra la lista de tramos de siempre, para no perder ninguno **(decisión mía)**.

### 5. La plata al crear una reserva

El bloque "Plata" del formulario (solo en reservas que no están incluidas en un paquete):

- **Precio y moneda**, como ahora.
- **"Todavía no tiene precio"** (casilla). Al marcarla, Precio y Moneda se esconden.
  - Sirve para cualquier tipo y cualquier estado: una excursión o un Express Pass que todavía no se puede cotizar.
- **"Cómo se paga"**, con chips. Aparece solo con precio y estado "Ya está reservada". Una opción no se paga.
  - **Lo pago yo** (arranca elegido): debajo va "Fecha límite de pago (opcional)". Así la fecha límite se carga al crear la reserva.
  - **Ya está pago:** debajo van "Fecha del pago", que arranca en hoy, y "Quién pagó", con los chips de integrantes de la hoja de pago. Se guarda un pago por el total.
  - **Se cobra solo:** debajo va "Fecha del cobro". Se guarda un pago programado por el total en esa fecha (ver §6). Un cobro parcial, como el Airbnb que cobra la mitad ahora y la otra mitad después, se carga desde la hoja de pago.
  - **Se paga en el alojamiento:** solo para alojamiento. No pide fecha, porque se paga al llegar (ver §6).

**Cómo se guarda:**
- El trigger `reserva_cambio` ya crea el gasto al insertar una reserva reservada con precio.
- Lo que se elige en "Cómo se paga" completa ese gasto (fecha límite, pago en el alojamiento) y, si corresponde, crea el pago.
- Tiene que ser todo o nada. Si falla una parte, no puede quedar la reserva sin su pago. Quien construye elige cómo: una función de la base o la acción con compensación.

**Dónde aparece "Cómo se paga"** (respuesta del usuario: "en los tres casos"):
- **Al crear una reserva.**
- **Al reservar una opción con "Reservá"** (desde Por decidir, la tabla de comparación o el detalle), si tiene precio:
  - "Reservá" abre una hoja corta con "Cómo se paga" y el botón sólido "Reservá".
  - Sin precio, reserva con un toque, como ahora.
  - Con JavaScript apagado, el formulario de siempre reserva con "Lo pago yo" y sin fecha límite.
- **Al editar una reserva reservada que todavía no tiene gasto** (por ejemplo, la que estaba "Todavía sin precio" y ahora tiene precio): aparece debajo del precio.

En los tres casos, lo que se elige se guarda todo junto con el cambio de estado o de precio, y es todo o nada.

**Al editar una reserva que ya tiene gasto,** "Cómo se paga" no aparece: su plata vive en Pagos, como ahora ("El monto vive en Pagos").

**Lo que se ve en otras pantallas:**
- **"Sin fecha límite cargada"** (Pagos y el detalle) pasa a ser un enlace en línea: "Agregá la fecha límite". El usuario no descubría que se podía cargar.
- **Una reserva sin precio por esta razón dice "Todavía sin precio"**, en lugar de "Sin costo cargado · Agregá el costo". Lleva la misma forma punteada y es información, no un aviso.
  - En la tabla de comparación, "Precio total" también dice "Todavía sin precio".
  - La nota de los totales los separa: "No incluye 2 reservas que todavía no tienen precio." **(decisión mía)**.

### 6. Pagos: programados, en el alojamiento, con concepto y extras

**Pago programado** (un cobro automático):
- **Es un pago con una marca propia** (una columna booleana en `pagos`). Con la marca, el historial puede decir "Se cobró solo" después de la fecha. Además, un pago viejo con fecha futura no cambia de significado.
- **En la hoja de pago:** con una fecha futura aparece la casilla "Se cobra solo en esa fecha". Marcada, la hoja dice en vivo "Queda programado: cuenta como pagado el dom 22 de ago."
- **Antes de su fecha,** no cuenta como pagado. El talón sigue diciendo lo que falta, y la compra dice "Se cobra solo el dom 22 de ago: USD 594,75".
- **Desde su fecha,** cuenta como pagado sin que nadie haga nada (respuesta del usuario). En el historial dice "Se cobró solo el 22 de ago".
- **"Hoy"** es el de la app (`hoyISO`).
- **Toda la cuenta de saldos lo tiene en cuenta:** `pagadoDe` (`lib/plata.ts`), `armarPagos` y el talón de la lista de Reservas (`reservas/page.tsx`), que hoy calcula su saldo por su lado. Lo mismo vale para los extras. Las cuentas van en código compartido.
- **Sin tira ámbar:** si lo que falta está cubierto por cobros programados, la compra no aparece en la tira "Vence", porque no hay nada que hacer. Lo dice en una frase normal: "Próximo cobro automático: Sunny Isles Beach, USD 594,75 el dom 22 de ago." **(decisión mía)**.

**Se paga en el alojamiento:**
- Es una marca en el gasto.
- Su fecha límite es el día del check-in de la reserva. Se calcula al leer, así que, si cambia el check-in, cambia también la fecha límite.
- Se dice "Se paga en el alojamiento, al llegar el sáb 4 de sep".
- A 30 días o menos entra en la tira "Vence", igual que cualquier fecha límite.
- Se puede marcar o desmarcar al editar el gasto en Pagos **(decisión mía)**.

**Concepto y extra:**
- **La hoja de pago suma "Qué pagás (opcional)"**, con el ejemplo "Equipaje, seña, segunda cuota…".
- **Debajo va la casilla "Es un extra: suma al total de la compra".** Un extra va en la moneda de la compra, para no convertir nada **(decisión mía)**.
- **El total de una compra** es el del gasto más sus extras. El talón, los totales y "lo que falta" usan ese total.
- **El desglose:** la compra dice "USD 3.200,00 + Equipaje USD 100,00", y el pago en el historial dice "USD 100,00 · Equipaje (extra)". Un pago con concepto y sin extra muestra el concepto al lado del monto.

**La lista de pagos de cada compra:**
- Arriba van los cobros programados todavía futuros, cada uno en una fila punteada con "Se cobra solo el …".
- Después, el último pago hecho.
- Si hay más, un botón de texto "Ver los N pagos anteriores" (`aria-expanded`) los despliega ahí mismo, del más nuevo al más viejo.
- El pago recién cargado se sigue resaltando, como ahora.

### 7. Textos

| Dónde | Antes | Después |
| --- | --- | --- |
| Días, renglón que no se guardó | Sacalo | Borralo |
| Filas (tramos, partes de paquete) | Sacá (`Sacá el tramo N`) | Borrá (`Borrá el tramo N`) |
| Integrantes | Sacá del viaje / ¿Sacamos a X del viaje? | Eliminá del viaje / ¿Eliminamos a X del viaje? |

DESIGN.md y los e2e que nombran esos textos se actualizan.

### 8. Gastos del viaje (gastos del día)

**Dónde:** en Pagos, una sección nueva **GASTOS DEL VIAJE**, debajo de las compras. Las pestañas siguen siendo cuatro (DESIGN.md).

**Cargar uno:**
- El botón "Anotá un gasto" abre una hoja como la de pago, con estos campos:
  - "Qué fue" ("Top Golf").
  - "Monto" y moneda. Arranca en la moneda del viaje.
  - "Día". Arranca en hoy si hoy está dentro del viaje y, si no, vacío.
  - "Quién pagó", con los chips de integrantes.
  - "Categoría (opcional)", con chips: Comida, Salidas, Compras, Transporte y Otros **(decisión mía)**.
- Guardar avisa con la cinta y Deshacer, igual que un pago.

**La lista:**
- Va agrupada por día, del más nuevo al más viejo, y cada día es un pase.
- Cada renglón dice "Top Golf · USD 120,00 · Vos" y abre la misma hoja para editarlo o borrarlo ("Borrá el gasto", con Deshacer).
- Sin talón: ya está pagado y no le falta nada (DESIGN.md: el talón es para lo que falta pagar) **(decisión mía)**.

**El total:**
- Se calcula por moneda y va al pie: "Gastaron USD 480,00 en el viaje". No entra en "Les falta pagar" ni en el talón del total (respuesta del usuario).
- Con categorías, debajo va una frase: "Comida USD 210,00 · Salidas USD 190,00 · Otros USD 80,00" **(decisión mía)**.

**Sin gastos:** un hueco punteado que dice "Todavía no anotaron gastos del viaje." y "Anotá un gasto".

**Datos:**
- Es una tabla nueva, separada de `gastos`, que son las compras con pagos y saldo.
- Columnas: viaje, día, concepto, monto, moneda, quién pagó, categoría opcional y creado en.
- Tiene RLS por viaje, como las demás **(decisión mía; los nombres los elige quien construye)**.

## Pruebas

- **Unit:**
  - El orden sin hora (§3).
  - Leer y armar ida y vuelta desde tramos y hacia tramos.
  - Juntar fecha y hora.
  - El saldo con cobros programados antes y después de su fecha.
  - El total con extras.
  - Que un cobro programado que cubre lo que falta no entre en "Vence".
  - La fecha límite de "se paga en el alojamiento".
  - Los totales de los gastos del viaje por moneda y por categoría.
  - Leer cada formulario nuevo.
- **pgTAP:**
  - Las columnas nuevas y sus checks: un extra en otra moneda no entra; "todavía no tiene precio" no convive con un precio.
  - La tabla de gastos del viaje con RLS: un integrante crea, edita y borra; alguien que no es integrante no ve nada; anon no tiene acceso.
- **e2e:**
  - Cargar la hora tocando el segmento en WebKit con emulación de iPhone.
  - Alojamiento con horas de check-in y de checkout.
  - Vuelo de ida y vuelta.
  - "Ya está pago", que deja la compra paga.
  - "Se cobra solo" con una fecha futura, que queda programado.
  - Fecha límite al crear.
  - "Reservá" en una opción con precio abre la hoja de "Cómo se paga". Una opción sin precio reserva con un toque.
  - "Todavía no tiene precio": al cargar el precio después, aparece "Cómo se paga".
  - Un pago extra con concepto, que suma al total.
  - "Ver los N pagos anteriores".
  - Anotar, editar y borrar un gasto del viaje.
  - Los textos nuevos.
- **Visual:**
  - Capturas a 390, 768 y 1280px del formulario de alojamiento y de transporte, de la hoja de pago y de Pagos con gastos del viaje.
  - Revisión con la skill de diseño (`impeccable`) antes de cerrar.

## Para quien lo construya

- **Antes de cada cambio de pantalla:** leer DESIGN.md y el piso de calidad de la skill de diseño (`impeccable`, `reference/craft-floor.md`).
- **Al terminar:** actualizar DESIGN.md:
  - el campo de fecha y hora;
  - la hoja de pago;
  - la lista de pagos;
  - los gastos del viaje;
  - los textos.
- **Lo que decidís vos:**
  - Los nombres de las columnas y de la tabla nueva.
  - Cómo se hace todo-o-nada al crear una reserva con su pago.
  - Cómo se despliegan los pagos anteriores.
  - El CSS de cada pieza nueva, con los tokens de DESIGN.md.
- **Datos reales:** después de este plan, los vuelos y el Airbnb del viaje real siguen sin hora, porque nunca se cargaron. Hay que avisarle al usuario para que los complete. No se inventan.
- **Sin deploy.** El server de la red local se reconstruye al final, avisando antes.
