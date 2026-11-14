# Calendarios con cara de Talón — diseño corto

Fecha: 2026-11-13. Pedido del usuario: los selectores de fecha nativos "no tienen mucho estilo, no parecen de Talón", y al elegir Desde y abrir Hasta, Hasta debería arrancar en la fecha de Desde.

## Intención

Que elegir fechas se sienta parte de Talón (cartulina, tinta, celeste) y no un control del navegador, sin perder lo que hoy funciona bien: un campo cómodo en el celular, el teclado, el lector de pantalla y los formularios que ya validan en el servidor.

## Metas

- Un componente de fecha propio, armado sobre React Aria Components (`react-aria-components` 1.22.x) y estilado con los tokens de `app/talon.css`.
- Los pares Desde/Hasta se eligen en **un solo calendario de rango**: el segundo toque cierra el rango, así que Hasta siempre arranca donde quedó Desde y no puede quedar antes.
- Las fechas con hora llevan la hora **en el mismo campo** (segmentos hh:mm, 24 h).
- Los formularios mandan exactamente lo mismo que hoy (ISO: `2027-09-04` o `2027-09-04T08:10:00`) bajo los mismos `name`. Las acciones del servidor y `leer*` no cambian.
- Un campo vacío abre el calendario en el mes del viaje (inicio del viaje) en todo lo que está dentro de un viaje; en "Creá un viaje", en el mes actual.

## No metas

- Cambiar validaciones, mensajes de error del servidor o el modelo de datos.
- Un selector de hora con ruedas o reloj: la hora se escribe en el campo.
- Ver dos meses a la vez.

## Anti-metas (sería un fracaso aunque funcione)

- Que en el celular quede peor que el nativo: el campo mide 48px, tocarlo en cualquier parte que no sea un segmento abre el calendario, y cada día mide al menos 44px.
- Que deje de andar con teclado o lector de pantalla (React Aria lo resuelve; no hay que romperlo con el estilo).
- Que aparezcan burbujas de validación nativas del navegador: los errores siguen siendo el `<small role="alert">` de siempre.

## Dónde va (6 lugares)

| Lugar | Archivo | Tipo | Granularidad |
|---|---|---|---|
| Viaje: Desde/Hasta | `app/viajes/FormularioViaje.tsx` | rango | día |
| Reserva: Desde/Hasta (con sus etiquetas por tipo: Válida desde/hasta, Retiro/Devolución, Encuentro) | `app/viajes/[viajeId]/reservas/FormularioReserva.tsx` | rango | día para parque, minuto el resto (`TIPOS[tipo].fechas`) |
| Partes de un paquete: Desde/Hasta | mismo, vía `components/Filas.tsx` | rango | minuto |
| Tramos: Sale/Llega | mismo, vía `components/Filas.tsx` | rango | minuto |
| Gasto: fecha límite de pago | `app/viajes/[viajeId]/pagos/FormularioGasto.tsx` | simple | día |
| Pago: fecha | `components/HojaPago.tsx` (controlado con `fecha`/`setFecha`) | simple | día |

## Cómo se ve

```
Desde y hasta
┌──────────────────────────────────────────┐
│ 04/09/2027  →  18/09/2027            [▦] │   48px, blanco, borde rule, 6px
└──────────────────────────────────────────┘
   ┌──────────────────────────────┐
   │ ‹     SEPTIEMBRE 2027      › │   cartulina, --shadow, 6px
   │ lu  ma  mi  ju  vi  sá  do   │   rótulos chicos ink2
   │          1   2   3 [4]▓5▓▓6▓ │   extremos: tinta con texto cartulina
   │ ▓7▓▓8▓▓9▓10▓11▓12▓13▓        │   entre medio: celeste suave
   │ ...                [18]      │
   └──────────────────────────────┘
```

