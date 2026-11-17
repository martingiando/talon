# TravelApp — Diseño de la Fase 1

Fecha: 2026-11-13 · Estado: borrador para aprobación · Base: `docs/brief.md` + sesión de brainstorming.

Las decisiones marcadas **(decisión mía)** no salieron del usuario: son propuestas del diseño que el usuario puede corregir.

## 1. Intención

Reemplazar el Excel con el que el usuario y su pareja organizan sus viajes. Hoy la información está repartida entre mails, WhatsApp y una planilla que solo entiende quien la armó.

El Excel actual tiene dos partes, y la app tiene que hacer las dos mejor:

1. **Pagos por compra:** total, pagos parciales con fecha, pendiente calculado, qué incluye cada compra y vencimientos ("se abona 7 días antes").
2. **Calendario del viaje:** grilla semanal, cada día con su ciudad (ORLANDO / MIAMI) y lo que se hace (llegadas con hora, check-in/checkout, parque del día, planes libres).

**Uso real que valida la Fase 1:** viaje Orlando + Miami, del 4 al 18 de septiembre de 2027. A noviembre de 2026 ya está casi todo reservado y están pagando cuotas. Durante los próximos 10 meses lo más usado va a ser "qué pagamos y qué falta"; la vista Hoy y el offline se usan en septiembre.

**Para quién:** la pareja (2 usuarios con cuenta), y también un viaje en solitario. Los viajes con amigos, que necesitan dividir gastos, son Fase 2. Publicarla es una posibilidad futura, no un objetivo.

**No hay deadline.** La prioridad es que sea buena de usar.

## 2. Objetivos, no-objetivos y anti-objetivos

**Objetivos de la Fase 1**
- Cargar el viaje Orlando + Miami a mano y que resulte más fácil y claro que el Excel.
- Saber en todo momento cuánto se pagó, cuánto falta y qué vence pronto, por compra y por viaje.
- Planificar reservas con opciones (varios vuelos o hoteles candidatos) y quedarse con una.
- Ver el viaje día por día, con lo que viene de las reservas más planes libres.
- Durante el viaje, responder sin conexión "¿qué hago hoy y qué tengo que mostrar?".

**No-objetivos de la Fase 1** (detalle en §9, "Para después")
- División de gastos entre integrantes, balance y transferencias.
- Integrantes sin cuenta y rol Lector.
- Gastos del día con foto del ticket.
- Conversión entre monedas y consulta de cotizaciones.
- Recordatorios push o por email.
- Editar sin conexión.
- Importar el Excel actual (se carga a mano: 3 compras, 5 pagos, unas 20 líneas de itinerario).

**Anti-objetivos** (cosas que harían fracasar la app aunque funcione)
- Que cargar algo sea más lento que en el Excel.
- Que los totales mientan, por ejemplo sumando pesos con dólares.
- Que parezca una planilla o una agencia de turismo (ver dirección visual en el brief).
- Perder datos: descartar una opción la archiva, no la borra.

## 3. Restricciones

- **Cualquier dispositivo.** Celular, tablet y compu por igual: cada pantalla se diseña para los tres tamaños. En el celular se consulta más durante el viaje y en la compu se suele cargar y planificar, pero ninguna tarea queda atada a un dispositivo.
- **No todo viaje es en avión.** Puede ser en micro, tren, barco, auto alquilado o auto propio. Ninguna pantalla puede depender de que haya un vuelo (ej. el encabezado del viaje no usa códigos de aeropuerto).
- **Stack:** Next.js (App Router) + Supabase (Auth, Postgres, Storage), desplegado en Vercel. La API de Claude se usa para importar reservas.
- **Datos separados por viaje desde el día uno**, con Row Level Security en Supabase: un usuario solo ve los viajes de los que es integrante. Es barato ahora y evita rehacer si se publica.
- **Supabase gratis pausa el proyecto tras una semana sin uso.** Con dos usuarios que entran cada tanto va a pasar. Propuesta: un ping programado (cron de Vercel) cada pocos días mientras sean dos usuarios; pasar al plan pago si se publica **(decisión mía)**.
- **Sin cotizaciones externas.** Ningún cálculo depende de un tipo de cambio que no haya cargado el usuario.

