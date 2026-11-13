---
version: 1
slug: "app-viajes-viajeid-page-tsx"
primary_target: "app/viajes/[viajeId]/page.tsx"
related_targets: []
---

# Viaje → Resumen

Scope: pantalla Resumen de un viaje, para celular, tablet y compu por igual. Modo: Operate.

Audiencia y tarea: la pareja que organiza el viaje. Antes del viaje: ver cuánto falta, qué está pago, qué vence y qué días están vacíos; desde acá se registra un pago. Contenido real: viaje Orlando + Miami (4–18 SEP 2027), Disney USD 2.305,76 (pagado 760,16), Universal USD 1.942,20 (pagado 988), RIU USD 920,23 (sin pagos, vence 7 días antes del check-in), días 15–17 sin planes.

Restricciones: no todo viaje es en avión (micro, tren, barco, auto alquilado o propio): nada supone un vuelo ni usa códigos de aeropuerto. No parecer planilla, banco, agencia de viajes ni algo infantil (respuesta del usuario, 2026-11-13). Estados legibles sin depender del color. Totales por moneda, sin convertir.

Sketch elegido: `.impeccable/mocks/decision/pase.html`.

## Direction contract

THESIS: Cada compra del viaje es un pasaje con talón, como los de avión, micro o tren. El talón significa una sola cosa en toda la app: cuánto falta pagar de esa compra ("Falta USD X" + agujeros perforados = décimos pagados + "de USD Y"). Lo que no tiene plata no lleva talón. Rechaza el default de la categoría: foto de portada con tarjetas redondeadas de "total / pagado / pendiente".

OWN-WORLD: Fondo gris de hall de aeropuerto #E3E6E4; pases en cartulina #FBFBF9 con sombra corta; tinta térmica #161616; banda celeste #5BA4D9 como identidad del viaje y marca de "recién cambiado"; ámbar #E8A317 solo para "vence" (a 30 días o menos), sobre tinta invertida; colores por ciudad (Orlando #7C6BB0, Miami #D9668A); bordes punteados sobre el fondo en #747A76 (≥3:1). Escala construida: rótulos en Barlow Condensed 13px (mayúscula solo inicial), títulos de sección 14px, texto secundario 15px, cuerpo en Barlow 16px, títulos de ítem 19/20px, nombre del viaje 22px, montos grandes en Barlow Condensed 30/36px (detalle en DESIGN.md); mayúsculas solo en títulos de sección y pestañas; Red Hat Mono solo para códigos; cifras tabulares. Frases en vez de pilas de etiquetas; fechas naturales ("sáb 4 de sep"). Estados de reserva con palabras: lo reservado no lleva marca, "Opción" va en su sección, "Descartada" es etiqueta punteada + título tachado. (Revisado tras la crítica del 2026-11-13: se abandonó la regla de dos tamaños y los círculos como estado.)

STORY: Antes del viaje, de un vistazo: cuánto les falta pagar, qué vence primero, qué hay por decidir y qué noches o días están vacíos; desde ahí se carga un pago. Durante el viaje, Hoy reemplaza al Resumen.

FIRST VIEWPORT: Viaje en una línea con banda celeste (fechas, "Faltan 295 días", desde dónde y en qué, quiénes viajan, recorrido de noches por ciudad). Pase de plata: "Les falta pagar USD 3.420,03 de USD 5.168,19 cargados", lo próximo que vence en una frase, botón "Cargá un pago"; su talón dice "Pagado 34%" con agujeros. Al costado: Por decidir, Huecos (noches sin alojamiento = problema; días libres = información, sin alerta), Agregar (reserva, importar). Pestañas abajo en celular (Resumen, Días, Reservas, Pagos; durante el viaje Hoy toma el lugar de Resumen), arriba desde 768px. Señal propia: al cargar un pago, los montos cuentan hasta el valor nuevo en su lugar, el talón se perfora agujero por agujero, la compra queda con borde celeste y el pago nuevo resaltado, y aparece "Deshacer"; con movimiento reducido, cambia sin animación.

FORM: Pasaje con talón (pase de abordar generalizado), posición 4 de mi lista ordenada. seed:75c43ba6bac2c86e. Raises: lo cambiado queda marcado hasta verlo (tablero de puerta); valores que cambian en su lugar (tablero de paletas); el código como identidad de cada compra (catálogo); jerarquía por peso, tamaño e inversión (horario de bolsillo).

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Estado

- Nombre: Talón. Logo: `brand/talon-mark.svg` y `brand/talon-icon.svg` (hoja `.impeccable/mocks/marcas.html`); falta una versión simplificada para 28–32px.
- Maquetas de las 5 pantallas en `docs/design/maquetas/` (Resumen, Días, Reservas, Pagos, Hoy), con `talon.css` y `talon.js` (carga de pago en memoria).
- Revisión final: ship (2026-11-13). Sistema documentado en `DESIGN.md` y `.impeccable/design.json`.
