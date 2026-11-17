# Valija: la lista personal de lo que hay que llevar

Fecha: 2026-11-17. Es el "Checklist del viaje" que se eligió traer al MVP (Artifact "Estado de Talón"; el spec de gastos del 2026-11-16 lo dejó para después). La definición salió de la Product Owner y reemplaza la del brief.

Las decisiones marcadas **(decisión mía)** no salieron del usuario. Son propuestas que se pueden corregir.

## Intención

Hoy, para no olvidarse de nada, la organizadora arma un Bloc de Notas con lo que tiene que guardar en la valija y lo va tildando. La Valija reemplaza eso dentro del viaje. Se arma, como mucho, una semana antes de viajar.

## Qué es

- **Personal y privada.** Cada uno arma la suya y nadie más la ve, ni el organizador del viaje. En un viaje de amigos nadie tiene por qué saber qué lleva el otro.
- **Una por persona y por viaje.**
- **Solo cosas para llevar** que no son parte de otro módulo: lentes, cámara de fotos, protector solar, pasaporte, ESTA.
- **Se tilda** lo que ya está guardado, y se puede destildar.

## Qué no es

- Sin fechas ni avisos.
- Sin sugerencias: no viene cargada ni propone nada.
- No es obligatoria: si nadie la usa, no aparece en ningún lado más que en su ícono.
- Nada de lo que ya cubren otros módulos (seguro, vuelos, reservas): eso es una reserva o un extra.
- No se comparte, ni siquiera un renglón suelto.

## Enfoques (dónde se entra)

- **A. Una quinta pestaña "Valija".** A un toque, pero la barra de abajo queda más apretada.
- **B. Un ícono arriba, al lado de la tuerca de Ajustes.** A un toque y sin tocar las pestañas. Queda aparte de las pestañas, que son lo compartido del viaje.
- **C. Un renglón en el Resumen y en Hoy.** Dos toques y la entrada en dos pantallas.

**El usuario eligió B.**

## Diseño

**Datos y privacidad.** Una tabla `valija`: `id`, `viaje_id`, `integrante_id` (el dueño), `texto`, `hecho`, `creado_en`. El dueño es una clave compuesta `(integrante_id, viaje_id)` a `integrantes (id, viaje_id)`, como en `gastos_viaje`, con `on delete cascade`: si a alguien lo sacan del viaje, su lista se borra. RLS en las cuatro operaciones: solo pasa el usuario cuyo `integrantes.usuario_id` es `auth.uid()` para ese `integrante_id`. El organizador no tiene excepción. Es la base la que lo niega, no la pantalla. Lo que se guarda en el teléfono para usar sin señal ya se borra al salir y cuando entra otra cuenta (`Guardado.tsx`), así que ahí tampoco se filtra.

**El ícono.** En `Barra`, al lado de la tuerca, para todos los integrantes. Es un link a `/viajes/<id>/valija` con `aria-label` "Tu valija" y `aria-current` cuando estás ahí. A diferencia de la tuerca, no es `solo-red`, porque la lista se lee sin señal. **(decisión mía)** El ícono es una lista con tildes.

**La pantalla** (`/viajes/<id>/valija`):
- Título "Valija" y la línea "Solo la ves vos.".
- Un campo "Agregá algo para llevar". Enter agrega y deja el campo listo para el siguiente, como la carga rápida de planes en Días. **(decisión mía)** Texto de 1 a 80 caracteres, como el concepto de los gastos.
- Los renglones van en el orden en que se cargaron. Lo tildado queda en su lugar, tachado.
- **Como en el Bloc de Notas:** tocar la caja tilda o destilda; tocar el texto lo edita en el lugar. La Product Owner lo pidió: si para corregir un error de tipeo hay que borrar y volver a cargar, prefiere dejarlo mal escrito. **(decisión mía)** Enter o salir del campo guarda, Escape vuelve al texto anterior, y un texto vacío no se guarda (vuelve al anterior), porque para borrar está el botón.
- Cada renglón se puede borrar.
- **(decisión mía)** Arriba, "Te faltan 3 de 6", o "Está todo" cuando no falta nada. Si la lista está vacía, solo se ve el campo con una línea que explica para qué es.

**Sin señal.** La página entra en `urlsAGuardar` y se lee con lo tildado a la vista. **(decisión mía)** Sin señal no se puede tildar, agregar, editar ni borrar: lo que edita va con `solo-red`, como en el resto de la app, porque la valija se arma en casa.

## Lo que queda afuera (se puede sumar si hace falta)

- Reordenar los renglones.
- Copiar la lista de otro viaje.
- Tildar sin señal.

## Para el plan

- Migración nueva y regenerar `lib/supabase/tipos.ts`, sin `db reset`.
- Tests: la privacidad en la base (otro integrante, también el organizador, no lee ni cambia nada), la lógica de la pantalla y un e2e que agrega, tilda, edita y borra.
- Dónde va el ícono en la barra de escritorio, y que no rompa la barra en un celular chico.
