# Pasada de escritorio: correcciones, Extras y dos pantallas nuevas

Fecha: 2026-11-15. Son lo que el usuario encontró al probar la app publicada (https://talon-sigma.vercel.app) en la compu. Las capturas son de esa prueba, con el viaje "Miami + Orlando 27'" y la cuenta de Chiari.

Las decisiones marcadas **(decisión mía)** no salieron del usuario. Son propuestas que se pueden corregir. Lo demás lo aprobó el usuario en la conversación del 2026-11-15.

## Intención

La app ya está publicada y la pareja empieza a cargar el viaje real desde la compu. En esa prueba aparecieron tres cosas:
- **Detalles que se ven rotos o raros:** botones pegados a su rótulo, rangos de fechas desparejos, un calendario que vacía la hoja de pago, un "Borrá" que se sale de la tarjeta y un rótulo que no se entiende.
- **Cosas del viaje que no entran:** lo que reservaron y no es vuelo, hotel, auto, parque ni excursión (el seguro de viaje, el alquiler de un cochecito de bebé), algo por pagar que todavía no tiene precio y, dentro de un paquete, la hora del check-in de un hotel, los tramos de un vuelo y lo que no es de los tipos de siempre.
- **Dos pantallas que no invitan a hacer nada:** Mis viajes cuando no hay viajes, e Integrantes.

## Metas

1. Los rótulos se entienden y los controles tienen el mismo aire en todos los formularios.
2. Desde y Hasta miden lo mismo en todos los rangos.
3. El calendario se abre bien dentro de cualquier hoja, en la compu y en el celu.
4. "Borrá" pasa a "Eliminá" en toda la app.
5. "Ajustes" pasa a ser una tuerca.
6. Lo incluido en un paquete tiene un orden fijo y cada parte lleva las fechas, las horas y los tramos de su tipo. Un extra también puede ser una parte.
7. Un tipo de reserva nuevo, **Extra**, para lo que no entra en los demás.
8. "Agregá algo por pagar" acepta algo que todavía no tiene precio.
9. Mis viajes sin viajes y la pantalla de Integrantes se rehacen con las opciones que eligió el usuario.

## No metas

- Que un extra aparezca en Días o en Hoy.
- Pasar a Extra lo que ya se cargó como "algo por pagar". Queda como está.
- La importación de reservas con IA (sigue postergada).

## Anti-metas

- **Que los totales mientan.** Algo sin precio no suma a lo que falta pagar ni a "Total cargado", y la nota de los totales lo dice.
- **Que un dato guardado cambie de significado.** Las reservas, los gastos y los pagos que ya están cargados se ven y se editan igual.
- **Que las pantallas nuevas pierdan algo que hoy se puede hacer.** Integrantes sigue permitiendo copiar el link, generar uno nuevo, eliminar a alguien y cambiar el nombre en el viaje. Mis viajes sigue permitiendo cambiar el nombre y salir de la cuenta.
- **Perder datos.** En la base local hay datos reales y en la nube, el viaje que están cargando. Ver Restricciones.

## Respuestas del usuario

- Las correcciones 1 a 9 de la conversación: "Ok" a cada una, con la propuesta que se le hizo (están en §1 a §9).
- **Voucher con nombre largo:** se parte en renglones. "Si no, también podemos cortar el texto y agregar '…'".
- **"Eliminá"**, con voseo: "Me parece bien".
- **Extras:** eligió la opción B: "Extra" es un tipo de reserva y "Agregá algo por pagar" sigue existiendo aparte, con "todavía no sé el precio".
- **Paquetes:** "Un extra sí puede ir dentro de un paquete. Un seguro de viaje puedo sacarlo con el paquete, los Express Pass también, un restaurante, cualquier cosa puede estar en un paquete." Y "un transporte dentro de un paquete sí lleva horas y tramos" (§9 y §10).
- **Lo que no tiene precio, en Pagos:** la opción A. Un desplegable nuevo, "Todavía sin precio", que junta los gastos y las reservas sin precio (§11).
- **Mis viajes sin viajes:** la opción A, "Pase de bienvenida".
- **Integrantes:** la opción B, "Pase de invitación".
- Las maquetas que eligió están en el Artifact https://claude.ai/artifact/Nhgwydv7X8WbaTXaPraUT2 (`Main.dc.html` y `MisViajesCompu.dc.html` para Mis viajes; `IntegrantesB.dc.html` e `IntegrantesCompu.dc.html` para Integrantes). Si algo de este documento choca con la maqueta, manda el documento.

## Restricciones

- **Next 16.4.6:** antes de escribir código, leer la guía que corresponda en `node_modules/next/dist/docs/` (lo pide AGENTS.md).
- **La app está publicada.** Cada push a `main` publica en Vercel. Antes de pushear:
  - los tests en verde;
  - las migraciones nuevas aplicadas en la nube con `supabase db push`. El código nuevo usa el tipo `extra` y los gastos sin precio: si llega antes que la migración, se rompe.
  - Antes de un comando contra la nube, `supabase orgs list` tiene que mostrar "Talón". Nunca `db reset` ni `supabase test db` contra la nube.
  - En la nube está el viaje "Prueba e2e". No borrarlo.
- **Base local:** migraciones con `supabase migration up`, nunca `db reset`. Se escriben a mano, nunca `db diff -f`.
- **Estilos:** CSS plano en `app/talon.css`, con los tokens de DESIGN.md. Cada cambio de pantalla pasa por la skill de diseño (`impeccable`) y su piso de calidad (`reference/craft-floor.md`).
- **Librerías:** se prefiere una conocida antes que código propio.

## Enfoques

- **Extras.** Se pensaron dos caminos:
  - **A:** "Extra" como tipo de reserva, y "Agregá algo por pagar" pasa a crear un extra. Un solo camino, pero cambia una pantalla que ya se usa.
  - **B (elegida):** "Extra" como tipo de reserva, y "algo por pagar" sigue aparte, con "Todavía no tiene precio". Hay dos caminos para algo como el seguro, pero cada uno sirve para algo distinto. El extra tiene estado, vouchers y "Ya está pago", y aparece en Reservas. "Algo por pagar" vive solo en Pagos.
- **Mis viajes sin viajes.** Hubo tres opciones:
  - **A (elegida):** un pase de bienvenida como el del login, con los pasos.
  - **B:** un hueco punteado donde va a ir el primer viaje.
  - **C:** un pasaje de ejemplo con el talón.
- **Integrantes.** Hubo tres opciones:
  - **A:** la lista con un "lugar libre" punteado para invitar.
  - **B (elegida):** un pase de invitación como el del login, y la lista aparte.
  - **C:** las mismas secciones de hoy, ordenadas.
- **Calendario en la hoja.** No hay enfoques para elegir: se busca la causa (`superpowers:systematic-debugging`) y se arregla en `components/Fecha.tsx`, que comparten todas las hojas.

## Cómo funciona

### 1. Rótulo del nombre en un transporte

- **Antes:** "Nombre (opcional: sale de los tramos)".
- **Después:** "Nombre (opcional)", con una ayuda debajo, en tinta suave de 15px, atada al campo con `aria-describedby`: "Si lo dejás vacío, se arma con el recorrido: Buenos Aires → Miami."
- Está en `FormularioReserva.tsx`. El e2e `pagos.spec.ts` lo busca por el rótulo.

### 2. El aire entre un rótulo y sus chips

- **Causa:** los grupos de chips son un `fieldset.field` con su `legend`. El `legend` no es un hijo más de la grilla, así que el `gap: 6px` de `.field` no lo separa de los chips. Además, `.field > legend` tiene `margin-bottom: 0`.
- **Arreglo:** que el `legend` quede a 6px de lo que tiene abajo, como el rótulo de un campo. Se hace en un solo lugar de `talon.css`.
- **Dónde se ve:** "Estado", "Tipo de viaje", "Cómo se paga", "Pagó" (en la hoja de pago y en "Ya está pago") y "Categoría (opcional)".
- **Junto a una fecha:** cuando los chips "Pagó" van al lado de un campo de fecha, los dos rótulos quedan a la misma altura.

### 3. Desde y Hasta, mitad y mitad

- **Desde 768px**, el rango (`.rango`) pasa a dos mitades iguales. Hoy el primer extremo mide lo que su texto y el segundo ocupa el resto.
- **El botón del calendario** queda dentro de la mitad de Hasta.
- **El filete del medio** cae en el centro de la caja. Así queda alineado con el espacio entre los dos campos de hora de abajo.
- **En el celu** no cambia: son dos renglones.
- Vale para todos los rangos: reservas, partes de un paquete, tramos de la lista y crear o editar un viaje.

### 4. El nombre largo de un voucher

- El nombre se parte en renglones, ocupando el ancho que deja "Eliminá".
- "Eliminá" queda entero, dentro de la tarjeta, alineado con el primer renglón.
- Si partido no queda bien, se corta en un renglón con "…" (lo aceptó el usuario). El nombre completo sigue en la página del adjunto.
- Hay que verlo en el navegador, con el nombre de la captura ("Reserva de viaje 04 septiembre para LEANDRO MARTIN GIANDO BAGNARELLI.pdf"), a 390, 768 y 1280px.
- Un error al eliminar no puede desarmar la fila.

### 5. "Borrá" pasa a "Eliminá"

Cambia todo texto que se le muestra al usuario con "borrar". Los nombres internos (`borrarPago`, `BorrarAdjunto`) no cambian.

| Antes | Después |
| --- | --- |
| Borrá (voucher), Borrá el pago, Borrá el gasto, Borrá el plan, Borrá la reserva, Borrá el viaje, Borrá el tramo N, Borrá la parte N | Eliminá, Eliminá el pago, Eliminá el gasto, … |
| Borralo (renglón de Días que no se guardó) | Eliminalo |
| Borrando… | Eliminando… |
| ¿Borrás {reserva}? | ¿Eliminás {reserva}? |
| ¿Borramos {viaje}? Se borran sus reservas, gastos y pagos. | ¿Eliminamos {viaje}? Se eliminan sus reservas, gastos y pagos. |
| También se borran las N reservas incluidas. / Su plan en Días no se borra. | También se eliminan… / …no se elimina. |
| Pago borrado de…, Gasto borrado:…, Plan borrado:… | Pago eliminado de…, Gasto eliminado:…, Plan eliminado:… |
| No pudimos borrar… / Borralos primero si querés borrar el gasto. | No pudimos eliminar… / Eliminalos primero si querés eliminar el gasto. |
| Puede que lo hayan borrado (páginas de no encontrado) | Puede que lo hayan eliminado |

También cambian los `aria-label` ("Borrá {nombre}", "Borrá el tramo 2"), las dos reglas de DESIGN.md ("Do decí Borrá…", "Don't escribas Sacá") y los e2e que nombran esos textos.

### 6. La tuerca

- En la barra, el link de texto "Ajustes" pasa a ser una tuerca de 44px, del color de la tinta suave, que pasa a tinta en hover.
- **Nombre accesible:** "Ajustes del viaje". En la compu muestra ese mismo texto como tooltip.
- **El ícono:** una tuerca dibujada en SVG en línea, con el trazo de los demás íconos (`.ico`, 1,8). La de las maquetas sale del ícono `settings` de Lucide.
- **Dónde va:** en el celu, a la derecha del nombre del viaje. En la compu, después del nombre y antes de las pestañas, como ahora.
- Sigue siendo `.solo-red`.

### 7. El calendario dentro de una hoja (error)

- **Lo que pasa:** en la compu, al tocar la fecha de la hoja de pago, el contenido de la hoja desaparece y el calendario aparece corrido abajo a la derecha (capturas 9 y 10).
- **Lo que se sabe:**
  - `CampoFecha` monta el calendario dentro del `<dialog>` (`UNSTABLE_portalContainer`, con la hoja como `boundaryElement`).
  - `traer` lo trae a la vista con `scrollIntoView`.
  - La posición parece calcularse como si el calendario estuviera en la página. En la compu la hoja está centrada, así que el calendario cae fuera de su lugar, la hoja se desplaza para mostrarlo y el contenido se va de la vista.
  - Es una hipótesis: la causa se confirma depurando, antes de tocar nada.
- **Dónde más:** en todas las hojas con un campo de fecha. La de pago, la del gasto del día, la del plan y la de "Reservá" (con "Ya está pago" o "Se cobra solo").
- **Listo cuando**, en 390 y en 1280px:
  - el calendario abre pegado a su campo;
  - el campo y el calendario se ven enteros;
  - el resto de la hoja no se desplaza más de lo necesario.
- Un e2e a 1280px lo prueba en la hoja de pago.

### 8. El orden de lo incluido en un paquete

- **Hoy:** van por `inicio` y, si empatan, por título. Por eso "Disney's Art of Animation Resort" va antes que "Disneyworld", pero "2-Day Park-to-Park Ticket" va antes que "Universal Endless Summer Resort".
- **Después:** por el **día** de inicio, sin mirar la hora (con §9, un check-in a las 16:00 no puede quedar después de una entrada sin hora del mismo día). En el mismo día, por tipo, en el orden de las secciones de Reservas: transporte, alojamiento, alquiler de auto, parque, excursión y extra. Si todavía empatan, por título. Un extra sin fechas va al final.
- **Dónde:** la lista de Reservas (`agruparReservas`), la ficha del paquete y "Qué incluye" al editarlo. Las dos últimas hoy usan `.order('inicio')`.
- La regla va en una función compartida con su test.

### 9. Las partes de un paquete, con las fechas, las horas y los tramos de su tipo

Lo pidió el usuario: un transporte dentro de un paquete lleva horas y tramos, y cualquier cosa puede venir en un paquete (un seguro, los Express Pass, un restaurante).

- **Al crear un paquete,** cada fila de "Qué incluye" muestra los campos de "Cuándo" del formulario suelto del tipo que se elige en ella:
  - **Alojamiento, alquiler de auto y excursión:** el rango con los rótulos de su tipo (`ETIQUETAS_FECHAS`: "Check-in" y "Checkout", "Retiro" y "Devolución"…) y, debajo, sus horas opcionales (`HORAS`: "Hora de check-in (opcional)"…).
  - **Parque y extra:** el rango con sus rótulos, sin horas. En un extra, las fechas son opcionales.
  - **Transporte:** lo mismo que un transporte suelto. "Medio", "Tipo de viaje" (Solo ida / Ida y vuelta) y la Ida y la Vuelta, cada una con Sale de, Llega a, día y hora de salida, día y hora de llegada y número de vuelo. No lleva el rango Desde/Hasta, porque las fechas salen de los tramos. El nombre es opcional y se arma con el recorrido, como en §1.
  - En todas: Tipo, Nombre y Ciudad, como ahora.
- **Qué se pide:** lo mismo que en el formulario suelto de ese tipo. Un transporte necesita el medio, de dónde sale, adónde llega y el día de salida **(decisión mía)**. Hoy esos datos se pueden dejar para después, porque la fila no los muestra.
- **Al cambiar el tipo** de una fila, cambian sus campos. Lo que ya se escribió en Nombre y Ciudad no se pierde.
- **Cómo se guarda:** cada parte ya se lee con `leerReserva` desde su propia fila (`incluidas.N.*`), y las claves anidadas pasan tal cual. `incluidas.N.inicio_hora` junta la hora con la fecha, y `incluidas.N.sentido` e `incluidas.N.ida.*` llegan como `sentido` e `ida.*`, que es lo que lee `leerTramosForm`. Hay que sacar la excepción `enLinea`, que hoy deja pasar un transporte sin medio y sin tramos.
- **El componente:** `Filas` hoy es genérico, con los campos fijos, y `CamposTransporte` usa nombres sin prefijo. Quien construye arma la fila de una parte, por ejemplo con un prefijo en `CamposTransporte` para reusarlo.
- Las partes que ya existen se siguen editando desde su propia ficha, como ahora.
- **"Qué más incluye (uno por línea)"** sigue, para lo que no hace falta cargar como reserva (el desayuno, el traslado).

### 10. Extra: un tipo de reserva nuevo

Para lo que reservaron (o piensan reservar) y no es transporte, alojamiento, paquete, auto, parque ni excursión: el seguro de viaje, el alquiler de un cochecito de bebé.

- **Datos:**
  - Una migración agrega `extra` al enum `tipo_reserva`. Va en su propio archivo, separada de la que lo usa: Postgres no deja usar un valor nuevo de un enum en la misma transacción que lo agrega.
  - También cambia `privado.categoria_de`: hoy hace `t::text` y fallaría, porque `extra` no es una `categoria_gasto`. Un extra pasa a la categoría `otros`.
  - Después se regeneran los tipos (`lib/supabase/tipos.ts`).
- **En el código:** `TIPOS.extra = { etiqueta: 'Extra', seccion: 'Extras', fechas: 'fecha' }`, con estos rótulos:
  - Rango: "Desde" y "Hasta".
  - Sin horas y sin campos propios en `CAMPOS_TIPO`.
  - `categoriaDe` (`lib/pagos/leer.ts`) también lo pasa a `otros`.
- **En "¿Qué querés agregar?":**
  - Un grupo nuevo al final, "Otros".
  - Su línea dice "Seguro de viaje, cochecito o lo que quieras tener anotado" **(decisión mía)**.
- **El formulario** es el de siempre, con lo que ya tiene cualquier reserva:
  - "Nombre" (con el foco).
  - "Es una opción / Ya está reservada".
  - Ciudad, Proveedor y Código de reserva, todos opcionales.
  - "Cuándo", con Desde y Hasta opcionales: un seguro sin fechas cargadas se guarda igual.
  - "Plata", con "Todavía no tiene precio" y "Cómo se paga" (lo pago yo, ya está pago o se cobra solo; "se paga en el alojamiento" es solo de alojamiento).
  - Los detalles, con "Qué incluye", Link y Notas.
  - "Ya está pago" resuelve el pedido del usuario: marcarlo como pago sin hacer una simulación.
- **Dónde aparece:**
  - **En Reservas:** una sección "EXTRAS", la última (`ORDEN`), con talón si tiene gasto y "Todavía sin precio" si no tiene precio.
  - **En Pagos y en Resumen:** como cualquier compra (lo crea el trigger `reserva_cambio`).
  - **Vouchers:** en su ficha, como cualquier reserva.
  - **En la hoja del plan:** en "De qué reserva es", como cualquier reservada.
  - **Dentro de un paquete:** como cualquier parte (§9). Aparece en "Qué incluye" al crearlo y en "Agregá algo incluido" (`/reservas/nueva?incluida_en=`), en la lista del paquete en Reservas con el rótulo "extra" y en su ficha. Como toda parte, no tiene precio propio. `TIPOS_INCLUIBLES` lo suma solo, porque saca de `TIPOS` todo menos el paquete.
- **Dónde no aparece:** en Días ni en Hoy, ni suelto ni dentro de un paquete. `eventosDe` ya ignora los tipos que no conoce. Un test lo deja fijado.
- **Opciones de extras en un grupo:** la tabla de comparación muestra al menos "Precio total", "Desde" y "Hasta". Quien construye revisa que `filasComparacion` no se rompa con un tipo sin campos propios.

### 11. "Agregá algo por pagar" sin precio

- **El formulario** (`FormularioGasto`, al crear y al editar un gasto sin reserva) suma la casilla "Todavía no tiene precio", con la misma frase que en las reservas **(decisión mía)**.
  - Marcada, esconde "Total" y "Moneda".
  - "Fecha límite de pago (opcional)" sigue.
  - "Qué es" sigue siendo obligatorio.
- **Datos:**
  - `gastos.total_cents` pasa a aceptar `null`, solo en un gasto sin reserva. El trigger siempre crea el de una reserva con precio. Lo asegura un check.
  - La moneda queda guardada (la del viaje), así que no hace falta tocar su columna. Quien construye decide si la deja o la vuelve opcional.
  - Un gasto que ya tiene pagos no se puede pasar a "Todavía no tiene precio": el formulario lo rechaza con "Tiene pagos cargados: eliminalos primero o dejale el precio." **(decisión mía)**.
- **En Pagos, un desplegable nuevo: "Todavía sin precio (N)"** (lo eligió el usuario, opción A):
  - **Qué junta:** los gastos sin precio (como el seguro) y las reservas marcadas "Todavía no tiene precio". Hoy esas reservas no aparecen en ninguna lista de Pagos, solo en la nota de los totales: a partir de ahora se ven acá.
  - **Dónde va:** en la misma columna que "Sin costo cargado (N)", debajo, con el mismo estilo (`.nocost`). "Sin costo cargado" no cambia: sigue siendo para las reservas a las que nunca se les cargó costo.
  - **Cada fila:** el nombre en negrita y, en tinta suave, la fecha de la reserva o, en un gasto, la fecha límite ("vence el sáb 4 de sep"), si la tiene. Al lado, el enlace "Agregá el precio":
    - en un gasto, lleva a editar el gasto;
    - en una reserva, lleva a editar la reserva.
  - No es una compra con talón, porque no hay qué perforar. No lleva "Cargá un pago" ni entra en la tira "Vence", porque no hay monto **(decisión mía)**.
  - En `armarPagos`, quien construye decide si devuelve las dos listas por separado o una con el tipo de cada fila.
- **En los totales:**
  - No suma a "Total cargado" ni a lo que falta pagar.
  - La nota de Pagos y de Resumen ("No incluye N reservas que todavía no tienen precio.") cuenta todo lo que está en "Todavía sin precio". Si son solo reservas, dice "reservas". Si hay algún gasto, dice "compras": "No incluye 2 compras que todavía no tienen precio." **(decisión mía)**.
- **Al cargarle el precio,** pasa a ser una compra normal, con talón.
- **Quién lo tiene en cuenta:** toda cuenta que lee `total_cents` (`armarPagos`, `pagadoDe`, `lib/resumen.ts`, el talón de Reservas). El tipo de TypeScript va a marcar cada lugar.

### 12. Mis viajes sin viajes: el pase de bienvenida

Es la opción A de las maquetas. Solo cambia la pantalla cuando no hay viajes: con viajes queda igual.

- **El pase** es el mismo del login: cartulina, banda celeste de 6px como fondo, sombra corta y la perforación con muescas. Va en la columna de siempre en el celu y centrado a 520px en la compu, a 40px de la barra.
- **Arriba de la perforación:**
  - **El titular**, en Condensed 700 a 40px:
    - "Hola, {nombre}." y "Armá tu primer viaje".
    - En el celu, en tres renglones fijos ("Hola, Chiari." / "Armá tu" / "primer viaje"). En la compu, en dos.
    - Sin nombre, solo "Armá tu primer viaje".
  - **La bajada**, en tinta suave: "Cargás las reservas y los pagos, y Talón te dice qué falta pagar y qué toca cada día."
- **Abajo de la perforación, tres pasos** en una lista numerada, separados por un filete punteado en `rule`:
  1. **Creá el viaje.** Debajo, "Nombre, fechas y adónde van." en tinta suave, y el botón sólido de 52px "Creá un viaje", a todo el ancho del pase.
  2. **Sumá a quien viaja con vos**, en tinta suave: "Le mandás un link y entra con su mail."
  3. **Cargá reservas y pagos**, en tinta suave: "Cada compra lleva su talón con lo que falta pagar."

  Los pasos 2 y 3 son texto: dicen lo que viene, sin botón.
- **Debajo del pase,** la tira punteada en `dash` (`.free`): "**¿Te invitaron a un viaje?** Abrí el link que te mandaron: entrás directo y el viaje aparece acá." Es para quien entra antes de abrir la invitación, como hizo Chiari.
- **Al pie,** igual que ahora: "Entrás como **{nombre}** · Cambiá tu nombre" y "Salí de tu cuenta".
- **Sin conexión:** como hoy, se esconden el botón, "Cambiá tu nombre" y "Salí de tu cuenta" (`.solo-red`). El pase queda **(decisión mía)**.
- El aviso "Ese link de invitación ya no sirve…" sigue arriba del pase cuando corresponde.

### 13. Integrantes: el pase de invitación

Es la opción B de las maquetas. La página sigue siendo una columna `.angosto`, con "‹ Ajustes del viaje" y el título "Integrantes".

- **El pase de invitación** (solo lo ve quien organiza, como hoy):
  - **La cabecera:** a la izquierda, el nombre del viaje en Condensed 700 (19px; 20px en la compu); a la derecha, "PASE DE INVITACIÓN" en el estilo `pase-clase` del login.
  - **El titular**, en Condensed 700 (34px en el celu, 40px en la compu): "Sumá a quien viaja con vos".
  - **La bajada:** "Le mandás este link: entra con su mail y queda en el viaje."
  - **Pasando la perforación:**
    - **El link,** en una caja de campo de 48px, sin `https://` y cortado con "…". Es un `input` de solo lectura con el rótulo oculto "Link de invitación", así se puede seleccionar.
    - **"Compartí el link"**, botón sólido de 52px con el ícono de compartir. Abre el menú de compartir del teléfono (`navigator.share`, con el nombre del viaje y el link) y solo aparece donde ese menú existe.
    - **"Copiá el link"**, en contorno debajo. Donde no hay menú de compartir (la compu, casi siempre), pasa a ser el botón sólido, al lado de la caja del link.
    - **"Generá un link nuevo"**, enlace en línea, con "(el anterior deja de andar)" en tinta suave al lado. Sigue pidiendo confirmación, como hoy.
  - La frase que hoy se repite ("El link anterior deja de funcionar.") aparece una sola vez.
- **"VIAJAN"** (título de sección) es un pase con una fila por integrante:
  - El nombre en Barlow 600 de 19/20px y, al lado, en tinta suave de 15px, "vos · organiza", "vos" u "organiza".
  - Quien organiza ve "Eliminá del viaje" (enlace en línea, con la confirmación de siempre) en la fila de cada integrante que no organiza.
  - **En tu fila,** el enlace "Cambiá tu nombre en este viaje" despliega ahí mismo:
    - el campo "Tu nombre en este viaje", con el foco;
    - la ayuda "Solo cambia en este viaje.";
    - "Guardá" (sólido, del ancho de su texto) y "Cancelar".

    Tiene que andar sin JavaScript (un `<details>` sirve) **(decisión mía)**. Al guardar, el campo se pliega y el nombre nuevo queda en la fila.
- **El orden:** si estás solo en el viaje, primero el pase de invitación y después "VIAJAN". Con dos o más, primero "VIAJAN" y después el pase **(decisión mía)**. Quien no organiza ve solo "VIAJAN".

### 14. DESIGN.md

Al terminar, se actualiza:
- Campos: el aire del `legend`, el rango mitad y mitad y la ayuda del nombre del transporte.
- Formulario de reserva: las partes de un paquete con las fechas, las horas y los tramos de su tipo, el tipo Extra y su sección.
- Compra y lista de pagos: "algo por pagar" sin precio.
- Barra: la tuerca en lugar de "Ajustes".
- Mis viajes sin viajes y Pase de invitación, como secciones nuevas junto a "Entrada (`/login`)".
- Do's and Don'ts: "Eliminá".

## Pruebas

- **Unit:**
  - El orden de lo incluido: mismo día con y sin hora, el desempate por tipo y el desempate por título.
  - Leer un extra sin fechas y sin precio.
  - `categoriaDe('extra')`.
  - Que `eventosDe` no arme nada para un extra.
  - Leer un gasto con "Todavía no tiene precio".
  - `armarPagos` y el resumen con un gasto sin precio: no suma y cuenta en la nota.
  - Las horas de una parte de paquete.
- **pgTAP:**
  - Un extra reservado con precio crea su gasto en `otros`.
  - Un gasto sin reserva puede no tener total; uno con reserva no.
- **e2e:**
  - Mis viajes sin viajes muestra el pase y lleva a crear el viaje.
  - Integrantes: copiar el link, cambiar el nombre desde tu fila y el orden según cuántos son.
  - La tuerca lleva a Ajustes.
  - Crear un extra con "Ya está pago" deja la compra paga. Un extra sin precio aparece como "Todavía sin precio".
  - "Algo por pagar" sin precio aparece en "Todavía sin precio"; al cargarle el precio, pasa a Compras con su talón.
  - Una reserva marcada "Todavía no tiene precio" aparece en "Todavía sin precio" y su enlace lleva a editarla.
  - Paquete con un alojamiento con hora de check-in, un vuelo de ida y vuelta con sus tramos y un extra (el seguro): las tres partes se guardan, el vuelo con sus horas, y el extra no aparece en Días.
  - El calendario de la hoja de pago a 1280px.
  - Los textos con "Eliminá".
- **Visual:** capturas a 390, 768 y 1280px de:
  - Mis viajes sin viajes e Integrantes (solo, y con dos);
  - un formulario con rango y horas, y uno con chips;
  - la ficha con un voucher de nombre largo;
  - la hoja de pago con el calendario abierto;
  - Pagos con algo sin precio.

  Revisión con la skill de diseño (`impeccable`) antes de cerrar.

## Para quien lo construya

- **Antes de cada cambio de pantalla:** leer DESIGN.md y el piso de calidad de `impeccable`. Las maquetas están en el Artifact (ver Respuestas del usuario).
- **El calendario (§7):** primero la causa, con `superpowers:systematic-debugging`. No se emparcha con CSS sin entender por qué cae corrido.
- **Lo que decidís vos:**
  - si `armarPagos` devuelve "Todavía sin precio" en una lista o en dos;
  - cómo se arma la fila de una parte de paquete;
  - el nombre del check de `gastos`;
  - si la moneda de un gasto sin precio se guarda o queda vacía;
  - cómo se despliega el nombre en Integrantes;
  - el texto exacto que se manda al compartir;
  - el CSS de cada pieza, con los tokens de DESIGN.md.
- **Deploy:** al final, migraciones a la nube (`supabase db push`, con la org "Talón"), tests en verde y después el push a `main`, que publica. Avisarle al usuario antes del push.
