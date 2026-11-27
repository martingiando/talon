---
name: Talón
description: Viajes en pareja como pasajes con talón; el talón dice cuánto falta pagar.
colors:
  ink: "#161616"
  ink-soft: "#4A4F4C"
  hall: "#E3E6E4"
  cartulina: "#FBFBF9"
  field-white: "#FFFFFF"
  rule: "#C9CDCA"
  dash: "#747A76"
  band: "#5BA4D9"
  due: "#E8A317"
  city-orlando: "#7C6BB0"
  city-miami: "#D9668A"
typography:
  display:
    fontFamily: "Barlow Condensed, sans-serif"
    fontSize: "30px"
    fontWeight: 700
    lineHeight: 1.05
    letterSpacing: "-0.01em"
  display-wide:
    fontFamily: "Barlow Condensed, sans-serif"
    fontSize: "36px"
    fontWeight: 700
    lineHeight: 1.05
    letterSpacing: "-0.01em"
  wordmark:
    fontFamily: "Barlow Condensed, sans-serif"
    fontSize: "22px"
    fontWeight: 700
    lineHeight: 1.1
  title:
    fontFamily: "Barlow, system-ui, sans-serif"
    fontSize: "19px"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "-0.005em"
  title-wide:
    fontFamily: "Barlow, system-ui, sans-serif"
    fontSize: "20px"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "-0.005em"
  body:
    fontFamily: "Barlow, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.45
    fontFeature: "tnum"
  body-sm:
    fontFamily: "Barlow, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.4
    fontFeature: "tnum"
  tab:
    fontFamily: "Barlow Condensed, sans-serif"
    fontSize: "15px"
    fontWeight: 600
    lineHeight: 1
    letterSpacing: "0.06em"
  section:
    fontFamily: "Barlow Condensed, sans-serif"
    fontSize: "14px"
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: "0.08em"
  label:
    fontFamily: "Barlow Condensed, sans-serif"
    fontSize: "13px"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "0.03em"
  code:
    fontFamily: "Red Hat Mono, monospace"
    fontSize: "13px"
    fontWeight: 500
    lineHeight: 1
    letterSpacing: "0.04em"
rounded:
  line: "2px"
  tag: "3px"
  highlight: "4px"
  pass: "6px"
  sheet: "14px"
  pill: "999px"
spacing:
  hair: "4px"
  xs: "8px"
  sm: "12px"
  md: "16px"
  lg: "24px"
  sec: "28px"
components:
  button:
    backgroundColor: "{colors.cartulina}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.pass}"
    padding: "0 16px"
    height: "44px"
  button-hover:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.cartulina}"
  button-solid:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.cartulina}"
    typography: "{typography.body}"
    rounded: "{rounded.pass}"
    padding: "0 16px"
    height: "44px"
  pass:
    backgroundColor: "{colors.cartulina}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pass}"
    padding: "14px 16px"
  stub:
    backgroundColor: "{colors.cartulina}"
    textColor: "{colors.ink}"
    padding: "14px 9px 14px 11px"
    width: "140px"
  hole:
    size: "10px"
    rounded: "{rounded.pill}"
  tag-descartada:
    textColor: "{colors.ink-soft}"
    typography: "{typography.label}"
    rounded: "{rounded.tag}"
    padding: "0 7px"
    height: "22px"
  due-strip:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.cartulina}"
    rounded: "{rounded.pass}"
    padding: "12px 16px"
  free-strip:
    textColor: "{colors.ink}"
    rounded: "{rounded.pass}"
    padding: "12px 16px"
  chip:
    backgroundColor: "{colors.field-white}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    padding: "0 16px"
    height: "44px"
  chip-selected:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.cartulina}"
  field:
    backgroundColor: "{colors.field-white}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.pass}"
    padding: "0 12px"
    height: "48px"
  tab:
    textColor: "{colors.ink-soft}"
    typography: "{typography.tab}"
    height: "48px"
  tab-active:
    textColor: "{colors.ink}"
  sheet:
    backgroundColor: "{colors.cartulina}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sheet}"
    padding: "16px"
    width: "520px"
  toast:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.cartulina}"
    rounded: "{rounded.pass}"
    padding: "6px 6px 6px 16px"
---

# Design System: Talón

Este documento describe lo que está construido en las maquetas (`docs/design/maquetas/`: `talon.css`, `talon.js` y las cinco pantallas). Es el sistema que tiene que seguir la implementación en Next.js. Los tokens del encabezado son normativos. En la implementación van como propiedades CSS en `:root`, con los mismos nombres que usan las maquetas (`--ground`, `--pass`, `--ink`, `--ink2`, `--rule`, `--dash`, `--band`, `--due`, `--t-s`, `--t-b`, `--t-m`, `--t-l`, `--r`, `--shadow`, `--ease`), y cada ciudad suma su propia variable.

## Overview

**Creative North Star: "El pasaje con talón"**

Cada compra del viaje es un pasaje de cartulina apoyado sobre el gris de un hall de aeropuerto o de una terminal de micros. Si la compra tiene plata, lleva a la derecha un talón separado por una línea punteada. El talón dice cuánto falta pagar, y sus agujeros se perforan a medida que pagan. Fuera de eso, el pasaje no decora nada. Lo que no tiene plata no lleva talón, y la marca de un estado nunca es un círculo.

La densidad es la de un horario de bolsillo. Mucha información por pantalla, con jerarquía de peso, tamaño e inversión (tinta sobre cartulina, cartulina sobre tinta). No usa grillas de planilla ni pilas de etiquetas. Los datos se dicen en frases conversadas ("Les falta pagar USD 3.420,03 de USD 5.168,19 cargados"), con fechas naturales y voseo. El color es escaso y siempre significa algo: celeste para el viaje y lo recién cambiado, ámbar para lo que vence y un color por ciudad.

Hay un solo momento animado, la carga de un pago. Los montos cuentan hasta el valor nuevo, los agujeros se perforan uno por uno, el pase queda con borde celeste y aparece "Deshacer". El resto de la app se queda quieta.

**Key Characteristics:**
- Pases de cartulina con sombra corta sobre un fondo gris frío. Sin tarjetas dentro de tarjetas.
- El talón aparece solo donde hay plata. Muestra "Falta X", los agujeros por décimo pagado y "de Y". En una compra sin pagos no va "de Y": sería el mismo monto dos veces.
- Los estados se dicen con palabras y forma, nunca solo con color ni con círculos.
- Barlow para leer, Barlow Condensed para montos, rótulos y pestañas, y Red Hat Mono solo para códigos de reserva.
- Todos los montos llevan moneda, formato es-AR y cifras tabulares.
- Funciona igual en celular, tablet y compu. Las pestañas van abajo en celular y arriba desde 768px.

## Colors

La paleta es casi monocroma (tinta, cartulina y gris de hall), con tres acentos de uso exclusivo y una paleta abierta de colores por ciudad.

