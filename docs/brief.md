# WebApp de Viajes — Brief de producto

Nov 13, 2026 · @Martin

## Resumen

Una web app que reemplaza el Excel del viaje: junta en un solo lugar reservas, itinerario día por día y gastos compartidos, para un viaje que ya está cerrado o que todavía se está armando.

- **Para quién:** grupos chicos que viajan juntos (pareja, familia, amigos), con uno que suele organizar y otros que consultan y pagan su parte.
- **El problema:** hoy la información está repartida entre mails de confirmación, WhatsApp y un Excel que solo entiende quien lo armó.
- **La apuesta:** que sea más fácil cargar algo acá que en el Excel, y que durante el viaje la app responda sola "¿qué hago hoy y qué tengo que tener a mano?".

## Tu idea pulida (MVP)

Todo lo que listaste entra, con un cambio de fondo: tratar vuelos, hoteles, autos y entradas como un mismo objeto "Reserva" con campos específicos por tipo. Así el calendario, los gastos y los recordatorios funcionan igual para todos.

**1. Cuenta y viajes**

- Login con Google + email con link mágico (sin contraseñas que recordar).
- "Mis viajes" separado en Próximos, En curso y Pasados, con cuenta regresiva y foto de portada del destino.
- Invitar por link o email con rol: **Editor** (carga y modifica) o **Lector** (solo ve). Sirve para abuelos o para quien solo quiere el itinerario.

**2. Dos modos con una sola estructura**

- "Organizado" y "Planificando" no son dos apps: es el mismo viaje, y cada reserva tiene estado **Opción → Elegida → Reservada**.
- Un viaje puede estar mitad cerrado y mitad en planificación (vuelo comprado, hotel en duda). Esto cubre ese caso real.
- Al elegir una opción, las demás del mismo tramo quedan archivadas, no borradas, por si hay que volver atrás.

**3. Reservas (por tipo)**

| Tipo | Campos clave que agrego a los tuyos |
| --- | --- |
| Vuelo | Tramos y escalas, código de reserva (PNR), pasajeros por asiento, terminal. Check-in recordado según nacional (24 h) o internacional (48 h), editable por aerolínea |
| Alojamiento | Varios por viaje con fechas propias, link a Google Maps, contacto, política de cancelación con fecha límite |
| Auto | Lugar de retiro y devolución (pueden ser distintos), seguro incluido, depósito |
| Parques | Tipo de entrada (días, park hopper, Express/Lightning Lane), titulares |
| Excursiones y museos | Hora de encuentro, punto de encuentro, duración |

Todas las reservas tienen además: adjuntos (PDF del voucher, QR), notas y moneda del precio.

**4. Itinerario día por día**

- Se genera solo con las fechas del viaje; cada reserva aparece sola en su día (vuelo, check-in del hotel, retiro del auto).
- Sobre eso agregás planes libres con hora opcional, y los arrastrás entre días.
- Vista "Hoy" durante el viaje: lo que toca, dónde es y qué voucher mostrar.

**5. Gastos**

- Cada gasto tiene total, moneda y una lista de pagos (fecha, monto, quién pagó). El saldo pendiente se calcula solo, igual que en tu Excel.
- Resumen arriba: total del viaje, pagado y pendiente, con próximos vencimientos.
- Las reservas crean su gasto automáticamente, así no se carga dos veces.

**6. Viaje compartido y división**

- Cada gasto se marca "a dividir" entre todos o algunos, en partes iguales, por porcentaje o por monto.
- Cada integrante ve qué le debe a quién y marca "ya pagué" con comprobante opcional (foto o PDF). Quien recibió el pago lo confirma.
- Balance final que simplifica deudas: en vez de 6 transferencias cruzadas, "Juan le pasa $X a Martín".

## Features que no estás teniendo en cuenta

Las tres que más cambian la experiencia son cargar reservas reenviando el mail, multimoneda con tipo de cambio guardado, y que todo funcione sin conexión durante el viaje. Sin la primera, cargar datos es la fricción que hace volver al Excel.