## 4. Enfoques considerados

| Enfoque | Qué es | Por qué sí / por qué no |
| --- | --- | --- |
| **A. Next.js + Supabase, sin backend aparte** | Pantallas y server actions en Next; auth, base, reglas y archivos en Supabase; un route handler llama a Claude | **Elegido.** El usuario ya usa Next + Supabase en producción (SmartWine), es un solo deploy y es el stack que quien escribe el código conoce mejor. Contra: las vistas offline tienen que renderizarse en el cliente desde datos guardados en el dispositivo. |
| B. Next.js + API NestJS + Supabase | La arquitectura de SmartWine | Descartado: para dos usuarios duplica todo (endpoints, DTOs, cliente de API) y obliga a mantener dos deploys. |
| C. Vite SPA + Supabase | App de una sola página | Descartado: el offline sale más simple, pero la importación con IA necesita una Edge Function (Deno), algo nuevo para el usuario. |
| TanStack Start + Supabase | Framework full-stack sobre Vite | Considerado a pedido del usuario. Encaja bien con el offline, pero su 1.0 estable salió en octubre de 2026 y el usuario no lo conoce. Se eligió Next. |

## 5. Alcance de la Fase 1, en orden de construcción

El orden sigue el uso real: primero lo que reemplaza la hoja de pagos (se usa ya), después el calendario, después lo que se usa durante el viaje.

### 5.1 Cuenta, viajes e integrantes
- Login con Google y con link mágico por email.
- **Mis viajes:** Próximos, En curso y Pasados, con cuenta regresiva y portada.
- **Portada:** imagen subida por el usuario, opcional; sin imagen se muestra un fondo sobrio con el nombre del destino **(decisión mía)**.
- **Crear viaje:** nombre, destino, fecha de inicio y fin, moneda por defecto. Se saca la pregunta "¿organizado o planificando?" del brief: cada reserva tiene su propio estado.
- **Roles:** *organizador* (quien crea el viaje) e *integrante*. Ambos cargan y editan todo. Solo el organizador invita, saca integrantes y borra el viaje **(decisión mía)**.
- **Invitar:** link de invitación del viaje. Quien lo abre inicia sesión y queda como integrante. El organizador puede regenerar el link para invalidar el anterior **(decisión mía)**.

### 5.2 Reservas
- **Tipos:** transporte (avión, micro, tren o barco), alojamiento, paquete, alquiler de auto, parque, excursión. Los campos específicos de cada tipo están en §6.2. Un viaje en auto propio no necesita reserva de transporte; peajes o nafta pueden cargarse como gastos sin reserva.
- **Paquete** es una sola compra con un solo código, un solo precio y un solo plan de pagos que incluye varias cosas. Ejemplos reales: "Disney" (hotel + 3-Day Ticket + Memory Maker) y un paquete de agencia vuelos + alojamiento a Brasil.
  - El paquete guarda la plata, el código, "qué incluye" y los adjuntos. **No aparece por sí mismo en el itinerario** **(decisión mía)**.
  - Lo que tiene que aparecer en el itinerario o en Hoy (el hotel, los vuelos, el auto) se carga como reservas **incluidas en el paquete**: tienen sus fechas, horarios y vouchers, pero no generan gasto propio.
  - Las reservas incluidas siguen el estado del paquete: si el paquete pasa a `reservada`, ellas también **(decisión mía)**.
  - Lo que no tiene fecha ni horario (Memory Maker, Express Pass) va solo en "qué incluye" del paquete.
  - El formulario de paquete permite agregar las reservas incluidas sin salir de él, para que "Disney" no cueste dos cargas separadas **(decisión mía)**.
