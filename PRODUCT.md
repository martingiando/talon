# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Next.js (App Router) + Supabase (Auth, Postgres con RLS, Storage), desplegado en Vercel; API de Claude para importar reservas. Decidido en el brainstorming del 2026-11-13 (ver `docs/superpowers/specs/2026-11-13-travelapp-fase1-design.md` §4). Responsive para cualquier dispositivo (celular, tablet, compu), instalable como PWA, con lectura offline del viaje en curso.

## Users

- **Primarios:** el usuario y su pareja, que viajan juntos. Uno organiza (carga reservas, registra pagos, arma el itinerario); el otro consulta y también edita.
- **También:** la misma persona organizando un viaje en solitario.
- **Más adelante (Fase 2):** grupos de amigos que dividen gastos, incluidos integrantes sin cuenta.
- **Situación de uso:** desde cualquier dispositivo (celular, tablet o compu) y ninguna tarea queda atada a uno. Lo habitual: en la compu cargar y planificar (meses antes del viaje); en el celular registrar un pago, consultar qué falta y, durante el viaje, ver qué toca hoy y mostrar un voucher, muchas veces sin conexión (avión, ruta, parque, sin roaming).

## Product Purpose

Reemplazar el Excel con el que organizan sus viajes. Junta en un lugar las reservas (incluidas las opciones que todavía se están evaluando), los pagos a cada proveedor, el itinerario día por día y lo que hay que tener a mano durante el viaje.

Éxito: usarla en el viaje real Orlando + Miami (4 al 18 de septiembre de 2027) en lugar del Excel, y que cargar algo sea más fácil que en la planilla. Durante los meses previos, la pregunta más frecuente es "¿qué pagamos y qué falta?"; durante el viaje, "¿qué hacemos hoy y qué tenemos que mostrar?".

## Positioning

- Sigue los **pagos al proveedor** (seña, pagos parciales, pendiente, fecha límite) de cada compra, no solo el itinerario. Es lo que hoy hace la hoja de pagos del Excel.
- Opciones en evaluación y reservas confirmadas viven en la misma estructura: un viaje puede estar mitad reservado y mitad en planificación.
- Entiende **paquetes** (una compra que incluye hotel, entradas o vuelos) como una sola compra con sus partes en el itinerario.
- Maneja montos en varias monedas tal como ocurren viajando desde Argentina (USD, ARS, moneda local), sin inventar conversiones.

## Operating Context

- Hoy: un Excel con dos partes. (1) Pagos por compra: total, pagos con fecha, pendiente, "qué incluye", notas como "se abona 7 días antes". (2) Calendario semanal: cada día con su ciudad (ORLANDO / MIAMI, con color por ciudad) y lo que se hace (llegada con hora, check-in/checkout, parque del día, planes libres).
- Las confirmaciones llegan por mail y como PDF; los vouchers y QR se muestran en la puerta de parques, hoteles y aeropuertos.
- Para elegir: vuelos por precio, valijas incluidas, horario y escalas (prefieren directos); hoteles por reviews y videos.
- Compran a veces paquetes de agencia (vuelos + alojamiento).
- No todo viaje es en avión: también en micro, tren, barco, auto alquilado o auto propio. Nada en la interfaz puede suponer que hay un vuelo.

## Capabilities and Constraints

- **Terminología:** Viaje, Reserva (tipos: transporte —avión, micro, tren o barco—, alojamiento, paquete, alquiler de auto, parque, excursión), estados **Opción / Reservada / Descartada**, grupo de opciones, "qué incluye", Gasto (una compra), Pago (al proveedor), fecha límite de pago, Plan (actividad libre del itinerario), Organizador / Integrante, Hoy.
- Totales mostrados por moneda, sin convertir. No se consultan cotizaciones.
- Offline solo de lectura (Hoy, itinerario, reservas y adjuntos del viaje en curso o próximo).
- Fase 1 no incluye división de gastos entre integrantes (Fase 2).
- **Nombre del producto: Talón** (elegido el 2026-11-13). "TravelApp" queda solo como nombre de la carpeta.

## Brand Commitments

Dirección fijada en el brief (`docs/brief.md`, "Pantallas y dirección de diseño"), vinculante:

- Tono útil y calmo, no "agencia de turismo". El viaje y sus fotos son el color; la interfaz se mantiene sobria.
- Densidad: gastos e itinerario muestran mucha información sin parecer una planilla.
- Evitar: gradientes violetas, cards dentro de cards, todo en Inter, íconos decorativos sin función.
- Estados (opción / reservada / descartada, pagado / pendiente) legibles de un vistazo sin depender solo del color.
- Idioma de la interfaz: español rioplatense con voseo ("Cargá un pago", "Ya la reservé"). Talón anota lo que se hizo afuera: ningún texto puede sugerir que reserva, paga o avisa por vos.

- **Nombre: Talón.** Idea: el talón es lo que te queda del pasaje y lo que se perfora cuando pagás; une viajar y pagar, y sirve para avión, micro o tren.
- **Logo:** pasaje con muescas laterales, perforado punteado y un talón con tres agujeros (dos perforados, uno sin perforar). Archivos: `brand/talon-mark.svg` (marca) y `brand/talon-icon.svg` (ícono de app). Wordmark en Barlow Condensed bold mayúsculas.
- Paleta y tipografía: definidas por la dirección visual elegida (ver `.impeccable/surfaces/`); DESIGN.md se escribe al terminar la primera pantalla.
- No se verificó registro de marca ni disponibilidad de dominio para "Talón".

## Evidence on Hand

- `docs/brief.md`: brief de producto.
- `docs/superpowers/specs/2026-11-13-travelapp-fase1-design.md`: diseño aprobado de la Fase 1 (pantallas en §7).
- Datos reales del viaje Orlando + Miami (capturas del Excel compartidas en la sesión del 2026-11-13): paquetes Disney (USD 2.305,76) y Universal (USD 1.942,20), hotel RIU (USD 920,23), pagos parciales con fecha, itinerario del 4 al 18 de septiembre de 2027. Sirven como contenido de muestra realista.
- No hay testimonios, usuarios externos ni fotos propias de destinos: no inventarlos.

## Product Principles

1. **Más rápido que el Excel o no sirve.** Cada carga (una reserva, un pago) tiene que costar menos que escribirla en la planilla.
2. **La plata no miente.** Totales y pendientes exactos, por moneda, sin conversiones inventadas.
3. **Lo que importa ahora, primero.** Antes del viaje: qué falta pagar y qué vence. Durante el viaje: qué toca hoy y qué mostrar.
4. **Funciona donde se viaja.** En cualquier dispositivo; en el celular, con una mano, y sin conexión para lo que hay que leer. Sirve igual para un viaje en avión, en micro o en auto.
5. **Nada se pierde.** Descartar archiva; las decisiones se pueden revertir.

## Accessibility & Inclusion

Estados nunca comunicados solo por color (pedido explícito del brief). Uso frecuente en exteriores (sol, parques) y con una mano en el celular. No se estableció un estándar formal; por defecto, WCAG 2.2 AA.
