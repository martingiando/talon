# Borrar la cuenta (y salir de un viaje)

Fecha: 2026-11-19. Es lo único que el usuario y Chiara (Product Owner) trajeron al MVP de la lista de fases de ese día. Las respuestas salen de la página de preguntas (Artifact "Borrar la cuenta en Talón", https://claude.ai/artifact/5q5xUwjJhcq3x4r2wZJrZC) y de la charla posterior.

Las decisiones marcadas **(decisión mía)** no salieron del usuario. Son propuestas que se pueden corregir.

## Intención

Talón no va a quedar solo para ellos dos: se lo van a pasar a amigos y a grupos de amigos. Cualquiera tiene que poder irse y borrar lo suyo. Lo difícil no es la cuenta sino lo que esa persona comparte: nadie del grupo puede perder un viaje, ni lo que se pagó, porque alguien se fue.

De rebote, alguien puede querer bajarse de un viaje sin irse de Talón: "Salí del viaje".

## Objetivos

- Borrar la cuenta desde la pantalla del nombre, viendo antes qué pasa con cada viaje.
- Ningún viaje compartido se pierde ni queda sin organizador.
- Lo que la persona cargó y pagó en un viaje compartido queda, con su nombre.
- "Salí del viaje" en Integrantes.
- Una sola regla para "ya no está en el viaje": borró la cuenta, se salió o lo sacó el organizador.

## Fuera de alcance

- Pasar el rol de organizador sin irse ("No por ahora").
- Período para arrepentirse: se borra en el momento y para siempre.
- Avisos a los demás integrantes, en pantalla o por mail.
- Código por mail o escribir BORRAR para confirmar.
- Bloquear el mismo mail: puede volver a entrar con una cuenta nueva y vacía.

## Anti-objetivos

- Que un grupo pierda un viaje, un voucher o un pago porque alguien borró su cuenta.
- Que cambien los totales o lo pagado de un viaje porque alguien se fue.
- Que quede algo personal: su nombre general, su mail, su equipaje o lo que vio de la visita guiada.
- Textos que prometan algo que no pasa: no decir "les avisamos" ni "podés recuperarla".
- Quedar a medias: con la cuenta borrada y un viaje sin organizador, o al revés.

## Cómo funciona hoy

- Cada viaje tiene un solo organizador, quien lo creó (`integrantes.rol`). Solo esa persona puede borrar el viaje, sacar a alguien y ver o cambiar el link para invitar. El resto puede cargar y cambiar todo lo demás.
- `viajes.creado_por` e `integrantes.usuario_id` apuntan a `auth.users` con `on delete cascade`. Si hoy se borrara la cuenta de un organizador, la base borraría sus viajes enteros, también para los demás. Son las únicas dos referencias a `auth.users` fuera del esquema `auth`.
- Sacar a alguien (`sacarIntegrante`) hace un `delete` de su fila: su equipaje se borra en cascada, y sus pagos y gastos del día quedan con `pagado_por` en null (FK `on delete set null (pagado_por)` en `pagos` y en `gastos_viaje`). El trigger `rotar_link` cambia el link.
- Nadie puede salir solo de un viaje.
- `storage.objects` no tiene FK a `auth.users`: borrar la cuenta no lo traba, y los archivos quedan con un `owner_id` que ya no existe. En cambio, un `delete` directo sobre `storage.objects` lo bloquea `storage.protect_delete`, así que los archivos se borran con la API de Storage, como hace `borrarViaje`.
- `postgres` tiene `DELETE` sobre `auth.users`. Lo verifiqué en local y en la nube el 2026-11-19, con SQL de solo lectura, y en la nube tampoco hay FK de `storage.objects` a `auth.users`. Una función `security definer` puede borrar la cuenta sin la llave de administrador.
- "Salí de tu cuenta" (`components/Salir.tsx`) intenta subir los gastos que quedaron en el teléfono, avisa si queda alguno, borra lo guardado y hace POST a `/salir`.

## Lo que decidieron

**Quien borra su cuenta**

- El botón está en la pantalla del nombre (`/nombre`), a la que se llega desde "Cambiá tu nombre" en Mis viajes.
- Antes de borrar se ve una pantalla con lo que pasa con cada viaje y un botón "Borrar mi cuenta". No hay otro paso para confirmar.
- Se borra en el momento y para siempre.
- Puede volver a entrar con el mismo mail, pero con una cuenta nueva y vacía. Para volver a un viaje compartido, le tienen que mandar el link de nuevo.
- Se borran su nombre general, su mail, su equipaje en todos los viajes y lo que vio de la visita guiada (todo eso vive en la cuenta o en su fila de equipaje).

**Sus viajes**

| El viaje | Qué pasa |
| --- | --- |
| Está solo (nadie más activo en el viaje) | Se borra con todo: reservas, pagos, días, vouchers y portada. |
| Lo organiza, lo comparte y es próximo o en curso | Elige quién sigue organizando, entre los integrantes activos. |
| Lo organiza, lo comparte y ya pasó | Pasa solo al integrante activo que se sumó primero, sin preguntar. |
| Lo organiza otro | Se va del viaje. |

En curso cuenta como "todavía no ocurrió". Lo dijo el usuario: ahí se siguen cargando gastos del día y cambia el plan.

**Lo que deja en los viajes compartidos**

- Las reservas, los planes, los vouchers y la portada quedan como estaban: son del viaje, no de la persona.
- Lo que pagó (pagos de reservas y gastos del día, con sus tickets) queda, con su nombre y "ya no está". Los totales no cambian.
- Los demás no reciben ningún aviso. Simplemente deja de aparecer en Integrantes.

**La misma regla para todos los que ya no están**

Que alguien borre su cuenta, se salga del viaje o lo saque el organizador termina igual: lo que cargó queda, lo que pagó queda con su nombre y "ya no está", su equipaje se borra y el link para invitar cambia.

Si alguien que se salió o al que sacaron vuelve con el link y la misma cuenta, recupera su lugar: sus pagos vuelven a figurar a su nombre, sin "ya no está". Su equipaje no vuelve, porque se borró cuando se fue. Quien borró la cuenta y vuelve con el mismo mail entra como alguien nuevo, porque es otra cuenta.

**Salí del viaje**

- Está en Integrantes, para cualquiera que no esté solo en el viaje. Quien está solo tiene "Borrar viaje" en los Ajustes del viaje **(decisión mía)**.
- Si quien se sale organiza: en un viaje próximo o en curso elige quién sigue, y en un viaje pasado el rol pasa solo al que se sumó primero (la misma tabla de arriba).

**Lo que se da por hecho (aprobado: "de acuerdo con todo")**

- Se puede borrar en cualquier momento, también en medio de un viaje.
- Hace falta señal: el botón es `solo-red`.
- Antes de borrar se suben los gastos del día que quedaron en el teléfono, como en "Salí de tu cuenta". Si quedan gastos sin subir, avisa y no borra. Solo traban los que todavía se pueden subir. Los rechazados (con `error`, por ejemplo "Ya no tenés permiso en este viaje") nunca van a subir, así que no traban y se descartan con la cuenta **(decisión mía)**.
- Después se cierra la sesión y se borra lo guardado en ese teléfono. En otros teléfonos con la misma cuenta, la sesión deja de andar.
- Si quien se va organizaba, el link para invitar cambia.

## Enfoques

**Cómo se borra la cuenta**

- **A. En la base, en un solo paso (elegido, decisión mía; el usuario dejó el cómo en mis manos).** Una función `security definer` hace en una sola transacción los traspasos de organizador, marca a la persona como "ya no está" en cada viaje compartido y borra la fila de `auth.users`. Antes, desde el servidor, se borran los viajes donde está solo con la lógica de `borrarViaje`, porque sus archivos solo se pueden borrar con la API de Storage. No suma secretos a Vercel, y si algo falla la base no queda a medias.
- **B. Con la llave de administrador (`auth.admin.deleteUser`).** Suma a Vercel una llave que saltea RLS, y los pasos van por separado: si uno falla, queda a medias. Descartado.
- **C. Marcar como borrada y que una tarea la borre después.** Contradice "en el momento y para siempre". Descartado.

**Cómo queda "ya no está"**

- **A. La fila de `integrantes` queda, marcada con `se_fue_en` (elegido).** El nombre del viaje sigue en `integrantes.nombre`, y `pagos` y `gastos_viaje` siguen apuntando a esa fila: no se toca ningún pago. `usuario_id` se mantiene, así que quien vuelve con la misma cuenta recupera su lugar (lo decidió el usuario). Solo queda en null cuando se borra la cuenta.
- **B. La fila queda con `usuario_id` en null.** Era la primera versión de este diseño. Pierde el vínculo con la cuenta, y quien vuelve entra como alguien nuevo. Descartado cuando el usuario eligió "recupera su lugar".
- **C. Copiar el nombre en cada pago y gasto, y borrar la fila.** Toca tres tablas y todo lo que muestra quién pagó. Descartado.

## Diseño

### Base de datos (una migración)

- `integrantes.se_fue_en timestamptz`, en null mientras la persona sigue en el viaje. Un integrante está **activo** si `se_fue_en is null` y `usuario_id is not null`. Si conviene no repetir la condición, puede ser una columna generada (lo decide quien construye).
- `integrantes.usuario_id`: sin `not null`, y la FK a `auth.users` pasa a `on delete set null`. Solo queda en null cuando se borra la cuenta. `unique (viaje_id, usuario_id)` sigue: quien vuelve usa su misma fila, y los null de las cuentas borradas no chocan entre sí.
- Toda función o política que compare `integrantes.usuario_id` con `auth.uid()` pasa a pedir además `se_fue_en is null`. Son `es_integrante`, `es_organizador`, la política de update de `integrantes` (si no, quien se fue podría cambiar su nombre en un viaje ajeno) y las de equipaje y valija. Lista para revisar: `grep usuario_id supabase/migrations`.
- `unirse_a_viaje`: si ya hay una fila de esa cuenta con `se_fue_en`, la reactiva (`se_fue_en = null`) en vez de insertar otra. Vuelve como integrante aunque antes organizara, y recibe las secciones de equipaje de entrada, igual que alguien que se suma por primera vez **(decisión mía)**.
- `viajes.creado_por`: sin `not null`, y la FK pasa a `on delete set null`. Sigue con `default auth.uid()`, y la política de insert sigue pidiendo que sea quien crea. El tope de 20 viajes por cuenta cuenta por `creado_por`: un viaje heredado no le suma al nuevo organizador, y eso está bien.
- `privado.irse(p_integrante uuid, p_sucesor uuid)`, la regla única de "ya no está":
  0. Bloquea la fila del viaje (`select … for update`), para que dos personas que se van al mismo tiempo no dejen el viaje sin nadie activo **(decisión mía)**.
  1. Si la fila organiza, el rol pasa a `p_sucesor`, que tiene que ser un integrante activo de ese viaje y no la misma persona. Si `p_sucesor` viene en null, pasa al integrante activo con el `creado_en` más viejo (y, si empatan, el `id` menor). Si no queda nadie activo, sale con error: ese viaje se tenía que borrar.
  2. Borra el equipaje y la valija de esa fila. Ahora la fila queda, y ya no se borran en cascada.
  3. Pone `se_fue_en = now()` y `rol = 'integrante'`. `usuario_id` no se toca.
  4. Cambia el token del link (como `rotar_link`).
- Las RPC de `public` (definer en `privado`, wrapper invoker en `public`, sin `execute` para `anon`, como `regenerar_link`):
  - `sacar_integrante(p_viaje, p_integrante)`: solo para quien organiza, y no sobre su propia fila. Llama a `irse(p_integrante, null)`.
  - `salir_del_viaje(p_viaje, p_sucesor default null)`: sobre la fila de quien llama. Sale con error si quien llama es el único activo.
  - `borrar_mi_cuenta(p_sucesores jsonb)`, con `{ "<viaje_id>": "<integrante_id>" }`. Sale con error si quien llama todavía está solo en algún viaje, porque esos los borra antes el servidor. Si no, llama a `irse` para cada fila suya (con el sucesor del mapa, o null) y termina con `delete from auth.users where id = auth.uid()`, con lo que la FK deja `usuario_id` en null en todas sus filas. Todo en una transacción.
- `grant delete` sobre `integrantes` para `authenticated` y la política `integrantes_delete` se van: nadie borra filas sueltas. El "Sacar" que está publicado los usa, así que se sacan en una segunda migración, después de publicar el código nuevo **(decisión mía)**. El trigger `rotar_link` queda para el borrado en cascada de un viaje entero, donde no hace nada.
- Quién elige el sucesor de un viaje próximo o en curso lo controla la pantalla. La base no mira fechas: si no viene sucesor, usa al que se sumó primero. Lo peor que puede pasar con un pedido armado a mano es que el rol caiga en el más antiguo **(decisión mía)**.

### Servidor

- `borrarMiCuenta(form)` (Server Action):
  1. Busca los viajes donde quien borra es el único integrante activo y borra cada uno con la misma lógica de `borrarViaje`. Se extrae a una función compartida, sin el `redirect`, que primero borra los archivos de Storage y después el viaje. Si un viaje falla, corta acá y la cuenta sigue intacta. Reintentar es seguro: los viajes que ya se borraron no vuelven.
  2. Llama a `borrar_mi_cuenta` con los sucesores elegidos.
  3. Cierra la sesión del lado del servidor (lo mismo que `/salir`) y devuelve ok. Si el `signOut` falla porque la cuenta ya no existe, igual se limpian las cookies.
- `salirDelViaje(viajeId, sucesor?)` llama a `salir_del_viaje` y lleva a Mis viajes.
- `sacarIntegrante` pasa a llamar a `sacar_integrante` en vez del `delete`.

### Pantallas

**Borrar tu cuenta** (`/nombre/borrar` **(decisión mía)**), a la que se llega con un link "Borrar mi cuenta" al pie de `/nombre`, solo si la persona ya tiene nombre y con `solo-red`. Es la pantalla para confirmar y muestra cuatro grupos (cada grupo aparece solo si tiene algún viaje):

```
BORRAR TU CUENTA
Se borra en el momento y no se puede deshacer.

Se borran, porque estás solo
  · Escapada a Mendoza
Elegí quién sigue organizando
  · Orlando + Miami      (•) Chiara
  · Bariloche            ( ) Juan  ( ) Sofi
Pasan a quien se sumó primero
  · Salta 2025: ahora organiza Sofi
Te vas
  · Cumple de Juan, que organiza Juan

Lo que pagaste queda en cada viaje, con tu nombre.
[ Borrar mi cuenta ]   Cancelar
```

- Para clasificar próximo, en curso y pasado se usan las mismas fechas y el mismo "hoy" que Mis viajes.
- Con un solo candidato, viene elegido. Con varios, no viene nada elegido, y el botón avisa qué viaje falta.
- Al tocar "Borrar mi cuenta", primero hace lo mismo que "Salí de tu cuenta": espera la subida en marcha y sube los gastos pendientes, con un tope de 5 segundos. Si quedan gastos sin subir, avisa ("Tenés N gastos que todavía no se subieron. Esperá a tener buena señal y probá de nuevo.") y no borra. La lógica se extrae de `Salir.tsx` para usarla en los dos lugares.
- Si sale bien: `borrarPendientesDe(uid)`, `borrarGuardado()` y una carga completa a `/login`. Si sale mal, un mensaje y la cuenta sigue.
- El texto no dice que avisa a nadie ni que se puede recuperar.

**Integrantes**

- Muestra solo a los activos.
- "Salí del viaje" para quien no está solo. Abre una hoja: si organiza un viaje próximo o en curso, pide elegir quién sigue (con la misma regla del candidato único). Si es un viaje pasado, dice quién va a organizar. Siempre aclara que lo que cargó y pagó queda en el viaje.
- Antes de salirse también se suben los gastos pendientes de ese viaje, igual que arriba. Después se borra la copia guardada de ese viaje **(decisión mía)**.
- "Sacar" sigue igual para quien organiza, ahora con la regla de "ya no está".

**Quién pagó, en todas las pantallas**

- Donde se muestra quién pagó (Pagos, los talones, Gastos de hoy, Hoy y el Resumen si lo muestra), alguien que ya no está activo se ve como "Sofi (ya no está)".
- Al elegir quién paga (`HojaPago`, `HojaGastoViaje`, `CamposCobro`) aparecen solo los activos. Si se edita algo que pagó alguien que ya no está, esa persona aparece como opción elegida ("Sofi (ya no está)"), para no cambiar quién pagó sin querer **(decisión mía)**.
- La validación del servidor de quién pagó acepta a un integrante activo, o a la misma persona que ya figuraba aunque ya no esté. Nunca acepta a otra que ya no está **(decisión mía)**.
- Todo lo que lista o cuenta integrantes (Integrantes, la copia para usar sin señal, cualquier "viajan N") usa solo a los activos. Lista para revisar: los archivos con `from('integrantes')` (`app/api/guardar/route.ts`, `app/page.tsx`, `app/nombre/acciones.ts` y las páginas de `app/viajes/[viajeId]/`: Resumen, Hoy, Pagos, Reservas, Editar, Integrantes, Valija).

## Restricciones

- Migraciones antes que el código. Cada push a main publica (ver las notas del deploy). La primera migración no puede romper lo publicado. Por eso lo que el código viejo usa (el `delete` sobre `integrantes`) se saca recién en la segunda.
- Nunca correr `supabase db reset` ni `supabase test db` contra la nube.
- Nada de códigos de reserva ni nombres reales en tests, capturas o fixtures.
- `lib/supabase/tipos.ts` se regenera: `usuario_id` y `creado_por` pasan a aceptar null, y el compilador marca cada lugar que hay que revisar.

## Pruebas

- pgTAP:
  - `irse`: el rol pasa al sucesor elegido; sin sucesor, al más antiguo; un sucesor de otro viaje o ya ido da error; queda `se_fue_en` y `usuario_id` sigue igual; se borra su equipaje; los pagos siguen apuntando a su fila; cambia el token.
  - Quien se fue no ve el viaje y no puede cambiar su nombre ni su equipaje en ese viaje, aunque su `usuario_id` siga en la fila.
  - `unirse_a_viaje` con una cuenta que se fue reactiva la misma fila (sus pagos vuelven a ser suyos) como integrante y con las secciones de equipaje de entrada.
  - `sacar_integrante`: solo para quien organiza y nunca sobre sí mismo.
  - `salir_del_viaje`: da error si quien llama es el único activo.
  - `borrar_mi_cuenta`: da error si queda un viaje donde está solo; borra la fila de `auth.users`; sus filas quedan con `se_fue_en` y `usuario_id` en null; los viajes compartidos siguen con un organizador activo.
  - Una fila que se fue no da acceso a nada. `anon` no ejecuta ninguna de las tres RPC. El `delete` directo sobre `integrantes` ya no anda.
  - Los tests de pgTAP que hoy borran filas de `integrantes` a mano pasan a usar las RPC nuevas.
- e2e (dos cuentas):
  - A organiza un viaje con B y paga algo, y además tiene un viaje solo. A borra su cuenta. B queda como organizador, ve "A (ya no está)" en el pago y los totales no cambian. El viaje de A solo ya no existe.
  - B se sale de un viaje que organiza C.
  - El organizador saca a alguien y su pago queda con el nombre. Le manda el link de nuevo, vuelve, y el pago vuelve a figurar a su nombre sin "ya no está".
  - Con un gasto sin subir, no deja borrar.
- Prueba manual en el iPhone, en la app publicada, con cuentas de prueba.

## Para el plan

- El orden: migración y pgTAP, después las acciones, después las pantallas y al final quién pagó en cada pantalla.
- Si a alguien lo borran desde el panel de Supabase, la FK nueva lo deja como "ya no está", pero sin traspaso: si organizaba, el viaje queda sin organizador. No es un camino de usuario, y queda anotado en `docs/pendientes.md`.
- Los nombres de las funciones y de la ruta, cómo se extrae la lógica de `Salir.tsx` y de `borrarViaje`, y el diseño visual (con las clases que ya existen) quedan para quien construye.
