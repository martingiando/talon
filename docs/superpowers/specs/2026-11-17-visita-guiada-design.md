# Visita guiada: cinco pasos la primera vez que alguien entra a un viaje

Fecha: 2026-11-17. El usuario la pidió para que quien llega por primera vez sepa qué hace cada cosa y dónde está. La propuesta se mostró en el Artifact "Visita guiada de Talón" (https://claude.ai/artifact/1x12D2s5Vj9uaZLsomeaFd), compartido con la Product Owner. El usuario contestó "Me parece perfecto, la idea está muy bien" y sumó un pedido: que la visita pueda crecer con funciones nuevas sin repetirle a nadie lo que ya vio.

Las decisiones marcadas **(decisión mía)** no salieron de ellos. Son propuestas que se pueden corregir.

## Intención

Quien entra a Talón por primera vez no sabe que las reservas se cargan a mano, qué hay en cada pestaña ni que el equipaje está detrás de un ícono. Una visita corta, que se pueda saltar, se lo muestra sobre la pantalla real.

**No es:** un tutorial por pantalla, un centro de ayuda ni un aviso de novedades.

## Enfoques

- **A. React Joyride 3.2.0 con el globo propio de Talón.** Es la librería de visitas más usada para React, soporta React 19 (peer `16.8 - 19`) y deja reemplazar el globo por un componente propio. Resuelve el foco del teclado, el recorte iluminado, el scroll al objetivo y la ubicación del globo (usa Floating UI).
- **B. Driver.js.** No es de React: habría que conectarlo a mano. Tampoco suma nada que A no tenga.
- **C. Hecha a mano.** El recorte, el scroll, la ubicación del globo y el foco atrapado son justo lo difícil.

**Elegido A.** El usuario prefiere una librería conocida cuando el problema no es trivial. Shepherd.js e Intro.js quedaron afuera porque piden licencia paga para uso comercial.

## Diseño

### Los pasos

Cada paso tiene un **id fijo**, un objetivo marcado con `data-visita="<id>"` y su texto. El orden es este:

| id | Objetivo | Título | Texto |
|---|---|---|---|
| `reserva` | El botón "Agregá una reserva" del Resumen | Empezá por acá | Cargá lo que ya reservaste por tu cuenta: el vuelo, el hotel, las entradas. Talón no reserva ni paga por vos, solo lo anota. |
| `dias` | La pestaña Días | Días | Cada reserva que cargues aparece en su día, y podés sumar planes como "Aventura Mall". Durante el viaje, la primera pestaña pasa a ser Hoy, con lo que toca ese día. |
| `reservas` | La pestaña Reservas | Reservas | Cada reserva con su código y sus archivos, como el voucher. Las opciones que todavía no están decididas van juntas, para compararlas. |
| `pagos` | La pestaña Pagos | Pagos | Cuánto se pagó y cuánto falta de cada compra. Cada una tiene su talón, que se perfora con cada pago. Cuando pagues algo, anotalo con "Cargá un pago". |
| `equipaje` | El ícono de la lista, arriba, al lado de la rueda | Tu equipaje | Anotá qué va en cada valija y tildalo cuando lo guardes. Solo lo ves vos. |

Los pasos 3 y 4 cambian un poco respecto de la maqueta ("no decidieron" pasó a "no están decididas", y "pagaron" a "se pagó" y "con cada pago") **(decisión mía)**. Así sirven igual para quien viaja solo y para un grupo, que es la regla de DESIGN.md, sin tener que contar a los integrantes.

### Cuándo sale

- Va en el **Resumen** y en **Hoy**, que son las dos puertas de entrada a un viaje. No va en las demás pantallas.
- Al abrir una de esas dos pantallas, Talón arma la vuelta con los pasos que **esa persona todavía no vio** y cuyo objetivo **está en la pantalla**. Si no queda ninguno, no sale nada.
- **Durante el viaje**, en Hoy no está "Agregá una reserva": la vuelta arranca en Días ("1 de 4"). El paso `reserva` queda pendiente y sale solo, "1 de 1", si después abre el Resumen **(decisión mía)**.
- El contador cuenta solo los pasos de esa vuelta: "1 de 5" para alguien nuevo, "1 de 1" para quien ya vio el resto.

### Qué se guarda

- En la **cuenta** (`user_metadata`, clave `visita`): la lista de ids vistos. El dispositivo guarda una copia (`localStorage`, clave `talon-visita`) y solo le pregunta a la cuenta cuando la copia dice que falta algo. No hay cambios en la base.
- Un paso cuenta como visto **en cuanto aparece su globo**. Si alguien se va a la mitad, ve el resto la próxima vez que abra el Resumen o Hoy.
- **Saltar** (o Escape) marca como vistos todos los pasos, también los de pantallas que no llegó a ver. Lo decidió el usuario el 2026-11-17: quien salta en Hoy no ve después "Empezá por acá" suelto en el Resumen.
- Un valor roto o ajeno en esa clave cuenta como "nada visto". Si el dispositivo no deja leer el almacenamiento, la visita no sale, porque no habría cómo recordarla **(decisión mía)**.
- **Regla para el futuro:** un id no cambia nunca después de publicado. Corregir el texto de un paso no lo vuelve a mostrar. Para que todos lo vuelvan a ver, se le da un id nuevo. Una función nueva suma su paso a la lista con un id nuevo: quien ya vio los anteriores ve solo ese, y quien llega por primera vez ve todos.
- Si la misma persona entra desde otro dispositivo, ve solo lo que no vio en ninguno. Al principio era por dispositivo; el 2026-11-17 el usuario pidió pasarlo a la cuenta.

### Cómo se ve

Es el globo de la maqueta aprobada:
- El resto de la pantalla se oscurece con tinta al 60%, y el objetivo queda iluminado con su forma y radio 6px.
- El globo es de cartulina, con la flecha hacia el objetivo. Arriba lleva el contador ("2 de 5", estilo rótulo) y "Saltar" (texto subrayado, `ink-soft`, 44px de alto). Abajo van el título (estilo title), el texto (body) y los botones a la derecha: "Atrás" (`.btn`, no aparece en el primer paso) y "Siguiente" (`.btn.solid`), que en el último paso dice "Listo".
- El ancho es de 380px como máximo y nunca más que la pantalla menos 24px.
- En el celular las pestañas están abajo y el globo va arriba de ellas. Desde 768px van arriba y el globo va abajo. La ubicación la elige la librería según el espacio.
- Tocar fuera del globo no hace nada, y lo iluminado no se puede tocar mientras dura la visita, así nadie sale de la pantalla sin querer **(decisión mía)**.

### Accesibilidad

- El globo es un `alertdialog` modal con nombre (su título) y descripción (su texto). El foco queda atrapado adentro, como hace la librería.
- Escape equivale a Saltar.
- Todo lo que se toca mide 44px o más y tiene el foco visible de siempre.

### Tests existentes

Todos los e2e crean usuarios nuevos, así que la visita les taparía la pantalla. Por defecto cada contexto de Playwright arranca con todos los pasos marcados como vistos, en los puertos 3000 y 3100. Los contextos creados a mano (`browser.newContext`) lo heredan de la config. Los tests de la visita vacían la copia y la cuenta con `fijarVistos`; para simular otro dispositivo, el contexto arranca con `storageState` vacío.

## Fuera de alcance

- Volver a ver la visita. La propuesta era "No, por ahora": si alguien la pide, se suma "Ver la visita guiada" en Ajustes del viaje.
- Un rótulo "Nuevo" en los pasos que vea alguien que ya usaba Talón. Se decide cuando exista el primer paso nuevo.
- Pasos en Mis viajes, Ajustes o Integrantes, animaciones y videos.

## Para el plan

- Cómo se organiza el código, con una condición: los pasos y la lógica de qué falta ver quedan en un módulo sin React, para testearlos con Vitest y para que la config de Playwright lea los ids.
- El `scrollOffset` que deja el paso `reserva` a la vista bajo la barra fija. Se verifica en el iPhone real.