- **Qué incluye** en todas las reservas: lista de líneas de texto (valija de 23 kg, desayuno, Express Pass).
- **Estados:** `opción` → `reservada`, más `descartada`. No existe "elegida": en el uso real, entre elegir y reservar no hay espera; la investigación (reviews, videos) pasa mientras la reserva es opción.
- **Grupo de opciones:** las opciones que compiten entre sí (tres hoteles para las mismas noches, cuatro vuelos directos) comparten grupo. Al reservar una, las demás del grupo pasan a `descartada`. Se puede volver atrás: una descartada puede volver a opción.
- **Comparar dentro de un grupo:** las opciones se ven juntas con sus datos clave (precio, qué incluye, horarios y escalas en transportes, link) y un botón "Reservar esta". El comparador de escenarios entre grupos ("hotel A + auto" vs "hotel B sin auto") es de la Fase 2.
- Cada reserva tiene link (reviews, video, página del proveedor), notas y adjuntos (PDF del voucher, imagen del QR).
- **Las opciones no aparecen en el itinerario ni suman a los totales.** Solo cuentan las reservadas.

### 5.3 Gastos y pagos
- **Un gasto por compra.** Cuando una reserva pasa a `reservada` se crea su gasto con el precio, la moneda y la categoría de la reserva. Las reservas incluidas en un paquete no generan gasto: la compra es el paquete. Desde ahí el monto vive en el gasto, que se puede editar si el precio final cambió **(decisión mía)**.
- **Gastos sin reserva:** se pueden cargar a mano (ej. seguro de viaje, ESTA) con el mismo formulario **(decisión mía; no son los "gastos del día" que quedaron para la Fase 2, pero usan la misma pantalla)**.
- **Fecha límite de pago** opcional en el gasto: una sola, y es una fecha fija (para "se abona 7 días antes" el usuario carga la fecha resultante). Alimenta "próximos vencimientos". No hay cuotas planificadas: el Excel solo registra pagos ya hechos (montos libres, como USD 400 y luego USD 360,16), y la app hace lo mismo **(decisión mía)**.
- **Pago** al proveedor: fecha, monto y moneda en que se pagó, equivalente en la moneda del gasto (solo si son distintas) y quién pagó (por defecto, quien lo carga). Ejemplo: gasto en USD pagado con tarjeta en pesos → ARS 1.400.000 equivalen a USD 1.000.
- **Pendiente** = total del gasto − suma de los equivalentes pagados. Si da negativo se muestra "pagado de más", sin bloquear **(decisión mía)**.
- **Totales del viaje por moneda,** sin convertir: total, pagado y pendiente para cada moneda que aparezca (ej. "USD 5.168 · ARS 1.200.000"). Se agrupa por la moneda del gasto, y lo pagado cuenta por su equivalente en esa moneda: un gasto en USD pagado con pesos suma a "USD pagado" **(decisión mía)**. La moneda por defecto del viaje es solo la que se propone al cargar.
- **Si una reserva vuelve de `reservada` a opción o descartada, o se borra:** si su gasto no tiene pagos, se borra; si tiene pagos, se mantiene y se avisa al usuario **(decisión mía)**. El reintegro por cancelación queda para después.

### 5.4 Itinerario día por día
- Los días salen de las fechas del viaje.
- **Ciudad del día:** la del alojamiento reservado esa noche (suelto o incluido en un paquete); si esa noche no hay alojamiento (ej. el día de la vuelta), la de la noche anterior. No se carga a mano.
- **Eventos automáticos** de las reservas reservadas (sueltas o incluidas en un paquete): salida y llegada de cada transporte con hora, check-in y checkout, retiro y devolución del auto, hora de encuentro de excursiones. Las entradas de parque tienen un período de validez, no un día fijo, así que no generan eventos.
- En Hoy, una reserva incluida muestra sus adjuntos y también los del paquete **(decisión mía)**.
- **Planes libres:** título, hora opcional, lugar, notas. Se pueden vincular a una reserva ("Magic Kingdom" → paquete Disney) para que el día muestre el voucher o QR correspondiente.
- Los planes se arrastran entre días y se reordenan dentro del día.
- **Horas en hora local del lugar,** sin zona horaria: un vuelo sale 23:00 de Buenos Aires y llega 07:00 a Miami tal como figura en el pasaje **(decisión mía)**.
- **Vista:** en compu, grilla por semana como el Excel o días en columnas; en tablet, según el ancho; en celular, lista por día. El detalle visual se define con `/impeccable`.

