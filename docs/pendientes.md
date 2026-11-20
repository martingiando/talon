# Pendientes chicos de Talón

Lo que las revisiones encontraron y se dejó para después en el Plan 1 (base, reservas y pagos), la pasada de UX, los calendarios, el Plan 2 (Días) y las correcciones. Nada de esto rompe el uso normal. Se juntó el 2026-11-13 (lo de Días y lo de las correcciones, el 2026-11-14), desde las notas de cada plan. Algunos pueden haber cambiado en planes siguientes, así que fijate en el código antes de arreglarlos. Los que ya están resueltos no aparecen en esta lista.

## Base de datos y seguridad

- Una reserva incluida puede recibir precio con un update directo, porque el trigger BEFORE no mira `precio_cents` ni `moneda`.
- Un update de varias filas del mismo grupo a `reservada` en un solo statement deja descartadas con gasto (el trigger AFTER ve un NEW viejo).
- Una incluida cuyo paquete no aparece (insert en el mismo statement) conserva su precio: sacar el `:= null` de adentro del `if found`.
- Cambiar el tipo de un paquete deja incluidas colgando de algo que ya no es paquete.
- Faltan índices en las FK: `reservas.viaje_id`, `reservas.incluida_en`, `pagos.gasto_id` y `pagos.viaje_id`.
- La FK de pagos a gastos es NO ACTION en vez de RESTRICT. Se comporta igual.
- El cupo de mails de login es de 30 por hora para todo el proyecto, por una cuenta de Gmail. Con el captcha, vaciarlo cuesta resolver 30 captchas por hora, pero se puede. El arreglo de fondo es un dominio propio y un proveedor de mails transaccional (revisión de seguridad 2026-11-19, #1).
- El nombre de respaldo de un usuario nuevo puede quedar null con un proveedor sin email ni metadata. Hoy no pasa, porque solo se entra con mail.
- `coalesce(exists(...), false)` es redundante.
- La protección de moneda de un gasto con pagos vive en la app, no en la base, y el chequeo no es atómico con el update. Si el select falla, falla cerrado con un mensaje genérico.
- `borrarViaje` borra de Storage solo los archivos que tienen fila. Lo que quedó suelto bajo `V/` se pierde: habría que listar el prefijo.
- `ponerPortada` revisa solo `r.error` al borrar la portada vieja, no `data.length`.
- Una cuenta borrada desde el panel de Supabase queda como "ya no está", pero sin traspaso: si organizaba, el viaje queda sin organizador. Y quien queda solo en ese viaje no puede borrar su cuenta, porque `archivos_de_viaje` exige un organizador y la acción responde "No pudimos borrar X".
- En otros celulares, la sesión de una cuenta borrada sigue andando hasta que venza el token (hasta una hora) y no ve ningún viaje.
- `/api/ping` usa `crearClienteServidor` (con cookies) cuando alcanzaría un cliente sin estado.

## Validación y errores

- `parseMonto` con los dos separadores no valida los grupos de miles: `'12.34,56'` da 1234.56.
- `hora()` no chequea el formato.
- `leerViaje` no valida en el servidor que la fecha sea ISO.
- `fecha_limite` solo pasa por una regex: `2027-02-31` termina en un error genérico de la base.
- `leerPago` chequea la fecha solo por forma.
- `crearGasto` no verifica que `reservaId` sea del viaje: la FK compuesta lo frena con un error genérico.
- `editarViaje` no revisa cuántas filas cambió: si RLS lo bloquea, parece que guardó.
- Tramos: origen y destino no se validan, y el título puede quedar `" → "`.
- Algunos errores de la base se descartan sin `console.error` (`app/viajes/[viajeId]/reservas/acciones.ts`).
- `Aviso.deshacer()` no tiene `catch`: si falla la red, no se ve ningún mensaje.
- `CopiarLink` no atrapa el rechazo del portapapeles ni limpia el timer al desmontarse.
- `Confirmar` conserva el texto del error viejo después de Cancelar y volver a abrir.
- Fecha a medio escribir en un campo opcional vacío (por ejemplo `05/08/aaaa`): queda a la vista y se manda vacía, sin error. Se decidió dejarlo así, igual que el campo nativo de antes.

## Reservas y pagos (comportamiento)

- El aviso se pierde en la lista cuando la tarjeta se desmonta después de Reservá. Solo pasa si una reservada del mismo grupo tiene pagos. Además, el chequeo previo del aviso no es atómico con el update.
- "Por decidir" agrupa solo por nombre de grupo: si se mezclan tipos, usa las etiquetas del primero.
- "La más barata" se marca aunque haya una sola opción con precio, y en un empate marca solo la primera.
- Una reserva con fin pero sin inicio no muestra fechas en el detalle.
- `aValores` pone el precio como `String(cents/100)`, sin separador de miles.
- Una incluida de transporte cargada desde el paquete no tiene medio ni tramos, y para editarla hay que completar las dos cosas.
- HEIC: en Chrome/Edge de escritorio y en Android `file.type` suele llegar vacío, así que se rechaza. Habría que mirar la extensión (probarlo en un celular de verdad).
- Pagos: después de deshacer un borrado, el foco apunta al pago que ya no está.
- Pagos: `recien` solo se limpia al deshacer o borrar, así que las marcas `.fresh`/`.nuevo` quedan.
- Pagos: hay un Aviso por compra, así que dos dentro de 9 segundos se pisan.
- Resumen: un alojamiento sin ciudad se nombra por su título en el recorrido.
- Calendario: si se abre justo después de borrar el año, muestra el mes viejo (año 2) hasta el blur.

## Pantallas, estilo y accesibilidad

- Tres links secundarios siguen con la altura del texto, no de 44px: "Incluida en <paquete>" y "Ver el gasto en Pagos" en el detalle, y "El monto vive en Pagos" en el formulario. Además, las áreas centradas de links apilados se pisan unos 10px.
- El select de Moneda no tiene `aria-invalid`.
- "Creá un viaje" aparece dos veces cuando ya hay viajes.
- "Portada (opcional)" es una etiqueta solo visual.
- En `components/Fecha.tsx:70` el botón de `CampoFecha` se llama solo "Elegí en el calendario". No se verificó que React Aria le sume la etiqueta del campo.
- `.stub .amt` con `overflow-wrap:anywhere` puede cortar "ARS 1.400.000,00" a la mitad en el talón chico.
- A 390px, Huecos y Agregar quedan debajo del pliegue en el Resumen.
- El título de "Creá un viaje" depende del template: falta un comentario o un test.
- `form{min-width:0}` global podría ser más específico.
- CSS de fechas (`app/talon.css`, sección `/* Fecha */`): el halo de foco repite el de `.field input:focus`, y el bloque de botón de 44px repite el de `.x`.
- Peso: React Aria suma unos 79 KB gzip en los formularios y en Pagos.

## Código para limpiar

- `components/Filas.tsx:27`: el `reduce` con operador coma es difícil de leer y revienta si el primer campo tiene `par: true`. Además, `par` ya no lo usa nadie.
- `FormularioReserva.tsx`: las etiquetas por tipo son ternarios duplicados.
- `Fecha.tsx`: lee un ref durante el render.
- `Fecha.tsx`: el `onTransitionEnd` salta por cada propiedad y por transiciones de hijos.
- `Fecha.tsx`: el observer salta también con el primer estilo provisorio de React Aria y hace un scroll de más (después se corrige solo).
- `Fecha.tsx`: la normalización al salir del campo lee atributos del DOM de React Aria. Se decidió dejarlo así, pero si se actualiza React Aria, los tests lo van a marcar.
- El tipo `{ inicio; fin }` está repetido en tres archivos.
- `nuevo/page.tsx` usa `viaje.inicio` directo, y la de edición usa `?? ''`.
- `Campo` metido dentro de un `div.field`, que queda redundante.
- `reservas/page.tsx`: hay indentación rota, y "Otras opciones de …" es un ternario en línea que merece un helper.
- `eslint-disable` sueltos en `app/login/page.tsx`, `components/Barra.tsx` y `components/Talon.tsx`, aunque el proyecto no tiene ESLint.
- `cargar300` (e2e): el parámetro `doble` y su rama de dblclick están muertos, y el listener de respuesta queda colgado.
- Línea en blanco suelta en `lib/formulario.ts`.

## Tests que faltan o son flojos

- pgTAP: `throws_ok 42501` sin mensaje, y un test de anon sin descripción.
- pgTAP: faltan casos de denegación (un integrante que regenera el token, y un no integrante que edita o borra viajes).
- pgTAP: "equivalente null = todavía no lo sé" es una tautología (`020-reservas.sql`).
- El esquema `tests` persistente se metería en `supabase db diff`. Las migraciones se escriben a mano: nunca usar `db diff -f`.
- Unit: el test de fechas es un único `test()` gigante.
- Unit: falta un test de `agrupar` con incluidas de paquete que tengan gasto.
- e2e: no hay test de un viaje que empieza o termina justo hoy.
- e2e: el de descartadas cuenta, pero no dice cuáles.
- e2e: falta el envío sin JS de Reservá, y el borrado de reserva solo pasó typecheck.
- e2e: no se cubren estas cosas:
  - los detalles abiertos al editar;
  - "Sacá el tramo N";
  - "Para {titulo}";
  - el ancho de los formularios de viaje;
  - el rango de las partes de un paquete;
  - un rango de tramo guardado;
  - que un error en el gasto conserve `fecha_limite`;
  - que el calendario quede entero dentro de la hoja a 390px.
- e2e: `calendario.spec.ts` revisa `data-invalid` donde debería mirar `aria-invalid`.
- e2e: el "sin hora de fin" se prueba solo comparando antes y después.
- e2e: `pagos.spec` depende del orden de `.amt > span`.
- e2e: `login.spec` tiene `http://localhost:3000` escrito a mano en vez de `baseURL`.
- e2e: hay una aserción redundante en `invitacion.spec`.
- e2e: `pagos.spec` falla a veces con varios workers. Con `--workers=1` pasa.

## Documentación

- El spec y el plan de calendarios todavía nombran `mesInicial` para `CampoRango`.

## Días (Plan 2)

- Los renglones de la carga rápida que no se guardaron viven solo en el estado del cliente: si se cambia de pestaña o se recarga, se pierden. El Plan 3 no lo resuelve: no hay edición sin conexión.
- React Aria avisa en la consola, también en producción, que cada fila arrastrable necesita un `<Button slot="drag">`: salta por cada evento y cada pendiente, porque la lista entera arrastra y solo los planes tienen agarre. Se decidió aceptarlo: no se ve en la pantalla.
- pgTAP: los `throws_ok` de `050-planes.sql` no tienen descripción.
- `fechasDe` (`lib/dias/armar.ts`) arma un `Set` nuevo por cada plan vinculado.
- `Dias.tsx` castea `(e.target as HTMLElement)` en Reintentá y Sacalo.
- Una fila pendiente no abre la hoja. Es así por construcción (no tiene `onAction`), pero no hay test.
- No hay test del foco cuando un arrastre falla tarde y el usuario ya pasó a un tercer día.
- Después de un Deshacer que sale bien y cuyo llamador no devuelve el foco a ningún lado, el foco pasa al mensaje y, al cerrarse la cinta, cae en `<body>`.
- e2e: un click justo después de `goto` puede ganarle a la hidratación. Si alguno falla a veces, usar el patrón de `toPass` (`abrirHoja` en `dias.spec`).
- El Resumen tiene un ternario anidado en Huecos (`app/viajes/[viajeId]/page.tsx`: sin reservas, noches sin alojamiento o "Todas las noches tienen alojamiento").
- El e2e del Resumen espera `[aria-busy]` en toda la página, no en el día.
- "Lo próximo" usa la hora de Buenos Aires también durante el viaje. Durante el viaje, Hoy (que usa el reloj del dispositivo) reemplaza al Resumen. "Lo próximo" pesa antes de salir, cuando están en Buenos Aires: queda como pendiente menor.
- `Hora` en `Dias.tsx` se llama igual que `components/Hora.tsx`. (El `frase` de la cabecera ya se renombró a `cabecera`.)
- En la compu, los días de "Fuera de las fechas del viaje" no se alinean por día de la semana.
- Dos avisos seguidos con el mismo texto y sin Deshacer (dos "No pudimos mover el plan." dentro de 9 segundos) comparten la cuenta: el segundo se va cuando se iba el primero.
- La región en vivo de la carga rápida no vuelve a anunciar el mismo texto si falla dos veces seguidas el mismo renglón.

## Correcciones (2026-11-14)

Pantallas (quedaron así en la revisión visual):

- Un cobro programado futuro lleva el concepto en un segundo renglón; un pago común lo lleva al lado del monto ("USD 100,00 · Equipaje"). Se dejó la frase del spec ("Se cobra solo el dom 22 de ago: USD 594,75").
- Después de "Reservá" en la lista, la tarjeta se desmonta y el foco cae en `<body>`.
- Ficha de un transporte: un tramo que llega el mismo día y sin hora dice "Sale el sáb 18 de sep y llega el sáb 18 de sep" (el día de llegada se completa solo).
- En la compu, el formulario de reserva ocupa todo el ancho: cada hora de un rango mide unos 560px para cinco caracteres.
- "Próximo cobro automático" va siempre en el pase del primer total, aunque el cobro sea en otra moneda.

Datos y validación:

- Los tramos nuevos se guardan como `YYYY-MM-DDTHH:MM` y los viejos con `:00`: conviven los dos formatos.
- Días y la lista (`armar`, `agrupar`) miran solo la marca `ida_y_vuelta`: un ida y vuelta viejo sin marca se ve como conexión hasta que se guarda de nuevo.
- Una hora de llegada sin día de llegada se pierde. Es raro, porque el día se completa solo.
- Una hora de rango escrita sin su fecha se descarta en silencio (`juntar('', '15:00')` devuelve `''`).
- `g.pagos.length` cuenta un cobro programado futuro como "tiene pagos" (bloqueo de moneda y mensaje al borrar) en `reservas/acciones.ts` y `pagos/acciones.ts`. Se decidió dejarlo así: un cobro programado cuenta como pago.
- `reservar`: un reintento con el mismo `pago_id` ahora recibe "Esta reserva ya tiene pagos" en vez de contar como guardado (el chequeo `ya_tiene_pagos` corre antes del insert).
- Formulario de gasto: la fecha límite sigue a la vista aunque se marque "Se paga en el alojamiento" (se ignora al guardar). Esconderla con estado controlado desincroniza la casilla después de un error y puede borrar la fecha: hacerlo con la casilla no controlada.
- `crearReserva`: si falla `reservar`, el borrado de la reserva que queda suelta no se revisa ni se loguea, y no es atómico si el proceso muere entre el insert y la RPC.
- `crearReserva`: un `23505` en `pago_id` (respuesta perdida y reintento) se muestra como error aunque se guardó.
- `totalDe` (`lib/plata.ts`) suma los extras sin mirar la moneda. Lo frena el trigger de la base, y la hoja ya no ofrece un extra en otra moneda.
- `FormularioReserva`: al marcar y desmarcar "Todavía no tiene precio", el campo vuelve con su valor inicial, pero "Cómo se paga" se decide con el último precio tecleado.
- `CamposCobro`: `nuevoId()` en `useState` corre también en el servidor, así que el id del HTML no es el del cliente (posible aviso de hidratación). Se manda el del HTML, que no cambia entre reintentos.
- `shortcut:` cuando queda un archivo de foto de ticket en Storage sin gasto que lo use: al eliminar un gasto con foto (el archivo queda para que Deshacer lo recupere), al deshacer "Gasto anotado" cuando ya se había subido, al "Cambiala" si falla la actualización que sigue, y cuando una foto en cola ya subió y la base rechaza la fila para siempre. Limpiarlo si molesta.
- `restaurarGastoViaje` no conserva `creado_en`: al deshacer un borrado, el gasto puede cambiar de lugar en su día.
- Editar un gasto del viaje que la otra persona ya borró dice "No pudimos guardar los cambios. Probá de nuevo." en vez de "No encontramos el gasto.".

Código para limpiar:

- `reservas/acciones.ts` (`crearReserva`): el manejo de errores tiene un flujo enredado.
- `BotonesEstado` tiene dos canales de aviso: el `role=status` del form y la cinta.
- `avisoDudoso`, el chequeo del UUID y la validación del monto están copiados entre los gastos y los gastos del viaje.
- `HojaPago`: "Se cobró solo el …" le saca el día de la semana a `diaCorto` con una regex.
- `armarGastosViaje`: el total por moneda usa `sumar(…).get('')`, difícil de leer.

Tests:

- Unit: falta `leerReserva` con `leerTramosForm` juntos, `agrupar` con "Todavía sin precio" y `aValores` con `sin_precio`.
- pgTAP: faltan casos de `reservar` (la fecha límite de "Lo pago yo", `sin_gasto`, `forma_invalida`, el trigger de un extra en la misma moneda al actualizar, que guarde `pagado_por`), y la reserva no se verifica directamente como `reservada`.
- pgTAP 080: el chequeo de edición no mira el valor, y no prueba que un no integrante edite o borre 0 filas.
- e2e: falta el formulario de lista (una conexión o más de dos tramos) y que "Fecha del pago" arranque en hoy.
- e2e: el cobro programado se prueba moviendo la fecha a `2026-11-01`, no con `page.clock` (el "hoy" lo decide el servidor).
- e2e: el título de `invitacion.spec.ts` todavía dice "sacar a alguien".

## Sin conexión (Plan 3)

- Si el reloj del celu está más de 30 s adelantado respecto del server, la primera página de cada carga cuenta como copia guardada (`esCopia`, margen de 30 s): dice "Sin conexión." aunque haya señal y la edición queda oculta hasta que se toca una pestaña. Es poco probable con la hora automática. Salidas: un margen mayor, o medir el desfase del reloj con el header `Date` de los pedidos de guardado.

## Gastos del día con o sin señal (2026-11-16)

- Cambio de cuenta en el mismo teléfono: si entra otra cuenta sin "Salí de tu cuenta" y queda sin señal antes de que pasen 10 minutos desde la copia anterior, Hoy abre la copia de la cuenta anterior y los gastos nuevos se anotan con su `usuarioId`. Arreglo: que `Guardado` no frene el guardado cuando el usuario de la sesión no es `reg.usuarioId`.
- Un error de subida sin clasificar (`motivoDe` da null) da `reintentar` y frena el resto de la cola detrás de él. Por ejemplo, un Blob que iOS ya no puede volver a leer.
- `restaurarGastoViaje` no valida el prefijo de la ruta de la foto como `editarGastoViaje`. El CHECK de la base la mantiene dentro del viaje.
- Si el día pasa de `viaje.fin` con la hoja abierta en Hoy, la hoja se desmonta con lo escrito.
- Un gasto en cola que se elimina mientras su insert está en vuelo (cortado a los 20 s por `conTope`, pero que igual llega a la base) vuelve a aparecer. Se elimina de nuevo. Arreglo: guardar el id de lo eliminado y borrarlo de la base al subir.
- Con señal lenta pero andando, una foto de 300 a 500 KB puede pasar los 20 s de `conTope`: queda "Se sube cuando haya señal" hasta la próxima vuelta, donde el 409 cuenta como subida. Si molesta, darle más tiempo a la subida de la foto que al resto.

## Valija (2026-11-17)

- Mirar en el iPhone, sin señal, que el texto de los renglones no se vea gris (iOS puede ignorar `color` en un textarea `disabled`). Si se ve gris: `-webkit-text-fill-color:currentColor` en `.cosa .txt:disabled`, o `readOnly` en vez de `disabled`. Mirar también que lo largo baje de renglón y que el teclado no tape el campo para agregar.
- Si fallan dos agregados seguidos, el primero vuelve al campo y el segundo se pierde (se ve el error). Es lo que dice el plan.
- Un editar que falla pisa lo que se esté volviendo a escribir en ese renglón. Arreglo: `setBorrador((b) => b ?? t)`.
- `borrarGuardado` espera al guardado en marcha pero no a `refrescarCopia`. Hoy es seguro porque la caché borrada ya no se puede alcanzar; `await Promise.all([enMarcha, alDia])` lo deja sin depender de eso.
- Falta en el pgTAP el caso del organizador que intenta cambiar o borrar lo de otro (las políticas son iguales para todos).
- La página trae `select('*')` y usa solo `id, texto, hecho`.
- Cada cambio baja una vez la página para la copia sin señal. Si molesta, juntar varios.

## Después del deploy (https://talon-sigma.vercel.app)

La config de Auth de la nube está en `[remotes.produccion]` de `supabase/config.toml` y se sube con `supabase config push`. El SMTP de Gmail vive en el panel.

- Correr el e2e contra `build` + `start`, no contra `dev`.
- Nunca correr `supabase test db` contra el proyecto en la nube.
- Mis viajes guardado antes del viaje lleva la tarjeta al Resumen, que no se guarda: el "En curso" sale de `hoyISO()` del servidor. Idea: elegir el href en el cliente con `useHoy`, como `Barra`.
- El service worker no tiene e2e en WebKit (Playwright no lo intercepta): la cobertura de iOS es la prueba manual en el iPhone, en la app publicada.