- **Campo:** igual a `.field input` (48px, fondo blanco, borde `--rule` de 1.5px, radio `--r`, 16px). Los segmentos van en el cuerpo tabular, y el placeholder ("dd/mm/aaaa") en `--ink2`. El botón del calendario usa un ícono propio `.ico` y tiene un área de 44px. Con error lleva `aria-invalid`, igual que hoy.
- **Rango con hora en el celular:** "Desde …" y "Hasta …" van en dos renglones dentro de la misma caja, porque en una línea no entran a 390px.
- **Calendario:** va en un popover sobre cartulina con `--shadow` y radio `--r`. El mes va en la condensada, en mayúscula y con espaciado, como las pestañas. Los días miden 44px, con este estilo según su estado:
  - **Hoy:** con aro.
  - **Elegido (extremos del rango):** tinta con texto en cartulina.
  - **Entre medio del rango:** celeste suave.
  - **Fuera del viaje o deshabilitado:** apagado.
  - **Foco:** el contorno de siempre.
- **Movimiento:** el popover entra con `--ease` y respeta `prefers-reduced-motion`.

## Decisiones del cómo (tomadas por mí; corregibles)

- **Idioma:** `I18nProvider locale="es-AR"` envuelve los campos. Así salen los meses en castellano, el orden d/m/a y las 24 h, y la semana arranca como dice es-AR.
- **Celular:** popover bajo el campo, no una hoja desde abajo. La doc de React Aria solo muestra el calendario dentro de `Popover`, así que la hoja sería un camino no documentado.
- **Envío:** `name` en el simple, con `validationBehavior="aria"`.
- **Cómo se arma el rango:** no con el `DateRangePicker` de React Aria, sino con dos `DateField` (uno por extremo, cada uno con su `name`) más un `RangeCalendar` compartido en un `Popover`. El `DateRangePicker` guarda un valor solo cuando tiene los dos extremos, y en reservas y tramos Desde y Hasta son opcionales por separado: editar una excursión con solo "Encuentro" perdería esa fecha. El calendario sigue eligiendo los dos juntos. Si un campo con hora no tenía hora, pone 00:00 y lleva el foco a la hora de Desde.
- **Mes inicial:** `defaultFocusedValue` del `RangeCalendar`/`Calendar`, igual al inicio del viaje cuando el campo está vacío.
- **Dependencias:** se agregan `react-aria-components` y `@internationalized/date` (para pasar del texto ISO a `CalendarDate`/`CalendarDateTime` y volver).
- **Un archivo nuevo:** `components/Fecha.tsx`, con dos exportaciones: `CampoFecha` (simple) y `CampoRango` (par). Las dos reciben `etiqueta`, `name`/`names`, `defaultValue` ISO, `conHora`, `mesInicial` y `error`.
- **Filas:** `Filas` aprende un campo de tipo rango, para tramos y partes.

## Pruebas

- **e2e:** hoy 10 specs hacen `getByLabel('Desde').fill('2027-09-04')`. Pasan a usar un helper en `e2e/ayudantes.ts` que escribe los dígitos en los segmentos. Uno de los e2e elige un rango tocando el calendario, para cubrir "Hasta arranca en Desde".
- **Unit:** test de la conversión ISO ↔ valor de React Aria. Cubre fecha sola, fecha con hora, vacío y texto inválido.
- **Visual:** capturas a 390 y 1280 del viaje nuevo, una reserva con hora, un tramo y la hoja de pago.

## Enfoques considerados

- **A. React Aria Components (elegido por el usuario):** sin estilo propio, todo lo viste Talón. Tiene rango con hora, es accesible y manda ISO en formularios. Costo: la dependencia más pesada y rehacer 6 lugares.
- **B. react-day-picker:** solo el calendario. El campo y el popover los armamos nosotros, y la hora queda nativa. Quedaba a medias, porque la mitad de los campos llevan hora.
- **C. Nativos vestidos:** se estiliza el campo y el color, pero el calendario abierto sigue siendo el del navegador, que es justo lo que no convence.

## Para quien lo construya

- Respetar DESIGN.md: tokens, 44/48px y foco visible.
- Si una decisión de arriba choca con lo que React Aria permite, gana lo que permite y se anota.
- Sin deploy. El server de la red local se reconstruye solo cuando el usuario lo pida, porque su pareja puede estar probando.