### 5.5 Resumen
- Cuenta regresiva y próximo evento.
- Próximos vencimientos de pago.
- Totales por moneda: total, pagado y pendiente.
- **Huecos:** noches sin alojamiento y días sin planes, calculados solos. En el Excel actual, Miami del 15 al 17 está vacío.

### 5.6 Hoy y offline
- **Vista Hoy** (cuando el viaje está en curso): eventos y planes del día en orden, dónde es cada uno (link a Google Maps) y el voucher o QR para mostrar.
- **Offline de solo lectura** para el viaje en curso o el próximo: Hoy, itinerario, detalle de reservas y sus adjuntos. Service worker + datos guardados en el dispositivo; esas vistas se renderizan en el cliente. Sin conexión no se edita nada, y la app lo indica.

### 5.7 Importar una reserva con IA
- Pegar el texto del mail de confirmación o subir el PDF.
- Claude extrae tipo, fechas, proveedor, código, precio, moneda, qué incluye y los campos del tipo. Si el mail es de un paquete, propone el paquete y sus reservas incluidas (ej. vuelos + alojamiento).
- **Siempre se muestra el formulario prellenado para revisar antes de guardar;** nunca se guarda directo.
- El PDF subido se guarda como adjunto de la reserva creada **(decisión mía)**.
- Va último en el orden: es la pieza más cara y el viaje real ya está casi todo reservado.

## 6. Modelo de datos

### 6.1 Entidades

| Entidad | Campos | Notas |
| --- | --- | --- |
| Usuario | nombre, email | Perfil sobre Supabase Auth |
| Viaje | nombre, destino, fecha inicio, fecha fin, moneda por defecto, portada (opcional), token de invitación | |
| Integrante | viaje, usuario, rol (`organizador` \| `integrante`) | Fase 2: usuario opcional + nombre, para integrantes sin cuenta |
| Reserva | viaje, tipo, estado (`opción` \| `reservada` \| `descartada`), grupo de opciones (opcional), incluida en (reserva de tipo paquete, opcional), título, inicio, fin, ciudad (alojamiento), proveedor, código, precio, moneda, qué incluye (lista), link, notas, detalles por tipo (JSON) | Inicio y fin en fecha y hora local. Una reserva incluida no tiene precio ni gasto propio. Un paquete no puede estar incluido en otro paquete |
| Adjunto | reserva, archivo (Storage), nombre, tipo de archivo | |
| Plan | viaje, día, hora (opcional), título, lugar, notas, orden, reserva (opcional) | |
| Gasto | viaje, concepto, categoría, total, moneda, fecha límite de pago (opcional), reserva (opcional, a lo sumo un gasto por reserva) | |
| Pago | gasto, fecha, monto, moneda, equivalente en moneda del gasto, pagado por (integrante) | Sin comprobante ni confirmación |

**Fase 2 suma:** `Parte` (quién participa de un gasto dividido) y `Transferencia` (un integrante le pasa plata a otro). Como el pago ya guarda quién pagó, sumar la división no obliga a migrar datos.

### 6.2 Detalles por tipo

| Tipo | Campos específicos |
| --- | --- |
| Transporte | medio (avión, micro, tren, barco), tramos (origen, destino, salida, llegada, número de vuelo o servicio), escalas o paradas, terminal o plataforma, pasajeros y asientos |
| Alojamiento | dirección o link de Maps, contacto, política de cancelación y fecha límite de cancelación |
| Paquete | ninguno propio: agencia o proveedor, código, precio, "qué incluye" y adjuntos son campos comunes; lo que va al itinerario son sus reservas incluidas |
| Alquiler de auto | lugar y fecha-hora de retiro, lugar y fecha-hora de devolución, seguro incluido, depósito |
| Parque | tipo de entrada (días, park hopper, Express o Lightning Lane), titulares; `inicio` y `fin` son el período de validez |
| Excursión | hora y punto de encuentro, duración |

La fecha límite de cancelación se guarda en la Fase 1; la alerta es de la Fase 2.