| Feature | Por qué suma | Esfuerzo | Cuándo |
| --- | --- | --- | --- |
| Importar reservas reenviando el mail de confirmación (o pegando el texto / PDF) y que IA complete los campos | Elimina la mayor parte de la carga manual, que es la fricción principal | Medio | MVP |
| Multimoneda: cada gasto en su moneda, con el tipo de cambio del día del pago guardado y total en moneda base (ARS o USD) | Viajando desde Argentina pagás en USD, ARS y moneda local; sin esto el total miente | Bajo | MVP |
| Modo offline (PWA): itinerario, vouchers y QR disponibles sin internet | En el avión, en el parque o sin roaming es justo cuando más lo necesitás | Medio | MVP |
| Recordatorios reales (push/email), no solo en pantalla: check-in, pago pendiente, cancelación gratis que vence | Un recordatorio que solo ves si abrís la app no recuerda nada | Medio | Fase 2 |
| Fecha límite de cancelación gratuita por reserva, con alerta | Evita perder plata cuando cambian los planes | Bajo | Fase 2 |
| Votación entre integrantes sobre las opciones en planificación (hotel A vs B) | Saca la discusión de WhatsApp y deja la decisión registrada | Bajo | Fase 2 |
| Comparador lado a lado de opciones con costo total del viaje por escenario | "Hotel A + auto" vs "Hotel B sin auto" es la pregunta real | Medio | Fase 2 |
| Presupuesto objetivo por categoría (alojamiento, comida, parques) vs gastado | Convierte la parte de gastos en control, no solo registro | Bajo | Fase 2 |
| Mapa del viaje con hoteles, actividades y distancia entre puntos del día | Detecta días mal armados (dos parques en extremos opuestos) | Medio | Fase 2 |
| Checklist del viaje: documentos, pasaporte vigente, visa/ESTA, seguro, equipaje | Lo que se olvida no está en ninguna reserva | Bajo | Fase 2 |
| Gastos del día a día durante el viaje (comidas, nafta, souvenirs) con foto del ticket | Hoy tu planilla cubre reservas; el gasto real del viaje es más | Bajo | Fase 2 |
| Sugerencias con IA para completar días libres según ubicación y horarios | Valor diferencial una vez que la base está sólida | Alto | Fase 3 |
| Exportar el itinerario a PDF y sincronizar con Google Calendar | Para quien no quiere instalar nada | Medio | Fase 3 |
| Plantillas: duplicar un viaje anterior ("Orlando 2025") como base | Los viajes a parques se repiten mucho | Bajo | Fase 3 |
| Estado de vuelo en vivo (demoras, cambio de puerta) | Muy útil pero depende de APIs pagas | Alto | Fase 3 |

## Modelo de datos conceptual

Ocho entidades alcanzan para todo lo de arriba. La clave es que **Reserva** sea una sola tabla con un campo `tipo` y un JSON de detalles por tipo, y que **Gasto** esté separado de **Pago**.

| Entidad | Campos principales | Se relaciona con |
| --- | --- | --- |
| Usuario | nombre, email, moneda preferida | Integrante |
| Viaje | nombre, destino, fecha inicio/fin, moneda base, portada | Integrante, Reserva, Plan, Gasto |
| Integrante | rol (owner / editor / lector), estado de invitación | Usuario, Viaje |
| Reserva | tipo (vuelo, alojamiento, auto, parque, actividad), estado (opción / elegida / reservada), grupo de opciones, inicio/fin, proveedor, nro de reserva, precio + moneda, detalles por tipo, límite de cancelación | Viaje, Gasto, Adjunto |
| Plan | día, hora opcional, título, lugar, notas, orden | Viaje, Reserva (opcional) |
| Gasto | concepto, categoría, total + moneda, a dividir (sí/no), modo de división | Viaje, Reserva (opcional), Pago, Parte |
| Pago | monto + moneda, tipo de cambio, fecha, quién pagó, comprobante, confirmado | Gasto, Integrante |
| Parte | cuánto le corresponde a cada integrante de un gasto | Gasto, Integrante |

El "grupo de opciones" es lo que hace funcionar la planificación: tres hoteles para las mismas noches comparten grupo, y elegir uno archiva los otros dos.

## Pantallas y dirección de diseño