### Primary
- **Tinta térmica** (`ink`, #161616): todo el texto principal, el borde de los botones, los agujeros perforados, el foco visible y la superficie invertida (botón sólido, tira "Vence", aviso, error del formulario, chip elegido). La inversión jerarquiza más que el color. En la portada, además, es el fondo a todo el ancho de la sección de durante el viaje: el título va en cartulina, el texto en `rule`, los pases siguen siendo cartulina y las muescas toman el color de la tinta, porque muerden lo que hay detrás.

### Secondary
- **Celeste de banda** (`band`, #5BA4D9): tiene dos usos y ninguno más. (1) Identidad del viaje: la banda de 6px del pase del viaje, el subrayado de la pestaña activa, la barra del logo y `::selection`. (2) La marca de "recién cambiado": el anillo de 2px del pase que acaba de cambiar (`.fresh`), el fondo del pago nuevo en el historial (celeste al 18%), el halo del campo enfocado (celeste al 40%) y el texto "Deshacer" del aviso. Sobre cartulina no alcanza 3:1 (2,61:1), así que nunca es el único portador de un dato. Siempre va acompañado de texto, de un texto oculto o de otra forma.

### Tertiary
- **Ámbar de vencimiento** (`due`, #E8A317): solo para la palabra "Vence…" dentro de la tira de vencimiento, siempre sobre tinta (8,34:1). Aparece únicamente cuando el vencimiento está a 30 días o menos. Si falta más, el vencimiento se dice en una frase normal ("Lo próximo que vence: Hotel RIU, USD 920,23, el 7 de septiembre de 2027").

### Ciudades
- **Paleta por ciudad** (`city-orlando` #7C6BB0 y `city-miami` #D9668A en las maquetas): son ejemplos. Cada ciudad del viaje recibe un color de una paleta fija y lo usa en la banda de 6px de cada día, en el rectángulo de 14×6px junto al nombre de la ciudad y en el tramo del recorrido de noches. El color de ciudad siempre va junto al nombre de la ciudad. Los colores nuevos tienen que mantener al menos 3:1 sobre cartulina (Miami queda justo, en 3,26:1) y distinguirse de `band` y de `due`. En la app la paleta es `--orl`, `--mia`, `--ciudad-3` (#2F8C74), `--ciudad-4` (#B5562E) y `--ciudad-5` (#6E7F2A), asignada en orden de aparición en el recorrido.

### Neutral
- **Gris de hall** (`hall`, #E3E6E4): fondo de la página, de la barra superior y de los agujeros perforados (el agujero deja ver el fondo). También es el relleno de los campos deshabilitados.
- **Cartulina** (`cartulina`, #FBFBF9): la superficie de los pases, de la hoja de pago y de la barra de pestañas en celular, y el texto sobre tinta.
- **Blanco de campo** (`field-white`, #FFFFFF): solo el fondo de campos y chips, para que se lean como algo que se completa.
- **Tinta suave** (`ink-soft`, #4A4F4C): texto secundario, rótulos y pestañas inactivas (8,06:1 sobre cartulina).
- **Filete** (`rule`, #C9CDCA): divisores finos dentro del pase, la perforación del talón y los bordes de campos y chips en reposo. Es decorativo. Nunca lleva información sola.
- **Punteado** (`dash`, #747A76): los bordes punteados que se apoyan sobre el fondo (tiras de días libres, días vacíos, aviso de sin conexión, ítems sin costo), el anillo de los agujeros sin perforar y la etiqueta "Descartada". Da 3,49:1 sobre hall y 4,23:1 sobre cartulina.

### Named Rules
**La regla del uso exclusivo.** El ámbar dice "vence pronto" y nada más. El celeste dice "este viaje" o "esto acaba de cambiar" y nada más. Si un color nuevo no tiene un significado único, no entra.

**La regla del punteado legible.** Todo borde punteado que marca algo (un hueco, un agujero sin perforar, algo descartado) usa `dash`, que llega a 3:1 o más sobre el fondo. `rule` queda para los divisores que no comunican nada.

**La regla de la planilla ajena.** La planilla de la portada es el único material que no es Talón, y se dibuja como planilla: Arial 11 en negro sobre blanco, grilla gris (#d0d0d0 y #dadada), encabezados de fila y columna en gris claro (#f0f0f0), encabezado amarillo (#fde9a9), celdas rosa (#f4cccc) y lila (#d9d2e9), texto rojo (#c00000) y la celda elegida con borde verde (#1e6e42). Esos colores no son tokens: no salen de la planilla, y nada de Talón se viste de planilla. Siempre va al lado de lo que Talón dice en su lugar.

## Typography

**Display Font:** Barlow Condensed (con sans-serif)
**Body Font:** Barlow (con system-ui, sans-serif)
**Label/Mono Font:** Barlow Condensed para rótulos y Red Hat Mono solo para códigos de reserva

**Character:** Barlow es la letra de los carteles de terminal: clara, un poco técnica y cálida a la vez. La versión condensada lleva los montos y los rótulos con la compresión de un pasaje impreso. En Next.js se cargan con `next/font/google` (Barlow 400/500/600/700, Barlow Condensed 600/700, Red Hat Mono 500).

### Hierarchy
- **Display** (700, 30px y 36px desde 1024px, 1.05): el monto principal de una pantalla ("USD 3.420,03"). En la grilla de Días, el número del día usa este estilo a 30px en celular y a 26px en la grilla semanal.
- **Wordmark** (700, 22px, 1.1): el nombre del viaje en la barra y el wordmark "TALÓN" (que va en mayúsculas desde 768px).
- **Title** (600, 19px y 20px desde 1024px, 1.2): el título de cada ítem (pase, día, hoja) y la cuenta regresiva ("Faltan 295 días", en Condensed 700). Las frases principales de plata usan Barlow 500 a este tamaño, con un ancho máximo de 24ch.
- **Body** (400, 16px, 1.45): todo el texto corrido. Es el piso en celular, que se usa a pleno sol.
- **Body chico** (400, 15px, 1.4): datos secundarios dentro de un pase (fechas, "qué incluye", historial de pagos, ítems de la grilla semanal).
- **Tab** (600, 15px, tracking .06em, MAYÚSCULAS): las pestañas.
- **Section** (700, 14px, tracking .08em, MAYÚSCULAS): títulos de sección ("PLATA", "POR DECIDIR") y el encabezado de Días. También es el tamaño de "Vence…" en la tira y de la tabla de comparación.
- **Label** (600, 13px, tracking .03em, sin mayúsculas sostenidas): rótulos chicos ("Pagado", "Falta", "sáb", "Precio total"), nombres de ciudad, etiquetas de estado, el monto "de USD Y" dentro del talón y las notas.
- **Code** (Red Hat Mono 500, 13px, tracking .04em): solo códigos de reserva (`4471023`, `KQ7M2P`).
- **Escala de la portada** (solo en `/` sin sesión, que tiene que convencer): el titular "Chau, planilla." en Condensed 700 de 48 a 96px (`clamp(48px,7.5vw,96px)`, interlineado .96, tracking -.012em); los títulos de sección en Condensed 700 de 38 a 56px (`clamp(38px,4.4vw,56px)`, 1.02); la bajada en Barlow 500 a 19px (21px desde 1024px), y el texto de las secciones en tinta suave, 18px desde 1024px. En el pase gigante, las preguntas van en Condensed 700 a 36px (de 48 a 64px desde 760px) y el monto a 44px (de 52 a 76px). Fuera de la portada esta escala no se usa.

### Named Rules
**La regla de las cifras tabulares.** Todo el cuerpo usa `font-variant-numeric: tabular-nums`, así los montos se alinean y los que cuentan en su lugar no saltan.

**La regla de las mayúsculas.** Solo van en MAYÚSCULAS los títulos de sección, las pestañas, el mes del calendario y el wordmark. Ningún dato, rótulo ni botón.

**La regla del monto entero.** En las listas y las frases de plata, la moneda y el número no se separan: "USD 594,75" lleva un espacio que no se corta (`montoJunto`, `lib/plata.ts`). El renglón se parte antes o después del monto, nunca en el medio.

**La regla de la frase antes que la etiqueta.** Un dato se dice en una frase ("Desde Buenos Aires, en avión · viajan vos y Ana") y no como una pila de rótulos con valor. El rótulo chico existe solo dentro del talón, en la grilla de comparación y en la fecha del día.

**La regla del titular solo.** Ningún titular lleva un rótulo chico encima. En la portada cada sección abre directo con su título grande; el nombre del documento ("Pase de entrada") va en la fila de la marca, no arriba del titular.

## Layout

**Contenedor:** ancho máximo de 1180px, centrado, con 12px de margen lateral en celular y 24px desde 768px. Desde 768px la barra sigue a todo el ancho, pero su contenido se alinea con el del contenedor. Días, que es un calendario, llega a 1440px desde 1024px (y su barra también). Las páginas de formulario (crear o editar un viaje, una reserva o un gasto, "¿Qué querés agregar?" e Integrantes) usan una columna centrada de 720px (`.angosto`): los campos no se estiran al ancho de la pantalla, y desde 768px el botón sólido y "Cancelar" miden lo que su texto, a la izquierda. Los pases van apilados con 12px entre sí. Cada sección abre con su título a 28px arriba y 10px abajo (16px si es la primera).

**Ritmo:** 4, 8, 12, 16 y 24px. Los objetos tocables miden al menos 44px de alto (botones, pestañas en compu, chips, "Deshacer", la cruz de cerrar), y los campos y las pestañas de celular miden 48px.

**Breakpoints:**
- **Menos de 768px (celular):** una columna. La barra superior es sticky, con el logo y el nombre del viaje, y las pestañas quedan fijas abajo, sobre cartulina con filete arriba. Respetan `env(safe-area-inset-bottom)` (el viewport va con `viewport-fit=cover`: sin eso iOS da 0 y quedan bajo la barrita de inicio), y en esas pantallas el cuerpo deja 96px más esa zona libres abajo para no taparse (las que no tienen pestañas dejan 24px). La barra superior suma `env(safe-area-inset-top)` arriba. El cuerpo no fuerza el alto de la pantalla: `100vh` en celular mide más que lo visible con la barra del navegador y hace scrollear páginas cortas.
- **Desde 768px (tablet):** las pestañas suben a la barra, alineadas a la derecha, y aparece el wordmark "TALÓN" con un filete vertical antes del nombre del viaje. Las páginas de dos zonas pasan a dos columnas (Resumen 1.2fr/1fr, Pagos 1.4fr/1fr, Reservas y las compras de Pagos 1fr/1fr). Días muestra dos columnas de días.
- **Desde 1024px (compu):** el título del ítem sube a 20px y el monto a 36px. Días pasa a una grilla semanal de 7 columnas que arranca el lunes. El encabezado ocupa las columnas vacías antes del primer día, y cada día mide al menos 168px de alto. Pagos pone las compras a la izquierda (1.4fr) y los gastos del viaje a la derecha (1fr), cada uno en una sola columna, como un libro de pagos, y los historiales se ven enteros. Mis viajes acomoda las tarjetas en una grilla de columnas de al menos 340px. El título de una página de formulario (`.sec h1`) pasa a Title (Barlow 600, 20px, sin mayúsculas); en Integrantes es Title en todos los anchos, porque encabeza la sección "Viajan" y dos rótulos iguales apilados se leen como una sección vacía. "Cargá un pago" del Resumen mide lo que su texto.

**Pestañas del viaje:** Resumen, Días, Reservas y Pagos. Durante el viaje (del inicio al fin inclusive, según el reloj del teléfono), **Hoy reemplaza a Resumen** en la primera posición y siguen siendo cuatro; en Mis viajes, la tarjeta de un viaje en curso también lleva a Hoy. La pestaña activa se marca con `aria-current="page"`, tinta plena y un subrayado celeste de 3px.

**Hoy:** solo lo de hoy, sin QR y sin "Mañana". El día lo elige el teléfono con su reloj, nunca el servidor: mientras la página hidrata no se ve ningún día (el lugar queda vacío, con alto reservado para que el pie no salte), y al volver a la app otro día cambia solo. Sin conexión abre con un aviso punteado ("Sin conexión. Ves lo que se guardó hoy a las 08:12…"). Los gastos se anotan igual, con o sin señal. De arriba abajo:
1. **El pase del día**, con la banda de la ciudad (la misma de Días): "Domingo 12 de septiembre" en título y debajo, en tinta suave, "Orlando · día 9 de 15". Una noche sin alojamiento dice "Sin alojamiento" y la banda va en `dash`. Al pie del pase, bajo un filete punteado de 1px en `rule` (sin muescas: no es un talón), va lo gastado: a la izquierda el rótulo "Hoy gastaron" y el monto en Barlow 700 (una línea por moneda), a la derecha el botón sólido "Anotá un gasto", que abre la hoja de Gastos del viaje y se ve también sin conexión. Sin gastos ese día, a la izquierda dice "Todavía no anotaron gastos hoy." en tinta suave. El total incluye lo anotado en el teléfono que todavía no se subió.
2. **Las tiras "Vence hoy"** de los pagos con fecha límite ese día (solo hoy, no los 30 días del Resumen).
3. **Lo del día**, en el orden de Días: un pase por ítem, con la hora en negrita, el título (enlace: un evento va a su reserva y un plan a su día en Días), "· detalle" y "· vínculo" en 15px de tinta suave, las notas en 15px y el lugar con un pin y su enlace a Google Maps (se abre aparte, con el texto oculto "(se abre en Maps)"). Debajo de su ítem va [lo que hay que tener a mano](#lo-que-hay-que-tener-a-mano). Sin ítems, el hueco punteado "Día libre".
4. **"Esta noche"** (título de sección), salvo el último día: un pase con el alojamiento (enlace a la reserva), "Código …" y la dirección con Maps. Sin alojamiento, el hueco con borde de tinta "Sin alojamiento para esta noche".
5. **"Gastos de hoy"** (título de sección), solo si hoy tiene gastos: un pase con la lista de Gastos del viaje (`ul.hist`), sin título, y debajo, en tinta suave, lo que va por categoría ("Comida USD 90,00 · Salidas USD 120,00"). Va después de "Esta noche" (el último día, después de lo del día).
6. **"Por subir"** (título de sección), solo si hay gastos de otros días que están en el teléfono sin subir: el mismo pase y la misma lista, con el día adelante en cada renglón ("sáb 11 de sep · **The Cheesecake Factory** · USD 90,00 · Chiara"). No suma a "Hoy gastaron". Un renglón pendiente o con error se abre también sin conexión.
7. **Al pie**, "Ver el resumen del viaje".

Desde 768px, lo del día queda a la izquierda (1.2fr) y "Esta noche", "Gastos de hoy" y "Por subir" a la derecha (1fr), arrancando a la misma altura; el pase del día ocupa el ancho. Fuera del viaje, en lugar del día va un pase con la banda celeste del viaje que dice "El viaje empieza el sáb 4 de sep" o "El viaje terminó el sáb 18 de sep", con el mismo pie.

**Portada:** el mismo contenedor de 1180px, con 16px de margen lateral en el celular (no 12) y 24px desde 768px. Cada sección deja 32px arriba y abajo, 56px desde 1024px; la sección en tinta, 56px y 80px. En el celular todo va en una columna. El pase gigante se acuesta desde 760px (cuerpo a la izquierda y talón de 340 a 440px a la derecha). Desde 1024px el titular y la bajada comparten fila (el titular a la izquierda, la bajada en 440px a la derecha, alineados abajo), y cada sección pasa a dos columnas, texto 5fr y muestra 6fr con 64px entre ellas; el texto queda pegado arriba (sticky, a 96px) mientras la muestra pasa. La sección de la planilla pone el texto a todo el ancho y debajo las hojas a la izquierda y la comparación en 400px a la derecha.

### Named Rules
**La regla del mismo producto en todas las pantallas.** Ninguna tarea queda atada a un tamaño: lo que se hace en compu se puede hacer en celular. Cambia la disposición, no lo que se puede hacer.

## Elevation & Depth

Casi plano. La profundidad la da la cartulina apoyada sobre el hall, con una sola sombra corta. Lo demás se jerarquiza por inversión (tinta) o por borde punteado (huecos). Los huecos no tienen sombra, porque son espacio vacío sobre el fondo.

### Shadow Vocabulary
- **Cartulina** (`box-shadow: 0 1px 2px rgba(22,22,22,.12), 0 6px 16px -10px rgba(22,22,22,.28)`): todo pase y todo día con contenido.
- **Cartulina levantada** (`box-shadow: 0 2px 4px rgba(22,22,22,.14), 0 12px 22px -12px rgba(22,22,22,.32)` con `translateY(-1px)`): hover de un pase que es enlace.
- **Recién cambiado** (`box-shadow: 0 0 0 2px #5BA4D9` sumado a la sombra de cartulina): el pase que cambió por la última acción.
- **Aviso** (`box-shadow: 0 10px 30px -10px rgba(22,22,22,.5)`): solo el aviso con "Deshacer".
- **Velo de diálogo:** tinta al 45% detrás de la hoja.

### Named Rules
**La regla de la sombra única.** Hay una sola sombra de reposo, y nunca va con sombras duras ni desplazadas.

## Shapes

Las esquinas son apenas suaves, como de cartulina cortada (6px), en pases, botones, campos y tiras. La hoja de pago usa 14px (solo arriba en celular, todas las esquinas desde 768px). Los chips y el atajo "Todo lo que falta" son píldoras. Las etiquetas de estado usan 3px y las barras de ciudad 2px.

La silueta propia es el **pasaje con talón**. El talón mide 140px y lo separa del cuerpo una perforación punteada de 2px en `rule`. Tiene dos muescas semicirculares de 16px arriba y abajo, pintadas del color del hall, que muerden el pase. En Hoy, la misma perforación va en horizontal, con muescas a los costados, para separar un ítem de lo que hay que tener a mano. Ahí no hay agujeros porque no hay plata.

En la portada, el **pase gigante** es la misma silueta a otra escala: banda celeste de 8px (como fondo, para que la recorten las esquinas) y una perforación de 3px en `rule`. En el celular la perforación es horizontal, con muescas de 24px a los costados, y el talón va abajo; desde 760px es vertical, con muescas de 32px arriba y abajo, y el talón va a la derecha.

## Components

### Barra
Va arriba de todo, sobre el hall: la marca (con el wordmark "TALÓN" desde 768px), el nombre del viaje en Wordmark y, dentro de un viaje, la tuerca de Ajustes y las pestañas.
- **La tuerca:** un enlace de 44px a Ajustes del viaje, con un ícono en SVG en línea (el `settings` de Lucide, sin relleno, trazo de 2 y puntas redondas como los demás `.ico`). Va en tinta suave y pasa a tinta en hover. Su nombre accesible es "Ajustes del viaje", y en la compu muestra ese mismo texto como tooltip (`title`).
- **Dónde va:** en el celular, a la derecha del nombre del viaje, con el ícono a 22px; desde 768px, después del nombre y antes de las pestañas, a 20px.
- Es `.solo-red`: sin conexión no aparece.

### Pase
La unidad de todo: una cartulina con sombra corta, 6px de radio y un cuerpo con 14px×16px de relleno y 4px entre filas. Puede llevar arriba una **banda** de 6px: celeste para el viaje o el color de la ciudad para un día de Hoy. Un pase que es enlace tiene un chevron de 16px a la derecha y se levanta 1px en hover. Nunca contiene otro pase. La comparación de opciones es un solo pase con columnas. El pase del viaje, debajo de quiénes viajan, dice "Lo próximo: mar 14 de sep, 15:00 · Check-in Hotel RIU" (un enlace de 44px al día en Días; no aparece cuando el viaje terminó).

### Talón
- **Cuándo va:** solo en lo que tiene plata. En cada compra con costo dice "Falta" (rótulo), "USD 1.545,60" (Barlow 700, 16px), la fila de 10 agujeros y "de USD 2.305,76" (13px). En el total cargado de una moneda (Resumen y Pagos) dice "Pagado", el porcentaje, los agujeros y lo pagado.
- **Ancho:** 140px; en la ficha de una reserva a partir de 768px mide 172px, con el monto en el tamaño medio (19px, 20px desde 1024px).
- **Total:** el de la compra más sus extras. El talón, los totales y "lo que falta" usan ese total. Un cobro programado no cuenta como pagado hasta su fecha, así que el talón sigue diciendo "Falta".
- **Cuándo NO va:** en reservas sin costo cargado (llevan "Sin costo cargado · Agregá el costo"), en las que todavía no tienen precio (dicen "Todavía sin precio", en tinta suave), en el pase del viaje, en el pase de Hoy, en los días, en las opciones por decidir, en lo que hay que tener a mano, en lo descartado ni en los gastos del viaje, que ya están pagos.
- **Pago completo:** con `.done`, el talón cambia "Falta…" por "Pago completo" y quedan los 10 agujeros perforados.
- **Redondeo:** el porcentaje y los décimos se redondean, pero nunca muestran 100% ni 10 agujeros mientras falte algo (99% y 9 como máximo). Lo pagado de más en una compra no descuenta lo que se debe en otra.

### Agujeros
Son 10 círculos de 10px con 2px de separación, en una fila, y cada uno es un décimo pagado. Llevan `aria-hidden`, porque el texto del talón dice lo mismo.
- **Sin perforar:** anillo punteado de 1,5px en `dash`, con el centro de cartulina.
- **Perforado:** anillo sólido de tinta de 2px, con el centro del color del hall y una sombra interior (`inset 0 1px 2px rgba(22,22,22,.45)`). Es un agujero que deja ver el fondo. El círculo lleno o vacío no significa nada más en toda la app.

### Etiquetas de estado
Los estados de reserva se dicen con palabras.
- **Reservada:** no lleva marca. Es el estado normal.
- **Opción:** vive en la sección "Por decidir", dentro de la tabla de comparación.
- **Descartada:** etiqueta punteada en `dash` de 22px de alto con la palabra "Descartada" en tinta suave, más el título tachado (1,5px) en tinta suave. Va plegada en un desplegable ("Otros hoteles que miraron para Miami (2)") con "Volver a opción".

### Tiras
- **Vence:** una tira de tinta con 6px de radio y 12px×16px de relleno. Lleva "Vence hoy" (o el plazo en palabras) en ámbar (Condensed 600, 14px), después una frase en cartulina ("**Hotel RIU** · faltan USD 920,23") y un chevron. Es un enlace a la compra y solo aparece a 30 días o menos. Si lo que falta ya lo cubren cobros programados, no hay tira: no hay nada que hacer.
- **Días libres / huecos:** borde punteado en `dash`, sin relleno y sin sombra ("**15, 16 y 17 de sep** · Miami" y, a la derecha, "3 días libres"); con 4 o más días seguidos dice el rango ("**4 al 18 de sep**"). Un día libre es información, no alerta, y cada tira es un enlace: lleva al día en Días ("Días libres" y "Noches sin alojamiento" siguen en la sección Huecos, una tira por grupo de días seguidos de la misma ciudad). Si todas las noches tienen alojamiento, se dice con una tilde y una frase ("Todas las noches tienen alojamiento."). Una noche sin alojamiento es un problema: la misma tira punteada pero con borde de tinta, "Noches sin alojamiento: **vie 17 de sep**" y "Agregá un alojamiento" (enlace al alta). En el recorrido, esas noches son un tramo punteado en `dash` con "Sin alojamiento".
- **Sin conexión:** la misma forma punteada en `dash` (1,5px, 6px de radio, 10px×14px de relleno), sin fondo ni sombra, con la nube tachada de 16px y "**Sin conexión.** Ves lo que se guardó hoy a las 08:12. Para cargar o cambiar algo, necesitás conexión." en el cuerpo. Va arriba de todo, con 16px de margen arriba, en las cuatro páginas que se guardan en el teléfono (Hoy, Días, el detalle de una reserva y Mis viajes), con `role="status"`. Aparece cuando el teléfono no tiene red o cuando la página es una copia guardada (se armó más de 30s antes de abrirla), y se va sola cuando vuelve la red, sin recargar: si la página era una copia, pide los datos de nuevo y lo que edita vuelve con lo de ahora.
  - **Sin conexión no se edita nada:** con `data-sin-red` en `<html>` se esconde todo lo que tiene `.solo-red`: la tuerca de Ajustes, "Creá un viaje", "Salí de tu cuenta", la carga rápida y el agarre de Días (lo escrito y sin enviar no se pierde: vuelve con la red) y, en el detalle, el link al gasto, los pagos, "Agregá el costo", "Agregá algo incluido", "Eliminá" y "Subí un voucher o QR" en los vouchers y las acciones del pie. Días, además, no abre la hoja ni arrastra. La portada de Mis viajes también se esconde, porque sin red sale rota. Un script en `<head>` pone el atributo antes de pintar si el navegador ya está sin red.
  - **Hoy** termina su aviso con "Los gastos que anotes se suben cuando abras Talón con señal." en vez de "Para cargar o cambiar algo, necesitás conexión.". Es la excepción a lo de arriba: "Anotá un gasto" no lleva `.solo-red` y queda visible. Lo que se anota sin señal se guarda en el teléfono y se sube solo cuando vuelve. Un gasto que ya se subió no se abre sin conexión (se ve como texto).
  - **"Salí de tu cuenta"** primero intenta subir lo pendiente, hasta 5 segundos. Si quedan gastos, un diálogo pregunta "Tenés {n} gastos que todavía no se subieron. Si salís, se pierden." con Cancelar y "Salí igual".
  - En Hoy, debajo de cada link a Maps va "El mapa necesita conexión" en 15px de tinta suave. El link queda.
- **Sin costo cargado y Todavía sin precio:** usan la misma forma punteada.

### Recorrido de noches por ciudad
Es una fila de tramos separados por 3px. Cada tramo es una barra de 6px con radio de 2px, en el color de la ciudad, con el nombre debajo (Condensed 13px). El ancho es proporcional a las noches (`flex: N`). Lleva `role="img"` y una descripción completa ("Recorrido: 2 noches en Miami, 8 en Orlando y 4 en Miami").

### Botones
- **Shape:** esquinas suaves (6px), al menos 44px de alto, 16px de relleno lateral, borde de tinta de 1,5px y Barlow 600 a 16px.
- **Sólido:** tinta con texto en cartulina. Va en la acción principal de cada lugar ("Cargá un pago", "Cargá el pago", "Agregá una reserva"). En hover pasa a `--ink2` (tinta suave).
- **Contorno:** cartulina con texto en tinta. En hover se invierte a tinta. Las transiciones duran 150ms y solo cambian el color.
- **Atajo punteado:** píldora con borde punteado de tinta, de 44px de alto ("Todo lo que falta: USD 920,23"). En hover el borde pasa a sólido.
- **Enlace en línea:** subrayado de 1,5px con 3px de separación ("Agregá el costo", "Volver a opción"). Las acciones secundarias o que deshacen algo también van así, para no pesar igual que la principal: "Pasala a opción" junto a "Editá la reserva", "Generá un link nuevo" debajo de "Copiá el link", "Eliminá la reserva".

### Chips
Son radios nativos ocultos con una píldora de 44px encima: fondo blanco y borde `rule` en reposo, tinta con texto en cartulina cuando están elegidos. El foco se dibuja sobre la píldora. Van en un `fieldset` con su rótulo como `legend` y saltan de renglón cuando no entran. El `legend` no es un hijo más de la grilla de `.field`, así que lleva su propio margen de 6px abajo: queda a la misma distancia de los chips que un rótulo de su caja, y junto a un campo de fecha ("Fecha del pago" y "Pagó") los dos rótulos quedan a la misma altura. Sirven para elegir uno entre pocos: quién pagó (con nombres de verdad, nunca "Tu pareja"; uno mismo es "Vos"), "Es una opción / Ya está reservada", "Solo ida / Ida y vuelta", "Cómo se paga" y la categoría de un gasto del viaje (obligatoria: ninguna viene elegida). Un chip elegido se cambia por otro, pero no se desmarca: si hace falta "ninguno", es una opción más ("Otros").

### Campos
Tienen el rótulo arriba (Condensed 13px), a 6px de una caja blanca de 48px, borde `rule` de 1,5px y 6px de radio, con texto a 16px (que evita el zoom de iOS). Un rótulo dice el dato y, si es opcional, "(opcional)"; lo que hace falta explicar va en una ayuda debajo de la caja, en tinta suave de 15px y atada al campo con `aria-describedby` (no adentro del rótulo). Así es el nombre de un transporte: "Nombre (opcional)" y, debajo, "Si lo dejás vacío, se arma con el recorrido: Buenos Aires → Miami.", suelto y dentro de un paquete. Al enfocarlos, el borde pasa a tinta con un halo celeste de 3px. Deshabilitados, toman el fondo del hall. El selector usa una flecha propia y no la del navegador. Los montos usan `inputmode="decimal"` y, al salir del campo, se reescriben en formato es-AR. Las casillas (`.check`) son un checkbox nativo de 20px en tinta con su frase al lado, en una fila de 44px ("Todavía no tiene precio", "Es un extra: suma al total de la compra").

### Campo de fecha
Desde y Hasta son independientes, y el calendario solo los llena juntos. Está armado con React Aria (`components/Fecha.tsx`), siempre en es-AR y con 24 h. La fecha y la hora van en campos separados: la hora es el campo de hora de abajo. Solo los tramos de la lista de un transporte (ver Formulario de reserva) llevan la hora adentro del rango.
- **Caja:** la de los campos (blanca, 48px, borde `rule` de 1,5px, 6px de radio y halo celeste al enfocar). Adentro van los segmentos "dd/mm/aaaa" (y "hh:mm" cuando lleva hora) a 16px: vacíos en tinta suave, el que tiene el foco en celeste. A la derecha va el botón "Elegí en el calendario", de 44px, con un calendario `.ico`. Tocar la caja fuera de un segmento abre el calendario; tocar un segmento lo edita.
- **Segmentos en el iPhone:** se reconocen por `data-type` y su valor se lee del texto, nunca del rol ni de `aria-valuenow`: en iOS React Aria los pasa de `spinbutton` a `textbox` y deja `aria-valuenow` vacío. Así, tocar la hora en el iPhone la edita y no abre el calendario. Lo prueba el proyecto `iphone` del e2e (WebKit con `navigator.platform = 'iPhone'`).
- **Rango:** Desde y Hasta van en una sola caja, con su rótulo chico adentro. En celular son dos renglones de 48px separados por un filete `rule`, con el botón del calendario a la derecha de los dos. Desde 768px van en un solo renglón, en dos mitades iguales: el filete vertical cae en el centro de la caja (alineado con el hueco entre los dos campos de hora de abajo) y el botón del calendario queda dentro de la mitad de Hasta. Vale para todos los rangos: reservas, partes de un paquete, tramos de la lista y crear o editar un viaje. Cada uno se escribe y se manda por separado, así que un rango a medio llenar se guarda tal cual. Al elegir en el calendario, cada extremo conserva su hora (00:00 si no tenía) y, si lleva hora, el foco queda en la hora de Desde. Los errores van debajo de la caja, como en los demás campos.
- **Calendario:** una cartulina con sombra corta, 6px de radio y 12px de relleno, que nunca es más ancho que la pantalla menos 24px. En la página es un popover pegado a su campo. **Dentro de una hoja** no flota: se monta en el campo y va en el flujo, justo debajo, y la hoja crece para darle lugar (en la segunda columna de una fila, como el Día del plan, se alinea contra el borde derecho). Es a propósito: React Aria ubica mal un popover dentro de un `<dialog>` centrado (le suma a la izquierda lo que la hoja está corrida de la pantalla), el calendario caía corrido y la hoja se desplazaba hasta vaciarse. Así el campo y el calendario se ven enteros y el resto de la hoja no se mueve. El mes va en Condensed 15px, en mayúscula y con .06em, entre "Mes anterior" y "Mes siguiente" (44px). Los días de la semana van en rótulo chico en tinta suave ("lun mar mié…"). Los días son cuadrados de 44px y nunca círculos, porque el círculo es del agujero:
  - **Hoy:** aro de tinta de 1,5px.
  - **Elegido (y los extremos del rango):** tinta con texto en cartulina.
  - **Entre medio del rango:** celeste al 30%.
  - **Fuera del mes:** no se muestra.
  - **Fuera del viaje (solo en los rangos de las reservas, partes de paquete y tramos):** apagado, en tinta suave y peso normal; los días del viaje van en tinta y semibold. Es solo el estilo: se pueden enfocar y elegir igual.
  - **Deshabilitado:** en `dash`.
  - **Foco:** el contorno de siempre.
- **Mes inicial:** un campo vacío abre el calendario en el mes del inicio del viaje; en "Creá un viaje", en el mes actual. Si Desde ya tiene fecha, abre ahí; si solo la tiene Hasta, en la de Hasta.
- **A medio escribir:** al salir de un campo con segmentos vacíos, se manda lo que se ve. Si solo falta la hora, va 00:00 (como en el calendario); si falta otra parte, el campo queda sin fecha.
- **Movimiento:** el popover entra con opacidad y un traslado de 4px en 200ms con `--ease`; dentro de una hoja, solo con opacidad, porque el traslado le cambia el scroll a la hoja. Con movimiento reducido aparece de golpe.

### Campo de hora
Es la caja de la fecha con los segmentos "hh:mm" de 24 h y sin calendario (`components/Hora.tsx`): cursor de texto, vacía muestra "--:--" en tinta suave. Manda `'HH:MM'` o nada. Al salir con un segmento vacío queda sin hora, aunque React Aria recuerde la última completa: lo que se manda es lo que se ve. Las horas son locales y sin zona horaria. En una reserva, 00:00 quiere decir "sin hora", así que una hora guardada en 00:00 se ve vacía al editar.

### Formulario de reserva
Es una columna de grupos con rótulo de sección ("LO BÁSICO", "CUÁNDO", "PLATA", "DETALLES"), separados 28px, con el botón sólido "Guardá la reserva" y "Cancelar" al pie.
- **Lo básico:** "Grupo de opciones (opcional)" aparece solo en una opción (en una reservada se manda oculto, para no borrarlo). Ciudad, Proveedor (o Empresa) y "Código de reserva" van en una columna en celular y en una fila de tres desde 768px.
- **Detalles, en un paquete:** el texto libre se llama "Qué más incluye (uno por línea)", porque lo incluido con fechas va en su propio grupo "QUÉ INCLUYE".
- **Cuándo, con rango:** el rango es solo de fechas, con los rótulos de cada tipo ("Check-in" y "Checkout", "Retiro" y "Devolución", "Encuentro" y "Hasta", "Empieza" y "Termina", "Válida desde" y "Válida hasta", y "Desde" y "Hasta" en un extra). Debajo van dos campos de hora, en una columna en celular y lado a lado desde 480px: "Hora de check-in (opcional)" y "Hora de checkout (opcional)", "Hora de retiro (opcional)" y "Hora de devolución (opcional)", "Hora de encuentro (opcional)" y "Hora de fin (opcional)". El paquete, el parque y el extra no llevan hora. Si a un extremo del mismo día le falta la hora, se comparan solo las fechas.
- **Qué incluye, en un paquete nuevo:** cada parte es un recuadro punteado en `rule` (`fieldset.panel`) con "Tipo", "Nombre" y "Ciudad" y, debajo, los campos de "Cuándo" del formulario suelto de ese tipo (`PartesPaquete.tsx`):
  - **Alojamiento, alquiler de auto y excursión:** el rango con los rótulos de su tipo y sus dos horas opcionales.
  - **Parque y extra:** el rango, sin horas. En un extra las fechas son opcionales.
  - **Transporte:** "Medio" debajo del tipo, "Nombre (opcional)" con su ayuda, y lo de un transporte suelto: "Tipo de viaje" y la Ida y la Vuelta (reusa `CamposTransporte` con el prefijo `incluidas.N.`). No lleva Desde/Hasta: las fechas salen de los tramos. Como la parte ya es un recuadro punteado, la Ida y la Vuelta no llevan otro: son una sección con un filete arriba y su leyenda en rótulo chico.
  - Se pide lo mismo que en el formulario suelto (un transporte necesita el medio, de dónde sale, adónde llega y el día de salida), y los errores van en el campo de la parte. Al cambiar el tipo cambian los campos, pero Nombre y Ciudad conservan lo escrito.
  - Cada parte termina en "Eliminá" (`aria-label` "Eliminá la parte N"), y al pie va el atajo punteado "Agregá algo incluido". Las partes que ya existen se editan desde su propia ficha.
- **Lo incluido, en orden:** en Reservas, en la ficha del paquete y en "Qué incluye" al editarlo, por el día de inicio (sin mirar la hora); en el mismo día, en el orden de las secciones de Reservas (transporte, alojamiento, alquiler de auto, parque, excursión y extra), y después por título. Lo que no tiene fecha va al final (`porDiaYTipo`, `lib/reservas/agrupar.ts`). En la lista del paquete cada parte lleva su tipo en rótulo chico ("alojamiento", "extra"). En Reservas, hasta 1023px, esa lista va en una franja a todo el ancho del pase, debajo del título y del talón, separada por un filete punteado en `rule` donde termina la perforación (el talón pierde la muesca de abajo). Desde 1024px la columna alcanza: la lista vuelve debajo del título y el talón va a todo el alto.
- **Extra:** el tipo para lo que no es transporte, alojamiento, paquete, auto, parque ni excursión (el seguro de viaje, el alquiler de un cochecito). En "¿Qué querés agregar?" va en el último grupo, "Otros", con la línea "Seguro de viaje, cochecito o lo que quieras tener anotado.". Su formulario es el de siempre, sin campos propios: Nombre, "Es una opción / Ya está reservada", Ciudad, Proveedor y Código de reserva opcionales, Desde y Hasta opcionales (se guarda sin fechas), "Plata" con "Todavía no tiene precio" y "Cómo se paga" (sin "Se paga en el alojamiento"), y los detalles. En Reservas va en la última sección, "EXTRAS", con talón si tiene gasto o "Todavía sin precio" si no tiene precio; en Pagos y Resumen es una compra más (categoría "Otros"), y puede ser una parte de un paquete. No aparece en Días ni en Hoy.
- **Cuándo, en un transporte:** los chips "Tipo de viaje" ("Solo ida" / "Ida y vuelta", arranca en "Solo ida"). Cada sentido es un `fieldset.tramo`: un recuadro punteado en `rule` con 12px de relleno y su leyenda en rótulo chico ("Ida", "Vuelta"). Adentro:
  - "Sale de" y "Llega a", en una columna en celular y lado a lado desde 480px.
  - "Hora de salida (opcional)" con "Día de salida", y "Hora de llegada (opcional)" con "Día de llegada (opcional)". Hora y día van lado a lado en cualquier ancho: la columna de la hora mide lo que su rótulo más largo, que no se parte, y las dos filas se alinean por subgrid.
  - "Número de vuelo o servicio (opcional)".

  El día de llegada se completa con el de salida y se puede cambiar (un vuelo que llega al día siguiente). La vuelta aparece al elegir "Ida y vuelta" y arranca con "Sale de" y "Llega a" de la ida al revés. En un transporte, "Proveedor" se llama "Empresa", y el nombre, si queda vacío, sale de los tramos ("Buenos Aires ⇄ Miami", "Buenos Aires → Miami"). Una conexión guardada o más de dos tramos abren la lista de siempre: un recuadro punteado por tramo, con el rango de salida y llegada con hora, "Eliminá el tramo N" y "Agregá otro tramo".
- **Plata:** "Precio" y "Moneda" lado a lado, y la casilla "Todavía no tiene precio", que los esconde (sirve para cualquier tipo y estado). Con precio, "Ya está reservada" y sin gasto todavía, aparece "Cómo se paga", con chips y, debajo, el campo de la forma elegida:
  - **Falta pagarlo** (arranca elegido): "Fecha límite de pago (opcional)".
  - **Ya está pago:** "Fecha del pago" (arranca en hoy) y los chips "Pagó". Guarda un pago por el total.
  - **Se cobra solo:** "Fecha del cobro", que tiene que ser después de hoy. Guarda un cobro programado por el total.
  - **Se paga en el alojamiento:** solo en un alojamiento. No pide fecha: vence el día del check-in, que se calcula al leer (si cambia el check-in, cambia el vencimiento). En Pagos y en la ficha se ve como "Se paga en el alojamiento, al llegar el sáb 4 de sep", entra en la tira a 30 días o menos y se marca o desmarca al editar el gasto ("Se paga en el alojamiento: vence el día de llegada").

  La reserva y su pago se guardan todo junto o nada. Una reserva que ya tiene gasto muestra el precio de solo lectura y "El monto vive en Pagos".
- **Hoja de Ya la reservé:** "Ya la reservé" en una opción con precio y sin gasto (en Opciones sueltas, en la tabla de comparación y en la ficha) abre una hoja "Ya reservaste {nombre}" con "Cuesta USD 920,23.", "Cómo se paga" y el botón sólido "Ya la reservé". El foco arranca en el chip elegido. Sin precio, "Ya la reservé" la marca con un toque. Sin JavaScript, el formulario de siempre la marca reservada con "Falta pagarlo" y sin fecha límite.

### Hoja (`dialog`)
Es un `<dialog>` nativo abierto con `showModal()`. En celular sale desde abajo, ocupa todo el ancho (máximo 520px y 92vh) y tiene 14px de radio arriba. Desde 768px queda centrada con todas las esquinas redondeadas. Va sobre cartulina, con el título a 19/20px y una cruz de cerrar de 44px. Su cuerpo se monta al abrir, así que cada apertura arranca con estado nuevo. Abre el foco en el primer campo útil y, al cerrar, lo devuelve a quien la abrió. Al pie van Cancelar, "Eliminá …" si se está editando, y el botón sólido. La hoja de pago:
- Elige la moneda de la compra.
- Muestra "Falta USD X de USD Y" (al editar, sin contar el pago que se edita).
- Pide la equivalencia solo si la moneda es distinta, con "Todavía no lo sé".
- Ofrece "Todo lo que falta".
- Pone la fecha (arranca en hoy) al lado de los chips "Pagó".
- Pregunta "Qué pagás (opcional)", con el ejemplo "Equipaje, seña, segunda cuota…".
- Ofrece la casilla "Es un extra: suma al total de la compra" solo en la moneda de la compra. Un extra en otra moneda no existe.
- Con una fecha posterior a hoy (o al editar un cobro programado), suma la casilla "Se cobra solo en esa fecha".
- Dice en vivo lo que va a pasar ("Cargás USD 100,00. Suma USD 100,00 al total: la compra pasa a USD 3.300,00. Después de este pago faltan USD 3.200,00.", "Queda programado: cuenta como pagado el dom 22 de ago.", "Con este pago, la compra queda paga.", "Ojo: es USD X más de lo que falta.").
- Muestra los errores en una caja de tinta con `role="alert"`.
- En la compu, Cancelar y el botón sólido van a la derecha. En celular ocupan el ancho por partes iguales.

### Hoja del plan
Es la hoja de pago con los campos de un plan (`app/viajes/[viajeId]/dias/HojaPlan.tsx`). Se abre al tocar un plan, con el foco en el título, y al cerrar devuelve el foco al plan. Su cuerpo se monta al abrir, así que cada apertura arranca con estado nuevo. Campos, en este orden: "Título", "Hora (opcional)" y "Día" (lado a lado en cualquier ancho, la hora en 112px), "Lugar (opcional)", "Notas (opcional)" y "De qué reserva es (opcional)" (las reservadas, y la que ese plan ya tiene vinculada aunque haya dejado de estarlo, para que guardar no lo desvincule; una incluida dice "(en {paquete})"). La hora es un campo de 24 h con la caja de las fechas (`components/Hora.tsx`) y el día es el campo de fecha de siempre. Al pie: Cancelar, "Eliminá el plan" y el botón sólido "Guardá los cambios". Guardar y eliminar avisan con la cinta ("Plan guardado: {título}.", "Plan eliminado: {título}."); solo eliminar tiene Deshacer. Los errores van en su campo y la hoja queda abierta; si la otra persona borró el plan, dice "Ese plan ya no está." y el plan se va de la lista.

### Compra y lista de pagos
Cada compra de Pagos es un pase con talón, ordenado por fecha de vencimiento. Arriba va el título (enlace al gasto) y "Alojamiento · 4 al 6 de sep". Debajo, el vencimiento: "Vence el mar 7 de sep" o, si falta y la compra no está paga ni cubierta por cobros programados, el enlace en línea "Agregá la fecha límite". Si tiene extras, una línea de 15px los desglosa ("USD 3.200,00 + Equipaje USD 100,00"). Después va la lista (`ul.hist`, con un filete punteado arriba), "Pagado de más: …" si corresponde y el botón "Cargá un pago" (con `aria-label` "Cargá un pago a {compra}", para distinguirlos). `/pagos?pagar={compra}` abre la hoja de esa compra al llegar, con su pase a la vista y el foco de vuelta en su botón al cerrar, y saca el parámetro de la URL: así funciona "Cargá un pago" del Resumen, con la compra que vence primero (o, si ninguna tiene fecha límite, la primera sin pagar). Algo que hay que pagar y no es una reserva (un seguro de viaje en cuotas) se carga con "Agregá algo por pagar", junto al total de "Total cargado"; su pantalla se llama igual y "Qué es" trae el ejemplo "Seguro de viaje". Lo que ya se pagó en el momento va en Gastos del viaje.
- **Algo por pagar sin precio:** el formulario de un gasto sin reserva (al crearlo y al editarlo) tiene la casilla "Todavía no tiene precio", la misma frase que en las reservas. Marcada, esconde "Total" y "Moneda"; "Qué es" sigue siendo obligatorio y "Fecha límite de pago (opcional)" sigue. Un gasto con pagos no puede pasar a no tener precio: "Tiene pagos cargados: eliminalos primero o dejale el precio.". Al cargarle el precio, pasa a ser una compra con talón.
- **Todavía sin precio (N):** un desplegable junto al total de "Total cargado", debajo de "Sin costo cargado (N)" y arriba de "Agregá algo por pagar", con la misma forma que "Sin costo cargado" (`.nocost`: cada fila es una tira punteada en `dash`). Junta los gastos sin precio y las reservas marcadas "Todavía no tiene precio". Cada fila dice el nombre en negrita y, en tinta suave, el rango de la reserva ("· 4 al 6 de sep") o, en un gasto, "· vence el sáb 4 de sep" si tiene fecha límite; enfrente, el enlace "Agregá el precio", que lleva a editar el gasto o la reserva. No es una compra: no lleva talón, ni "Cargá un pago", ni entra en la tira "Vence". No suma a "Total cargado" ni a lo que falta, y la nota de los totales (Pagos y Resumen) lo cuenta: "No incluye 2 reservas que todavía no tienen precio." si son solo reservas y "No incluye 2 compras que todavía no tienen precio." si hay algún gasto. "Sin costo cargado" sigue siendo solo para las reservas a las que nunca se les cargó costo.
- **Orden de la lista:** primero los cobros programados todavía futuros, después el último pago hecho y los anteriores, del más nuevo al más viejo. En celular los anteriores se pliegan: el botón de texto "Ver los N pagos anteriores" ("Ver el pago anterior" si es uno), alineado con la lista y con `aria-expanded`, los despliega ahí mismo y pasa a decir "Ocultá los pagos anteriores". Desde 1024px se ven todos y el botón no está. Sin pagos dice "Todavía no hay pagos.".
- **Un pago:** una fila tocable de 44px que abre la hoja para editarlo. El monto va en negrita (con el concepto, si tiene: "USD 100,00 · Equipaje (extra)"; un extra sin concepto dice "Extra") y abajo, en tinta suave, "7 jul 2026 · Vos". En otra moneda suma "= USD X" o "sin equivalencia: no resta todavía". Un cobro programado que ya llegó a su fecha suma "Cobro programado: cuenta como pagado desde el 22 de ago". En hover se subraya el monto. El pago recién cargado se resalta en celeste al 18%.
- **Un cobro programado futuro:** la misma fila con un borde punteado de 1,5px en `dash`, porque marca algo que todavía no pasó: "**Se cobra solo el dom 22 de ago: USD 594,75**", con el concepto abajo si tiene. Uno cargado desde "Cómo se paga" no tiene quién pagó y no lo dice.
- **Próximo cobro programado:** el primero de todos se dice en una frase en tinta suave dentro del pase del total (en Resumen y en Pagos), bajo un filete punteado: "Airbnb Sunny Isles Beach cobra solo USD 594,75 el dom 22 de ago." (dice quién cobra: Talón no cobra nada). En Resumen, las frases que se siguen ahí ("Lo próximo que vence…", el cobro, "No incluye 2 reservas que todavía no tienen precio.") comparten un solo filete.
- **En la ficha de una reserva:** el mismo historial, con "Vence el …" y un solo enlace al gasto: "Agregá la fecha límite" si falta, si no "Editá el gasto".

### Gastos del viaje
Los gastos del día (Top Golf, The Cheesecake Factory) viven en Pagos, en la sección "GASTOS DEL VIAJE", debajo de las compras. Ya están pagos y no suman a lo que falta, así que no llevan talón.
- **Sin gastos:** un hueco punteado en `dash` (`.free`) con "Todavía no anotaron gastos del viaje." y el botón "Anotá un gasto del día", que nunca se parte en dos renglones. Es sólido desde que empieza el viaje; antes va en contorno, porque todavía no es lo principal de la página.
- **La lista:** un pase por día, del más nuevo al más viejo (dos columnas desde 768px), con el día como título ("sáb 11 de sep") y la lista de siempre (`ul.hist`). Cada renglón es un botón de 44px que abre la hoja: "**Top Golf** · USD 120,00 · Vos", con el concepto en negrita, que se subraya en hover.
- **El total:** al pie, uno por moneda, en la frase grande de plata: "Gastaron **USD 210,00** en el viaje". Debajo, en tinta suave, lo que va por categoría: "Comida USD 90,00 · Salidas USD 120,00". Después, 12px abajo, "Anotá un gasto del día". No entra en "Les falta pagar" ni en el talón del total.
- **La hoja:** "Anotá un gasto del día" o "Editá el gasto", con "Qué fue" (ejemplo "Top Golf", con el foco), "Monto" y "Moneda" (arranca en la del viaje), "Día" (arranca en hoy si hoy está dentro del viaje y, si no, vacío; el calendario abre en el mes del viaje), los chips "Pagó" y los chips "Categoría", que es obligatoria y no viene elegida: Comida, Salidas, Compras, Transporte y Otros. Al final, "Foto del ticket (opcional)": sin foto, el botón de contorno "Sumá la foto del ticket" (cámara o fototeca del celu); con foto, una miniatura de 56×72px (al tocarla se agranda y se achica), "Se sube junto con el gasto." (o "Ya está subida." si ya está en la base) y los enlaces "Cambiala" y "Sacala". Al pie (`.foot.tres`), en el celular, "Cancelar" y "Anotá y seguí" arriba y el sólido "Anotá el gasto" a todo el ancho abajo; desde 768px, los tres en una fila. Al editar, en lugar de "Anotá y seguí" va "Eliminá el gasto", y el sólido dice "Guardá los cambios". "Anotá y seguí" deja la hoja abierta con Día, Moneda y Pagó, limpia lo demás y vuelve el foco a "Qué fue"; arriba avisa "Anotado: Top Golf, USD 120,00." y no tiene Deshacer. "Anotá el gasto" cierra y avisa con la cinta y Deshacer ("Gasto anotado: Top Golf, USD 120,00."; sin red suma " Se sube cuando abras Talón con señal."). Eliminar también avisa con la cinta y Deshacer. Si quien abrió la hoja ya no está (el hueco del primer gasto, o la fila eliminada), el foco pasa a "Anotá un gasto del día".
- **Primero en el teléfono:** todo gasto nuevo se guarda en el teléfono y de ahí se sube, con o sin señal. Mientras no llega a la base, su renglón es punteado en `dash` (`li.prog`, como un cobro programado) y lleva debajo, en 15px de tinta suave, "Se sube cuando abras Talón con señal" (sube solo con Talón abierto). Si la base lo rechazó para siempre, el borde pasa a tinta (`.falla`) y dice "No se pudo subir: {motivo}". Tocarlo abre la hoja para corregirlo o eliminarlo, también sin conexión.
- **El ticket:** un gasto con foto lleva al final de su renglón un ícono de ticket de 16px en tinta suave (`.tk`, con el texto "con foto del ticket" para lectores de pantalla).

### Aviso con deshacer
Es una cinta de tinta fija abajo (encima de las pestañas en celular, a 24px del borde desde 768px, con 520px de ancho máximo) y `role="status"`. Dice "Pago cargado en Disney: USD 300,00." y tiene "Deshacer" en celeste subrayado. Se va solo a los 9s, pero no se va mientras el puntero o el foco estén encima, y a los 4s de salir. Cada aviso arranca su cuenta, aunque repita el texto del anterior (dos planes movidos al mismo día). Deshacer revierte el pago y devuelve el foco a quien abrió la hoja. Si el Deshacer falla, hay dos caminos:
- **No llegó** (sin red; en Días, también un error del servidor que se puede reintentar): la cinta dice "No pudimos deshacerlo. Probá de nuevo." y Deshacer queda, con el foco, para probar otra vez.
- **Llegó, pero ya no se puede** (por ejemplo, "Ese plan ya no está."): la cinta se reemplaza por ese error y el foco pasa al mensaje, para que no caiga en el cuerpo de la página.

Un aviso que aparece con el foco adentro no arranca su cuenta de 9s hasta que el foco sale.

### Tabla de comparación de opciones
Es un solo pase con una tabla de ancho fijo (14px) y una columna por opción, separadas por filetes punteados. Cada atributo se nombra con un rótulo en una fila de ancho completo ("Precio total", "Auto", "Incluye", "Retiro", "Devolución"). La mejor de una fila se dice con palabras ("la más barata"). Al pie hay un botón de contorno "Ya la reservé" por columna, con `aria-label` que nombra la opción ("Ya la reservé: Hostal en Sol"; en un celu angosto se parte en dos renglones), y una frase que avisa que las otras pasan a descartadas y que se puede volver atrás.

### Lo que hay que tener a mano
Es lo que se muestra en la puerta (en Universal, el número de confirmación y el apellido se escriben en un tótem). Va en Hoy, debajo del primer ítem del día que sale de una reserva o está vinculado a una reservada, una sola vez por reserva y por día (el checkout y la devolución del auto no lo llevan: el código se muestra al llegar, no al irse), dentro del pase de ese ítem: lo separa una perforación horizontal de 2px en `rule`, con muescas de 16px del color del hall a los costados y sin agujeros. Adentro, alineado a la izquierda y con 10px entre cosas:
- El rótulo "Confirmación" y, debajo, el código en Red Hat Mono a 30px (36px desde 1024px), que se corta donde haga falta y se selecciona entero de un toque.
- "A nombre de {titulares}", si están cargados.
- Cada imagen adjunta, entera, con 4px de radio, filete `rule` y como mucho el 70% del alto de la pantalla.
- Cada PDF como botón de contorno "Abrí {nombre}", que lleva a la página del adjunto.

Una incluida en un paquete muestra sus titulares y adjuntos, nunca los del paquete; si no tiene código propio, muestra el del paquete (es el que piden en el mostrador). Sin código, titulares ni adjuntos (una entrada que va en la Wallet), no hay bloque. No hay QR generado: un QR, si lo hay, es una imagen adjunta.

### Día
Es un pase con la banda de 6px del color de su ciudad. En celular, la fecha va en una columna de 64px y en la grilla semanal, en línea. Cada ítem es una fila de 44px tocables (una lista de React Aria). Los que salen de una reserva son enlaces con un texto oculto "(de una reserva)" y la hora en negrita cuando la hay; los planes propios abren la hoja del plan. Un día sin planes es un hueco punteado sin sombra, con "Día libre" y "Agregá un plan".
- **Ciudad del día y encabezado:** la ciudad de un día es la de su noche; si esa noche no tiene alojamiento (o es el último día), la de la noche anterior, y si tampoco hay, "Sin alojamiento". El encabezado de Días lo cuenta todo y dice la regla: "15 días: 5 en Miami y 10 sin alojamiento. La ciudad de cada día sale de dónde duermen esa noche; si esa noche no tiene alojamiento, de la anterior.".
- **Carga rápida:** "Agregá un plan", al pie de cada día del viaje, se vuelve un campo con el placeholder "10:00 Magic Kingdom" y el foco adentro. Cada Enter carga un renglón (hora opcional al principio, y el resto es el título) y deja el campo vacío para el siguiente. El renglón aparece al instante con el estado ocupado. Escape cierra el campo y devuelve el foco al botón; con texto sin enviar, el campo no se cierra solo. Un renglón que no se entiende se dice debajo del campo, con `role="alert"` y atado al campo con `aria-describedby`. En la compu, el botón aparece al pasar el mouse o con el foco en los días que ya tienen planes; sin mouse se ve siempre.
- **No se guardó:** si el servidor no recibe el renglón, la fila queda con borde punteado de tinta (como la noche sin alojamiento), dice "No se guardó: {renglón}" con su hora, si la tiene ("No se guardó: 10:00 Cena"), y suma dos botones de texto, "Reintentá" y "Eliminalo". Como la fila cambia sin que nadie la esté mirando, lo mismo se anuncia en una región en vivo oculta (`aria-live="polite"`, una por página). Ninguno de los dos deja el foco en el aire: Reintentá lo pasa a la fila y Eliminalo, al campo o al botón del día.
- **Mové …:** cada plan guardado tiene un agarre de 44px a la derecha, con seis puntos y el nombre accesible "Mové {título}". Se ve solo con el foco en la fila o en él, para no ensuciar la lista; con teclado es la manera de arrastrar. Con mouse se arrastra la fila entera y en el celular, con pulsación larga (la fila sigue scrolleando). Los eventos de reserva no se arrastran.
- **Arrastre:** el plan que se mueve baja a opacidad .5. El lugar donde cae se marca con una línea `--band` de 2px entre filas y, si cae en la lista, con un contorno `--band` de 2px alrededor de la lista del día destino. Un plan con hora no se reordena dentro de su día: la hora manda. Al soltarlo en otro día aparece el aviso "Plan movido al {día}." con Deshacer. Si falla, el plan vuelve a su lugar y el aviso dice "No pudimos mover el plan. Probá de nuevo."; si la otra persona lo borró, dice "Ese plan ya no está." y el foco va al "Agregá un plan" de su día.
- **Sin hora:** entre eventos con hora manda la hora. Sin hora, el checkout y la devolución del auto van al principio del día; la salida, la llegada y la excursión, después de los que tienen hora; y el retiro del auto y el check-in, al final. "Lo próximo" sale de los mismos días, así que un vuelo sin hora va antes que el check-in de ese día. Un ida y vuelta se ve como dos viajes, aunque sea en el día.
- **Día sin ciudad:** si esa noche no tiene alojamiento, la banda es de `dash` y el rótulo de ciudad dice "Sin alojamiento".
- **Fuera de las fechas del viaje:** lo que viene de una reserva o un plan fuera del rango (el vuelo que sale la víspera) va en un grupo aparte, debajo, con el título de sección "Fuera de las fechas del viaje". Cada día lleva el mes junto a la fecha, no tiene banda ni ciudad, ni "Agregá un plan", y no recibe planes arrastrados. Sin ítems, no se muestra.
- **Foco:** al cerrar la hoja o al deshacer, el foco vuelve al plan, en el día donde quedó. Si el plan se borró (o lo borró la otra persona con la hoja abierta), va al "Agregá un plan" de su día; en "Fuera de las fechas", que no lo tiene, a otra fila del mismo día y, si no queda ninguna, al título del viaje. Si el usuario ya siguió con otra cosa, no se le quita.

### Entrada (`/login`)
Es un solo pase de 440px como máximo, centrado en la compu y a 14px de los bordes en el celular (respetando la safe-area). La banda celeste de 6px es fondo y no borde, para que la recorten las esquinas. Arriba dice qué es Talón y, pasando la perforación, están los dos pasos a la vista. No tiene barra ni pestañas.
- **Cabecera:** a la izquierda, la marca a 34px y "Talón" en Condensed 700 22px en mayúsculas (wordmark); enfrente, "Pase de entrada" en Condensed 700 14px con .08em, en mayúsculas y en tinta suave. Es el nombre del documento, no un rótulo encima del título, y va en la misma fila que la marca. Debajo, a 26px, el titular en Condensed 700 de 32 a 40px (`clamp(32px,10.2vw,40px)`) en tres renglones fijos ("Tus viajes," / "con lo que falta pagar" / "y lo que toca hoy") y la bajada "Reservas, pagos y el día a día, en un lugar. También sin conexión." en tinta suave.
- **Con una invitación** (`next` empieza con `/invitacion/`): el titular es "Te invitaron a un viaje" y la bajada, "Entrá con tu mail y te sumás: las reservas, los pagos y el día a día, en un lugar."
- **Perforación:** la misma de "Lo que hay que tener a mano" (2px punteada en `rule`, muescas de 16px del hall). Es la única línea que cruza el pase.
- **Paso 1, "1. Tu mail":** el número es `aria-hidden`, así que el nombre accesible es "Tu mail". Campo de 52px y un solo botón sólido de 52px, "Mandame el código" ("Enviando…" mientras sale). Es un `<form action>` no controlado: anda aunque el JS no haya cargado. Al salir bien se pliega a "Te mandamos un código a **{mail}**" con "Cambiá el mail" debajo, que lo vuelve a abrir con el mail escrito y el foco adentro. Si se pide de nuevo, dice "Te mandamos otro código a".
- **Paso 2, "2. El código que te llega":** seis casillas de 52px en Red Hat Mono 24px. Son `span` `aria-hidden` que reflejan un único `<input>` real y transparente encima (`inputMode=numeric`, `autoComplete=one-time-code`), así andan pegar, el autocompletado del código y el lector de pantalla. Antes de mandar el mail las casillas esperan punteadas en `dash` y tenues (.45). Ya activas, cada número deja su casilla con borde de tinta y fondo blanco, y la que sigue lleva el halo celeste del foco. Lo que no es número se descarta ("123 456" pegado entra entero). Con el sexto número entra solo, sin botón; lo avisa la ayuda "Escribí los 6 números: al completarlos, entrás.", que pasa a "Entrando…" mientras se verifica. Un código malo dice "Ese código no es o ya venció.", vacía las casillas y deja el foco. Debajo: "¿No te llegó? Fijate en spam o mandalo de nuevo". Si el reenvío falla, el código anterior sigue valiendo y el paso 2 queda abierto con el error.
- **Errores:** el `.err` de siempre (tinta invertida), del ancho de su texto para que no se confunda con un botón. Un link del mail vencido llega con "Ese link ya se usó o venció. Pedí un código nuevo."
- **Sin Google:** se entra solo con mail y código. Google se sacó antes del deploy: en la app instalada del iPhone abría Safari y la sesión quedaba allá, y en cada login pisaba el nombre general con el de Google.
- **El mail** ("Tu código para entrar a Talón") empieza por el código en grande; el link queda como alternativa para la compu o el navegador del teléfono.
- **El nombre** (`/nombre`): el mismo pase, con la misma cabecera (`CabezaPase`). El titular es "¿Cómo te llamás?" y la bajada, "Así te ven quienes viajan con vos.". Pasando la perforación hay un solo campo, "Tu nombre" (52px, hasta 60 letras, con el foco adentro), y el botón sólido "Guardar" ("Guardando…" mientras guarda). Aparece una sola vez, al entrar con una cuenta sin nombre, antes de ir a donde iba (también a una invitación). Sin nombre dice "Poné tu nombre.". Al guardarlo, pasa a los viajes donde quedó el pedazo del mail o el nombre anterior; donde pusiste otro, no lo toca.
- **Cambiar el nombre:** al pie de Mis viajes, arriba de "Salí de tu cuenta" (a 4px, como un solo bloque), va "Entrás como **{nombre}** · Cambiá tu nombre" en tinta suave de 15px, centrado, y el nombre corta donde haga falta (`overflow-wrap:anywhere`). El link abre `/nombre?next=/` con el nombre escrito y, como ya hay uno, debajo del pase aparece "Dejalo como está" (un `.linkbtn` centrado, a 14px del pase). Sin nombre no aparece: ahí no hay salida.
- **El nombre en cada viaje:** en Integrantes, desde tu fila de "Viajan" (ver [Pase de invitación](#pase-de-invitación-integrantes)), con la ayuda "Solo cambia en este viaje." en tinta suave. Es el apodo con los amigos o el nombre de siempre con la familia: el nombre general no lo pisa.

### Mis viajes sin viajes
Cuando no hay viajes, Mis viajes es un pase de bienvenida: el mismo pase de la entrada (cartulina, banda celeste de 6px como fondo, sombra corta y la perforación con muescas). Va en la columna de siempre en el celular, a 16px de la barra, y desde 768px centrado a 520px y a 40px de la barra. Con viajes, la pantalla no cambia.
- **Arriba de la perforación:** el titular en Condensed 700 de 40px, "Hola, {nombre}." y "Armá tu primer viaje": en el celular en tres renglones fijos ("Hola, Chiari." / "Armá tu" / "primer viaje"), desde 768px en dos. Sin nombre, solo "Armá tu primer viaje". Debajo, en tinta suave (hasta 40ch desde 768px), "Cargás las reservas y los pagos, y Talón te dice qué falta pagar y qué toca cada día."
- **Abajo, tres pasos** en una lista numerada, separados por un filete punteado en `rule`: "**1. Creá el viaje**", con "Nombre, fechas y adónde van." en tinta suave y el botón sólido de 52px "Creá un viaje" a todo el ancho del pase; "**2. Sumá a quien viaja con vos**" ("Le mandás un link y entra con su mail.") y "**3. Cargá reservas y pagos**" ("Cada compra lleva su talón con lo que falta pagar."). Los pasos 2 y 3 van en tinta suave y son texto: dicen lo que viene, sin botón.
- **Debajo del pase,** a 16px, la tira punteada (`.free`, 15px): "**¿Te invitaron a un viaje?** Abrí el link que te mandaron: entrás directo y el viaje aparece acá.", para quien entra antes de abrir la invitación.
- **Al pie,** como siempre, "Entrás como **{nombre}** · Cambiá tu nombre" y "Salí de tu cuenta".
- **Una invitación vencida:** el aviso "Ese link de invitación ya no sirve. Pedile uno nuevo a quien organiza el viaje." (tira punteada) va arriba del pase, a 16px de la barra; desde 768px, en la columna de 520px del pase, a 40px de la barra, y el pase a 16px debajo.
- **Sin conexión:** se esconden "Creá un viaje", "Cambiá tu nombre" y "Salí de tu cuenta" (`.solo-red`); el pase queda.

### Portada (`/` sin sesión)
Es lo que ve quien no tiene sesión en `/`; con sesión, `/` sigue siendo Mis viajes. Cuenta Talón contra la planilla con las piezas de la app tal cual (pases, talones, tira "Vence", día con banda de ciudad, tira punteada, aviso sin conexión) y el viaje de ejemplo Orlando + Miami, sin nombres ni códigos. No tiene pestañas ni precio. Las muestras no hacen nada: sus botones no responden.
- **Barra:** la marca con el wordmark "TALÓN" en todos los anchos y, a la derecha, "Entrá" (botón de contorno, a `/login`).
- **Arriba:** el titular "Chau, planilla.", la bajada y el pase gigante con las dos preguntas. Del lado del cuerpo, "¿Qué toca hoy?" con la ciudad, la fecha (y "· día 9 de 15" desde 760px), lo del día en Barlow 600 de 28px (de 32 a 44px desde 760px) y, desde 760px, "Esta noche: …" bajo un filete punteado. Del lado del talón, "¿Qué falta pagar?", el monto y "de USD 5.168,19 cargados". Como todo talón, dice solo plata.
- **Agujeros grandes:** los del pase gigante, 10 de 22px (de 22 a 26px desde 760px) con 5–6px de separación. Sin perforar, anillo punteado de 2,5px en `dash`; perforado, anillo de tinta de 3px con el hall adentro y la sombra interior más honda (`inset 0 2px 4px rgba(22,22,22,.45)`).
- **El mail suelto:** debajo del pase gigante, los mismos pasos de la entrada sin el pase ni la perforación: "Tu mail" y "Mandame el código" (en fila desde 760px, el botón del ancho de su texto), y debajo, en tinta suave, "Entrás con tu mail y un código. Sin contraseña.". El paso del código no se ve hasta que sale el mail; ahí aparecen las seis casillas en el mismo lugar.
- **Secciones,** cada una con su título grande sin rótulo encima y una muestra: "De fórmulas a frases." (la planilla de pagos y la del calendario y, al lado, cada celda con lo que Talón dice en su lugar: la celda arriba y el pase, la frase o el día debajo, separados por un filete punteado), "Todo el viaje, en un lugar." (un solo pase con las diez cosas, en dos columnas desde 1024px), "Cada compra, con su talón." (la tira "Vence" y tres pases con talón), "El viaje, día por día." (septiembre en cuadrados de 52px con la banda de 5px de su ciudad; los días sin planes, punteados en `dash`) y "Lo de hoy, a mano." en tinta.
- **La planilla:** en el celular solo la de pagos, cortada contra el borde derecho y desvanecida; desde 1024px las dos, la del calendario corrida 60px. Es `aria-hidden`: lo que dice ya está en las frases de al lado.
- **Cierre:** "Sumá a quien viaja con vos." y el pase de entrada entero, con el titular como `h2` ("Tu próximo viaje," / "sin planilla."). Desde 1024px, el texto a la izquierda y el pase de 440px a la derecha.
- **Pie:** "TALÓN" en Condensed 700 de 18px y "Talón anota lo que hacés afuera: no reserva, no paga ni cobra." en tinta suave, centrados.

### Pase de invitación (Integrantes)
Integrantes sigue siendo una columna `.angosto`, con "‹ Ajustes del viaje" y el título "Integrantes" (en Title en todos los anchos). Tiene dos piezas: el pase de invitación, que solo ve quien organiza, y "Viajan". Si estás solo en el viaje, primero va el pase y después "Viajan"; con dos o más, primero "Viajan" y, 28px debajo, el pase. Quien no organiza ve solo "Viajan".
- **El pase:** el de la entrada, a todo el ancho de la columna. En la cabecera, a la izquierda el nombre del viaje en Condensed 700 (19px; 20px desde 1024px) y enfrente "Pase de invitación" en el estilo de "Pase de entrada". Debajo, a 22px, el titular "Sumá a quien viaja con vos" en Condensed 700 de 34px (en dos renglones fijos en el celular; 40px y en uno desde 768px) y la bajada "Le mandás este link: entra con su mail y queda en el viaje." en tinta suave.
- **Pasando la perforación:**
  - **El link,** sin `https://`, en un `input` de solo lectura con la caja de los campos (48px) en tinta suave, cortado con "…" y con el rótulo oculto "Link de invitación": se lee y se selecciona, no se escribe.
  - **"Compartí el link":** botón sólido de 52px con el ícono de compartir, que abre el menú de compartir del teléfono (`navigator.share`, con el nombre del viaje y el link). Aparece solo donde hay ese menú y la pantalla se toca con el dedo (`pointer: coarse`): Chrome y Edge en Windows también tienen `navigator.share`, y en la compu va el armado de la compu. En el servidor y al hidratar no está.
  - **"Copiá el link":** en contorno debajo de "Compartí el link". Donde no hay menú de compartir, es el botón sólido de 52px; desde 768px va en la misma fila que la caja del link, a su derecha y de 48px. Al copiar dice "Copiado" por 2 segundos.
  - **"Generá un link nuevo",** enlace en línea, con "(el anterior deja de andar)" en tinta suave al lado. Pide confirmación ("¿Generamos un link nuevo? El link anterior deja de funcionar.").
- **"Viajan"** (título de sección) es un pase con una fila por integrante, separadas por un filete punteado en `rule`:
  - El nombre en Title (19/20px) y, al lado, en tinta suave de 15px, "vos · organiza", "vos" u "organiza". En el celular eso va contra el borde derecho; desde 768px, pegado al nombre.
  - Quien organiza ve "Eliminá del viaje" (enlace en línea, con la confirmación "¿Eliminamos a {nombre} del viaje?") en la fila de cada integrante que no organiza.
  - En tu fila, el enlace "Cambiá tu nombre en este viaje" es el `<summary>` de un `<details>`, así anda sin JavaScript. Despliega ahí mismo "Tu nombre en este viaje" con el foco, la ayuda "Solo cambia en este viaje." y "Guardá" (sólido, del ancho de su texto) y "Cancelar". Al guardar se pliega y el nombre nuevo queda en la fila; Cancelar lo pliega y devuelve el foco al enlace.
  - **En el celular** el enlace va debajo del nombre. **Desde 768px**, como en la maqueta de la compu, va a la derecha de su fila, a la altura del nombre, y el nombre deja ese lugar libre (si es largo, se parte antes); el campo se abre debajo del nombre, a todo el ancho.

### Movimiento: el único momento animado
En la app, al cargar un pago y solo entonces:
1. Los montos y el porcentaje cuentan en su lugar desde el valor anterior hasta el nuevo, en 700ms con curva expo-out.
2. Cada agujero nuevo se perfora con un `clip-path` circular que crece en 450ms con `cubic-bezier(.16,1,.3,1)`. Van escalonados cada 90ms.
3. El pase de la compra y el del total quedan con el anillo celeste, y el pago nuevo queda resaltado en celeste al 18% con el texto oculto "Nuevo:".
4. Aparece el aviso con "Deshacer". Al deshacer, todo vuelve a su valor sin animar.

La portada tiene su propio momento, que no está en la app: al cargar la página, los tres agujeros perforados del pase gigante se perforan uno por uno con la misma animación (`punch`, 500ms con `--ease`), a los 350ms y después cada 140ms. Con movimiento reducido no se anima: ya están perforados.

Con `prefers-reduced-motion: reduce`, los valores cambian de golpe, los agujeros aparecen perforados, y el anillo, el resaltado y el aviso se mantienen. Las demás transiciones son funcionales y cortas: la hoja y el aviso entran subiendo 28px en ~300ms, el pase se levanta en 200ms, el chevron del desplegable gira y los botones cambian de color en 150ms. Con movimiento reducido se apagan todas.

## Do's and Don'ts

### Do:
- **Do** poné moneda en todo monto ("USD 920,23", "ARS 450.000,00"), en formato es-AR con dos decimales y cifras tabulares.
- **Do** mostrá un total por moneda. Si hay pesos y dólares, son dos totales.
- **Do** escribí las acciones en voseo e imperativo: "Cargá un pago", "Agregá una reserva", "Anotá un gasto del día", "Abrí voucher.pdf", "Deshacer".
- **Do** hablale en singular a quien viaja solo: "Te falta pagar USD 920,23 de USD 920,23 cargados.", "Ya pagaste USD 300,00.". Con dos o más, "Les falta" y "Ya pagaron".
- **Do** decí "este dispositivo" y no "este teléfono" para lo guardado sin conexión ("Guardado en este dispositivo: hoy a las 08:12"): también se usa en la compu.
- **Do** decí "Eliminá" para quitar algo ("Eliminá el pago", "Eliminá el tramo 2", "Eliminalo"), y "Eliminá del viaje" para una persona ("¿Eliminamos a Chiara del viaje?").
- **Do** usá fechas naturales: "sáb 4 de sep", "4 al 18 de septiembre de 2027", "el 7 de septiembre de 2027". En el historial de pagos va la forma corta "7 jul 2026".
- **Do** preguntá cuando un monto es ambiguo. "450,000" muestra "¿Quisiste decir 450.000? Acá la coma separa los centavos." y no se guarda hasta corregirlo.
- **Do** dejá marcado lo que cambió (anillo celeste, pago resaltado) y ofrecé "Deshacer" después de cada carga.
- **Do** dale foco visible a todo lo interactivo: contorno de tinta de 2px con 2px de separación, y halo celeste en los campos.
- **Do** dale a los estados una palabra o una forma: "Descartada" y el título tachado, agujero perforado o anillo punteado, borde punteado para un hueco.
- **Do** usá texto oculto (`.vh`) donde la forma no se lee: "(de una reserva)", "Nuevo:", "(se abre en Maps)", y un `aria-label` en el recorrido y los botones repetidos.
- **Do** decí la verdad sobre el total: "Total cargado", "No incluye las 3 reservas que todavía no tienen costo cargado." y "No incluye 2 reservas que todavía no tienen precio." (o "2 compras", si hay algo por pagar sin precio). Un cobro programado no es un pago hasta su fecha, y un extra suma al total.

### Don't:
- **Don't** le pongas talón a algo sin plata, ni le des al talón otro significado (cuenta regresiva, "dormís en", datos del viaje).
- **Don't** uses círculos llenos o vacíos para estados de reserva ni para nada que no sea un décimo pagado.
- **Don't** uses el ámbar fuera de la tira de vencimiento, ni la tira para vencimientos a más de 30 días o ya cubiertos por cobros programados.
- **Don't** escribas "Borrá", "Sacá" ni "Sacalo".
- **Don't** mezcles los gastos del viaje con lo que falta pagar de las compras.
- **Don't** sumes ni conviertas monedas distintas, y no consultes cotizaciones.
- **Don't** muestres 100% o el talón completo mientras falte un centavo.
- **Don't** pongas mayúsculas sostenidas en datos, rótulos o botones. Quedan solo para títulos de sección, pestañas, el mes del calendario y wordmark.
- **Don't** apiles rótulos sobre cada dato ni uses fechas de aerolínea ("04 SEP 2027").
- **Don't** pongas un pase dentro de otro pase.
- **Don't** supongas un vuelo: nada de códigos de aeropuerto ni de "embarque". El medio se nombra ("en avión", "Avión", "micro").
- **Don't** bajes el cuerpo de 16px: 15px queda para datos secundarios y 13px solo para rótulos. Tampoco hagas objetos tocables de menos de 44px de alto.
- **Don't** pongas un rótulo chico arriba de un titular.
- **Don't** uses los colores de la planilla fuera de la planilla, ni la muestres sin lo que Talón dice en su lugar.
- **Don't** escribas como si Talón hiciera algo que no hace. Talón anota: no reserva, no paga ni cobra, no manda avisos y no importa nada solo. Por eso una reserva hecha afuera se marca con "Ya la reservé", nunca con "Reservá".

## Pendientes conocidos

- **Logo chico:** `brand/talon-mark.svg` se usa a 28px en la barra, y a ese tamaño los tres agujeros y las rayas se empastan. Falta una versión simplificada para 28–32px (y para el favicon).
- **Cierre "talón completo":** cuando una compra queda paga, hoy solo cambia el texto a "Pago completo" y se ven los 10 agujeros. Falta el momento de cierre.
- **Marca de ejemplo en la portada:** "Ejemplo: Orlando + Miami", en el pase gigante, usa hoy la forma de la etiqueta "Descartada" (punteada en `dash`), que en la app significa otra cosa. No es una regla: falta una forma propia o decirlo en la bajada.
- **Columna angosta en celular:** el talón de 140px deja unos 210px para el cuerpo del pase a 390px, y las frases de plata se cortan en muchas líneas.