**Categoría del gasto:** se toma del tipo de reserva (alojamiento, transporte, alquiler de auto, parques, actividades) y es editable; los gastos sin reserva usan "otros" **(decisión mía)**.

## 7. Pantallas de la Fase 1

1. Login
2. Mis viajes
3. Crear o editar viaje
4. Viaje → Resumen
5. Viaje → Itinerario
6. Viaje → Reservas (por tipo, con grupos de opciones)
7. Detalle, alta y edición de reserva (formulario por tipo, con "Importar desde texto o PDF")
8. Viaje → Gastos y pagos (lista de gastos con pendiente, registrar pago, totales por moneda)
9. Integrantes e invitación
10. Hoy

**Dirección visual:** la del brief (útil y calmo, mucha información sin parecer planilla, estados legibles sin depender solo del color). Se fija con `/impeccable init` antes de construir pantallas.

## 8. Decisiones del brief que quedaron cerradas

| Pregunta abierta del brief | Decisión |
| --- | --- |
| ¿Solo para el grupo o producto público? | Para el usuario y su pareja; publicable más adelante, por eso los datos se separan por viaje desde ya |
| ¿Moneda base fija o por integrante? | Moneda por defecto por viaje; los totales se muestran por moneda, sin convertir |
| ¿Invitado sin cuenta ve el viaje con el link? | No en la Fase 1; integrantes sin cuenta pasan a la Fase 2 |
| ¿Deudas entre viajes o cada viaje cierra? | Cada viaje cierra su balance (aplica en la Fase 2) |
| ¿Quién confirma el comprobante de pago? | Nadie: entre integrantes no hay confirmación (aplica en la Fase 2) |
| ¿Importar el Excel es requisito? | No |
| Stack | Next.js + Supabase |

## 9. Para después

**Fase 2 (acordado en el brainstorming)**
- División de gastos: casilla "dividir gasto"; partes iguales entre quienes participan, con la posibilidad de sacar a alguien (excursión a la que no va); lo que se debe se calcula sobre lo pagado, no sobre el total; transferencias entre integrantes sin confirmación; el balance cierra con cada viaje; deudas simplificadas.
- División por porcentaje o por monto fijo.
- Integrantes sin cuenta, con una forma de llevarlos a crear cuenta sin ser molesto (definir qué ven y qué pueden hacer).
- ~~Gastos del día (comidas, nafta) con foto del ticket.~~ Se trajo al MVP el 2026-11-16 (ver `2026-11-16-gastos-del-dia-sin-conexion-design.md`).
- Rol Lector.
- Reenviar el mail de confirmación a una dirección de la app.
- Editar sin conexión. Anotar gastos del día sin conexión se trajo al MVP el 2026-11-16 (mismo spec); lo demás sigue para la Fase 2.
- Convertir todos los totales a una moneda (cotizaciones).
- Reintegros por cancelación.
- Plan de cuotas futuras por gasto (montos y fechas previstos que se convierten en pagos).

**Fase 2 (del brief, sin cambios):** recordatorios push y por email (check-in, pago, cancelación gratuita), votar y comparar escenarios, presupuesto por categoría, mapa del viaje, checklist de documentos.

**Fase 3 (del brief, sin cambios):** sugerencias con IA, exportar a PDF y Google Calendar, plantillas de viajes, estado de vuelo en vivo.

**Hitos (del brief):** pasar a la Fase 2 después de usar la app en un viaje real; pasar a la Fase 3 cuando otro grupo la use sin ayuda.

## 10. Lo que queda para quien construye

- Nombres de tablas y columnas, forma exacta del JSON por tipo, índices y políticas RLS concretas.
- Librerías: service worker (ej. Serwist), formularios, componentes de UI, manejo de datos en cliente y persistencia offline.
- Modelo de Claude y formato de extracción para la importación.
- Cómo se representa el grupo de opciones (etiqueta en la reserva o tabla propia).
- Detalle visual de cada pantalla, vía `/impeccable`.
- Estructura del repo y testing. La carpeta todavía no es un repositorio git.