Mobile-first: la app se usa sobre todo en el celular durante el viaje, y en desktop para cargar y planificar.

**Pantallas del MVP**

1. Login
2. Mis viajes (próximos / en curso / pasados)
3. Crear viaje: nombre, destino, fechas, moneda base, ¿organizado o planificando?
4. Viaje → Resumen: cuenta regresiva, próximo evento, alertas (check-in, pagos), totales
5. Viaje → Itinerario: días en columnas (desktop) o lista por día (mobile)
6. Viaje → Reservas: por tipo, con opciones agrupadas y botón "Elegir esta"
7. Viaje → Gastos: total / pagado / pendiente, lista de gastos, balance entre integrantes
8. Detalle de reserva y alta/edición (formulario distinto por tipo)
9. Integrantes e invitaciones
10. Vista "Hoy" (en viaje)

**Dirección visual a definir con `/impeccable init`**

- Tono: útil y calmo, no "agencia de turismo". El viaje y sus fotos son el color; la interfaz se mantiene sobria.
- Densidad: la vista de gastos y el itinerario tienen que mostrar mucho sin parecer una planilla.
- Evitar el AI slop típico: gradientes violetas, cards dentro de cards, todo en Inter, íconos decorativos sin función.
- Estados claros: opción / elegida / reservada y pagado / pendiente tienen que leerse de un vistazo, sin depender solo del color.

## Roadmap por fases

&#91;embedded content: roadmap · 3 fases, 2 hitos\]

La Fase 1 alcanza para dejar el Excel. Pasar a la siguiente fase solo después de cumplir su hito: usarla de verdad muestra qué falta mejor que cualquier lista.

## Preguntas abiertas

Estas decisiones conviene llevarlas resueltas (o al menos pensadas) al brainstorming, porque cambian el modelo de datos.

- [ ] ¿Es solo para vos y tu grupo, o la pensás como producto público con usuarios externos?
- [ ] ¿Moneda base fija por viaje (ARS o USD) o elegible por cada integrante?
- [ ] ¿Un integrante invitado sin cuenta puede ver el viaje con solo el link?
- [ ] ¿La división de gastos tiene que manejar deudas entre viajes, o cada viaje cierra su balance?
- [ ] ¿El comprobante de pago lo confirma quien recibió la plata, o alcanza con que lo suba quien pagó?
- [ ] ¿Importar tu Excel actual es requisito para el MVP?
- [ ] Stack: ¿Next.js + Supabase (auth, Postgres, storage de comprobantes) o lo que ya usan en tus otros proyectos?

## Cómo arrancar en Claude Code

Exportá este doc como Markdown, guardalo en el repo como `docs/brief.md` y seguí estos pasos en orden.

1. Crear la carpeta del proyecto, `git init` y abrir Claude Code ahí.
2. Instalar las skills:
   - `/plugin install superpowers@claude-plugins-official`
   - `npx impeccable install` (Node 22.12+)
   - `npx skills add anthropics/skills --skill frontend-design`
   - `npx skills add emilkowalski/skills --skill emil-design-eng`
3. `/brainstorming` con el prompt de abajo. Respondé sus preguntas una por una; al final te deja un documento de diseño.
4. `/impeccable init` para fijar PRODUCT.md y DESIGN.md (tono, tipografía, colores).
5. `/writing-plans` para el plan de implementación de la Fase 1.
6. Ejecutar el plan y, con cada pantalla armada, `/impeccable critique` y `/impeccable polish`.

**Prompt para `/brainstorming`**

```markdown
Leé docs/brief.md: es el brief de una web app para organizar viajes en grupo
(reservas, itinerario día por día y gastos compartidos).

Quiero que me ayudes a:
1. Desafiar el alcance del MVP: qué sobra, qué falta y qué está mal priorizado.
2. Proponer features que no estoy viendo y que sumen mucho valor.
3. Cerrar las preguntas abiertas del brief antes de definir el modelo de datos.
4. Validar el modelo de datos (sobre todo Reserva con estados opción/elegida/reservada
   y Gasto/Pago/Parte para la división).

Haceme una pregunta por vez. No escribas código todavía.
```
