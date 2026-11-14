# Hoy y sin conexión (Plan 3)

Fecha: 2026-11-14. Implementa el §5.6 del spec de la Fase 1 (`docs/superpowers/specs/2026-11-13-travelapp-fase1-design.md`). También incluye lo que hace falta para probarlo en un iPhone antes del deploy.

Las decisiones marcadas **(decisión mía)** no salieron del usuario. Son propuestas que se pueden corregir.

## Intención

Durante el viaje (del 4 al 18 de septiembre de 2027) la pregunta es "¿qué hacemos hoy y qué tenemos que tener a mano?". Muchas veces va a aparecer sin señal: en el avión, en el parque, en la ruta o sin roaming. **Hoy** la responde en una sola pantalla. El **modo sin conexión** hace que esa pantalla, Días y el detalle de cada reserva se abran igual cuando no hay señal.

Lo que dijo el usuario sobre qué hay que mostrar:
- **Disney:** las entradas van en la Wallet o en el Apple Watch, así que la app no tiene que mostrar nada.
- **Universal:** en la entrada hay unos tótems donde se escribe el apellido y el número de confirmación, y el tótem imprime los tickets.
- **"A mano en Hoy se necesitan las cosas de hoy":** solo lo de hoy, nada de mañana.

Por eso Hoy **no muestra QR**. Lo que importa es el código de confirmación y a nombre de quién está, bien grandes. Usan iPhone, y eso cambia cómo se instala, cómo se entra y cómo se prueba (ver Restricciones).

## Metas

- Durante el viaje, la pestaña **Hoy** reemplaza a Resumen en la primera posición (DESIGN.md, "Pestañas del viaje").
- Hoy muestra **solo lo de hoy**:
  - lo del día en orden;
  - dónde es cada cosa, con un link a Google Maps;
  - lo que hay que tener a mano: código, a nombre de quién y adjuntos;
  - dónde duermen esta noche;
  - lo que vence hoy.
- **Sin conexión y de solo lectura:** Hoy, Días, el detalle de las reservas y sus adjuntos del viaje en curso o del próximo. Tiene que andar en el iPhone, con la app agregada a la pantalla de inicio. La app avisa que la página es una copia guardada y que sin conexión no se edita.
- **Probarlo en el iPhone antes del deploy:** HTTPS en la red local. Eligió el usuario.
- **Entrar con código** en la app instalada en el iPhone, porque ahí el link mágico se abre en Safari y no en la app.

## No metas

- Editar sin conexión, o guardar cambios para mandarlos cuando vuelva la señal (Fase 2).
- Generar o mostrar un QR.
- "Mañana" en Hoy. La maqueta `docs/design/maquetas/hoy.html` lo tiene, y se saca.
- Sin conexión de Resumen, la lista de Reservas, Pagos, Integrantes y Ajustes.
- Mapas sin conexión. El link a Maps necesita señal, y la app lo dice.
- Zonas horarias por ciudad: "hoy" es la fecha del reloj del dispositivo.
- Guardar los renglones de la carga rápida que no se guardaron. El pendiente de Días decía "lo resuelve el Plan 3", pero sin edición sin conexión no entra. Queda en `docs/pendientes.md` con otra nota.
- Notificaciones push.
- Deploy.

## Anti-metas (sería un fracaso aunque funcione)

- **Que sin señal la app no abra** o muestre el error del navegador. En el parque, con señal débil, tampoco puede quedarse cargando para siempre.
- **Que muestre algo viejo sin decirlo.** Cada copia guardada dice cuándo se guardó.
- **Que Hoy muestre otro día:** por la zona horaria, o porque la copia es de ayer.
- **Que Hoy diga algo distinto de Días.** Hoy se arma con la misma cuenta (`armarDias`).
- **Que sin conexión parezca que se puede editar** y después se pierda lo cargado.
- **Que en un dispositivo compartido alguien vea el viaje de otra cuenta.** Cerrar sesión borra todo lo guardado.
- **Que parezca una agencia de turismo o una planilla** (dirección visual del brief y DESIGN.md).

## Restricciones

- **Next 16.4.6.** Antes de escribir código hay que leer `node_modules/next/dist/docs/01-app/02-guides/progressive-web-apps.md`, `offline-support.md` y la convención de archivo del manifest.
  - **No activar `experimental.useOffline`.** Sin esa opción, una navegación que falla por red cae a una navegación común del navegador (`fetch-server-response.js`, "Falling back to browser navigation"), y a esa la contesta el service worker con la copia guardada. Con la opción activada, la navegación queda esperando a que vuelva la conexión. Es justo lo que no queremos.
- **Un service worker solo funciona en HTTPS o en `localhost`.** Por `http://192.168.0.57` el celu no lo registra. Por eso el HTTPS en la red local va primero.
- **iPhone:**
  - La app agregada a la pantalla de inicio tiene su propio almacenamiento y sus propias cookies, separados de los de Safari. Hay que entrar de nuevo adentro de la app.
  - Safari borra los datos de un sitio que no se usó en 7 días. La app instalada no.
  - El link mágico del mail abre Safari.
- **Base local:**
  - No hay cambios de esquema previstos.
  - Si alguno hiciera falta, se aplica con `supabase migration up` y nunca con `supabase db reset`: ahí está el viaje real de la pareja.
  - El cambio de `site_url` y de la plantilla del mail obliga a reiniciar Supabase (ver "Para quien lo construya").
- **Server de la red local:**
  - `pnpm build` reescribe `.next`, que es lo que sirve el server de la red local. Avisar antes de correrlo.
  - El build de producción para los e2e va en otra carpeta.
  - No tocar el proceso ajeno que escucha en `0.0.0.0:3000` ni los contenedores 543xx de SmartWine.
- **Librerías:** se prefiere una conocida antes que código propio (lo pidió el usuario).
  - **Serwist** para el service worker: es la que recomienda la guía de Next. `@serwist/turbopack` va por la 9.5.13 y declara `next >=14`.
  - **Caddy** para el HTTPS.
- **Estilos:** CSS plano en `app/talon.css`, con los tokens existentes. No hay Tailwind.

## Enfoques considerados

### Sin conexión

| Enfoque | Qué es | Por qué sí / por qué no |
| --- | --- | --- |
| **A. Guardar en el teléfono las mismas páginas** | Un service worker (Serwist) guarda las páginas que ya existen (Hoy, Días y el detalle de cada reserva) y sus adjuntos. Sin señal sirve esa copia. | **Elegido por el usuario.** No duplica Días ni el detalle, y lo que se ve sin conexión es exactamente la pantalla de siempre. Contra: las páginas pesan más que los datos solos, aunque para un viaje son pocas. |
| B. Guardar los datos y dibujar en el teléfono | Reservas y planes en una base dentro del celu (IndexedDB). Sin conexión, Hoy, Días y el detalle se arman ahí. Es lo que bosquejaba el spec de la Fase 1. | Descartado: deja dos versiones de Días y del detalle que con el tiempo pueden decir cosas distintas, y eso choca con la anti-meta. |
| C. Solo Hoy sin conexión | Una sola página con todo adentro. | Descartado: deja afuera Días y el detalle, que el spec pide. |

### Cómo probarlo en el iPhone

| Enfoque | Por qué sí / por qué no |
| --- | --- |
| **A. HTTPS en la red local** | **Elegido por el usuario.** Se prueba ya en el teléfono de verdad. Costo: un proxy con certificado propio, y en cada iPhone hay que instalar ese certificado y marcarlo como confiable. |
| B. Solo en la compu hasta el deploy | Descartado: las particularidades del iPhone recién se verían con el deploy. |
| C. Adelantar el deploy | Descartado: va contra la regla de "sin deploy". |

## Cómo funciona

### 1. HTTPS en la red local

- **Caddy** se instala con `scoop install caddy`. Usa su autoridad de certificación interna (`tls internal`) y emite certificados para la IP `192.168.0.57`.
- **Dos direcciones nuevas (decisión mía; los puertos los elige quien construye):**
  - App: `https://192.168.0.57:3443`, que va al server de la red local en `192.168.0.57:3000`.
  - Supabase: `https://192.168.0.57:55443`, que va a `127.0.0.1:55321`.

  Tienen que ser las dos: una página HTTPS no puede pedirle datos a un Supabase por HTTP (contenido mixto).
- **El build de la red local** pasa a usar `NEXT_PUBLIC_SUPABASE_URL=https://192.168.0.57:55443`.
- **El server de Next** también le habla a Supabase por esa dirección. Para eso Node tiene que confiar en la autoridad de Caddy: hay que arrancarlo con `NODE_EXTRA_CA_CERTS` apuntando al `root.crt` de Caddy.

  Se usa la misma dirección en el servidor y en el navegador porque las URLs firmadas de los adjuntos se arman con esa dirección y las abre el celu.
- **`site_url`** de `supabase/config.toml` pasa a `https://192.168.0.57:3443`. La dirección para el celu es esa.
- **El certificado en cada iPhone:**
  - Pasos: bajar el `root.crt` de Caddy, ir a Ajustes → General → VPN y gestión de dispositivos para instalar el perfil, y después a Ajustes → General → Información → Ajustes de confianza de certificados para activarlo.
  - Los pasos quedan escritos en `docs/red-local.md`, para el iPhone del usuario y el de Chiara **(decisión mía)**.
- **Caddy corre como tarea en segundo plano,** igual que el server. Se actualiza la memoria del entorno local con las direcciones y cómo levantar todo.

### 2. La app se instala

- `app/manifest.ts`:
  - Nombre "Talón".
  - `start_url: "/"` y `display: "standalone"`.
  - Colores del hall y la tinta de DESIGN.md.
- Íconos de 192 y 512px y el `apple-touch-icon` de 180px, generados desde `brand/talon-icon.svg`.
- `appleWebApp` en el metadata del layout raíz.

### 3. Entrar con código

- **El mail del link mágico** (`supabase/plantillas/link-magico.html`) suma el código de 6 dígitos (`{{ .Token }}`). Ejemplo: "¿Estás en la app instalada? Escribí este código: 123456" **(decisión mía)**.
- **El login:** después de "Te mandamos un link", aparece un campo para el código.
  - Es numérico, con `autocomplete="one-time-code"` y `inputmode="numeric"`.
  - Lo verifica una server action con `verifyOtp({ email, token, type: 'email' })`.
  - Si sale bien, lleva al mismo `next` que el link.
  - Con un código vencido o equivocado dice "Ese código no anda. Pedí otro link." **(decisión mía)**.
- El link sigue funcionando igual que ahora.

### 4. Hoy

**Ruta:** `/viajes/[viajeId]/hoy`.

**Qué día es hoy:**
- Es la fecha del reloj del dispositivo. Durante el viaje, el celu ya está en la hora de Orlando o Miami.
- El servidor no la conoce, así que Hoy elige el día en el cliente, entre todos los días del viaje que trae la página.
- Gracias a eso, una copia guardada ayer igual muestra el día de hoy.
- Quien construye resuelve la hidratación, sin que se vea un día y después otro.

**La pestaña:**
- Durante el viaje (desde `inicio` hasta `fin` inclusive, según el reloj del dispositivo), la primera pestaña dice **Hoy** y lleva a `/viajes/[viajeId]/hoy`. Antes y después, dice Resumen.
- Durante el viaje, la tarjeta del viaje en Mis viajes también lleva a Hoy **(decisión mía)**.
- El Resumen sigue en `/viajes/[viajeId]`, con un link al pie de Hoy: "Ver el resumen del viaje" **(decisión mía)**.

**Fuera del viaje:** si Hoy se abre antes del viaje, dice "El viaje empieza el sáb 4 de sep". Si se abre después, dice "El viaje terminó el sáb 18 de sep". En los dos casos lleva un link al Resumen **(decisión mía)**.

**Qué muestra, de arriba abajo.** Sale de la maqueta `hoy.html`, sin el QR y sin "Mañana":

1. **Aviso sin conexión**, cuando la página es una copia guardada (ver §5): "Sin conexión. Ves lo que se guardó hoy a las 08:12. Para cargar o cambiar algo, necesitás conexión." Si se guardó otro día, dice "…lo que se guardó el lun 6 a las 21:40" **(decisión mía)**.
2. **El pase del día:**
   - Lleva la banda del color de la ciudad, el mismo de Días y del Resumen.
   - Arriba, "Martes 7 de septiembre", y abajo "Orlando · día 4 de 15".
   - Un día sin ciudad dice "Sin alojamiento", como en Días.
3. **"Vence hoy":** las tiras `TiraVence` de los pagos con fecha límite ese mismo día. Solo hoy, no los próximos 30 días como el Resumen ("las cosas de hoy").
   - Linkean a Pagos, que necesita conexión.
   - "Hoy" se cuenta con el mismo día que muestra la pantalla **(decisión mía)**.
4. **Lo del día:**
   - Son los ítems de ese día que arma `armarDias` (eventos de reservas y planes), en el mismo orden que en Días.
   - Un día sin ítems muestra el hueco "Día libre".
   - La maqueta agrupa "Todo el día" aparte. Acá no se separa: el orden es el de Días, así las dos pantallas dicen lo mismo **(decisión mía)**.

   Cada ítem lleva:
   - La hora, si tiene, en negrita.
   - El título.
   - El detalle ("escala en Miami").
   - El vínculo ("· entrada Disney, día 1").
   - Las notas del plan, en texto chico.
   - **Dónde**, con un link a Google Maps: `https://www.google.com/maps/search/?api=1&query=…`. El texto sale de esto **(decisión mía)**:
     - **Plan:** su `lugar`. Si no tiene y está vinculado a un parque o a un paquete, "{título del plan}, {ciudad del día}". En los datos reales, ningún plan de parque tiene lugar, y "Magic Kingdom, Orlando" encuentra el parque, mientras que "3-Day Ticket, Orlando" no. Vinculado a otro tipo, el lugar de esa reserva.
     - **Alojamiento:** `detalles.direccion`.
     - **Excursión:** `detalles.punto_encuentro`.
     - **Auto:** `retiro_lugar` en el retiro y `devolucion_lugar` en la devolución.
     - **Transporte y todo lo que no tiene lugar:** sin link.

     Sin conexión, junto al link dice "El mapa necesita conexión".
   - **A dónde lleva:** un evento lleva al detalle de su reserva, que anda sin conexión. Un plan lleva a su día en Días (`/dias#fecha`): en Hoy no se edita **(decisión mía)**.
5. **Lo que hay que tener a mano:**
   - **Dónde va:** debajo del primer ítem del día que sale de una reserva o está vinculado a una reserva reservada. Va una sola vez por reserva y por día: un vuelo con salida y llegada el mismo día no lo repite **(decisión mía)**.
   - **El código de confirmación:** en grande (Red Hat Mono), rotulado "Confirmación".
   - **A nombre de {titulares}**, si está cargado.
   - **Adjuntos:**
     - Una imagen se ve ahí mismo (por ejemplo, la captura de un voucher).
     - Un PDF va como "Abrí {nombre}".
     - Abajo dice "Guardado en el teléfono: se abre sin conexión". Si alguno no se pudo guardar, ese dice "Este archivo necesita conexión".
   - **Incluida en un paquete:** muestra solo su propio código, sus titulares y sus adjuntos, nunca los del paquete. Lo eligió Chiara (opción B), para que una entrada de Disney dentro de un paquete no muestre nada. Por eso a las entradas de Universal hay que cargarles su número de confirmación. Que tampoco herede los adjuntos del paquete es interpretación mía de esa respuesta. Cambia lo que dice el §5.4 del spec de la Fase 1 para Hoy; en el detalle de la reserva, los adjuntos del paquete siguen apareciendo como hasta ahora **(decisión mía)**.
   - **Sin nada de esto** (sin código, sin titulares y sin adjuntos), no hay bloque. Ese es el caso de Disney: la entrada está en la Wallet.
6. **"Esta noche":**
   - Es el alojamiento de la noche de hoy, el mismo que define la ciudad (`nochesDelViaje`).
   - Muestra el título, el código, la dirección con su link a Maps, y lleva al detalle.
   - Si esa noche no hay alojamiento, va el hueco punteado "Sin alojamiento para esta noche".
   - El último día del viaje, que no tiene noche, no lleva esta sección **(decisión mía)**.
7. **Al pie:**
   - "Guardado en este teléfono: hoy a las 08:12", también con conexión. Así se puede confirmar que está todo antes de quedarse sin señal **(decisión mía)**.
   - "Ver el resumen del viaje".

**Cómo se ve:** el detalle visual se define con `/impeccable`, sobre la maqueta `hoy.html` y DESIGN.md (pase con banda, tira Vence, huecos punteados, aviso punteado de sin conexión). Se diseña para 390, 768 y 1280px.

### 5. Sin conexión

**Qué viaje se guarda:**
- El viaje en curso según el reloj del dispositivo. Si no hay ninguno, el próximo en empezar.
- Se guarda uno solo.
- Cuando cambia el viaje que corresponde guardar, se borra lo del anterior **(decisión mía)**.

**Qué se guarda de ese viaje:**
- Mis viajes (`/`), que es la `start_url` de la app instalada.
- Hoy y Días.
- El detalle de cada reserva que aparece en Días: las reservadas, las incluidas en un paquete reservado y el paquete mismo.
- Todos los adjuntos de esas reservas.
- Lo de la app en sí: JavaScript, CSS y fuentes, que Serwist guarda solo con el build.
- Una página "Esto necesita conexión".

**Cuándo se guarda:**
- Cada vez que se abre una página con conexión, y cada vez que vuelve la conexión.
- Se hace en segundo plano y sin bloquear nada, como mucho una vez cada 10 minutos **(decisión mía)**.
- Además, cada página de esa lista que se visita con conexión actualiza su copia.

**Cómo se abre sin señal:**
- Una página se pide primero a la red, con un tope de 4 segundos para la señal débil del parque **(decisión mía)**. Si no contesta, se usa la copia guardada.
- Si no hay copia, aparece la página "Esto necesita conexión". Ahí van links a lo que sí está guardado: Hoy, Días y Mis viajes.
- Las pestañas Reservas y Pagos sin conexión llevan a esa misma página.
- Un pedido de datos de navegación (RSC) que falla tiene que fallar como error de red, nunca contestarse con una página HTML. Así Next pasa a la navegación común y el service worker contesta con la copia guardada (ver Restricciones).

**El aviso:**
- Hoy, Días, el detalle y Mis viajes muestran el aviso punteado cuando lo que se ve es una copia guardada: sin conexión, o porque la red no contestó a tiempo.
- La hora que dice es la de esa copia: la página guarda en el HTML cuándo se armó.
- Si la conexión se corta con una página abierta, el aviso aparece sin recargar.

**Sin conexión no se edita:** en esas páginas se esconden los controles de edición mientras no hay conexión.
- **En Días:** "Agregá un plan", el agarre de arrastre, la hoja del plan (tocar un plan no la abre) y el arrastre.
- **En el detalle:** Editar, Borrá, los botones de estado, subir y borrar adjuntos, y los pagos.
- Cuando vuelve la conexión, reaparecen. Cómo se esconden lo decide quien construye.

**Los adjuntos:**
- **Hoy no andarían sin conexión.** Linkean directo a Supabase (otro origen) con `target="_blank"`. Un service worker no puede contestar la carga de una página de otro origen, y en la app instalada del iPhone `_blank` abre afuera de la app.
- **Por eso pasan a tener una dirección propia de la app**, por ejemplo `/viajes/[viajeId]/adjuntos/[adjuntoId]`:
  - Esa dirección revisa la sesión y entrega el archivo de Storage.
  - Se abre en la misma ventana y tiene una forma de volver, porque la app instalada no tiene botón de atrás.
  - Es lo que se guarda para usar sin conexión.
  - Vale para Hoy y para el detalle de la reserva **(decisión mía, a partir de la revisión)**.

  Quien construye elige si es una página que muestra el archivo con un "Volver" o el archivo directo.
- Se pide `navigator.storage.persist()` para que el navegador no borre lo guardado.

**Cerrar sesión borra todo lo guardado:** páginas, adjuntos y el registro de qué viaje se guardó. Al entrar con otra cuenta también se borra lo que haya quedado **(decisión mía)**.

### 6. Lo que cambia en otras pantallas

- **Barra** (`components/Barra.tsx`): recibe `inicio` y `fin` del viaje para cambiar Resumen por Hoy durante el viaje.
- **Mis viajes:** durante el viaje, la tarjeta lleva a Hoy.
- **Días y el detalle:** el aviso de sin conexión y los controles de edición escondidos.
- **Login:** el campo del código.
- **`docs/pendientes.md`:**
  - "Lo próximo usa la hora de Buenos Aires": se anota que, durante el viaje, Hoy reemplaza al Resumen y "Lo próximo" pesa antes de salir, cuando están en Buenos Aires. Queda como pendiente menor.
  - "Renglones de la carga rápida": se anota que el Plan 3 no lo resuelve.

## Pruebas

- **Unit:**
  - Armar Hoy a partir de los días: elegir el día, el bloque "a mano" una vez por reserva, "Esta noche", el día libre, el último día sin noche y "Vence hoy".
  - Una incluida con código propio lo muestra. Una incluida sin código ni adjuntos, dentro de un paquete que sí los tiene, no lleva bloque (el caso de Disney).
  - El texto del link a Maps por tipo.
  - Elegir el viaje a guardar: en curso, próximo, ninguno.
  - Armar la lista de páginas y adjuntos.
- **e2e** (Playwright, contra un build de producción en `localhost` en otra carpeta de build, con el reloj fijado por `page.clock`):
  - Durante el viaje, la pestaña dice Hoy. Antes, Resumen.
  - Hoy muestra el día, la ciudad, los ítems en orden, el código, "A nombre de" y "Esta noche".
  - Con las páginas guardadas, `context.setOffline(true)`: se recargan Hoy, Días y un detalle, se ven con el aviso y sin controles de edición, y se abre un adjunto.
  - Una página no guardada, sin conexión, muestra "Esto necesita conexión".
  - Cerrar sesión borra lo guardado.
  - Entrar con el código, leído del mail en Mailpit.
- **En el iPhone, a mano, con un viaje de prueba.** Hoy solo muestra algo durante un viaje, y el real empieza en septiembre de 2027. Chiara eligió probarlo con un viaje de prueba con fechas de esta semana, que se borra después (opción B):
  - Quien construye deja dos scripts SQL que se corren con `docker exec supabase_db_TravelApp psql`:
    - Uno crea "Prueba Hoy" como copia del viaje real "Orlando + Miami 27’": las mismas reservas, adjuntos (los mismos archivos de Storage, sin copiarlos) y planes, corridos para que hoy caiga en el tercer día, con los mismos integrantes.
    - El otro borra solo ese viaje.
  - Los dos scripts nunca tocan el viaje real **(decisión mía)**. Los datos salen del viaje real, que sale del Excel; no se inventan.
  - Quien construye deja la lista en `docs/red-local.md`:
    1. Correr el script que crea el viaje de prueba.
    2. Instalar el certificado.
    3. Abrir `https://192.168.0.57:3443`.
    4. Agregar la app a la pantalla de inicio.
    5. Entrar con el código.
    6. Abrir "Prueba Hoy" con señal.
    7. Poner modo avión.
    8. Abrir la app y revisar Hoy, Días, un detalle y un PDF.
    9. Al terminar, correr el script que borra el viaje de prueba.
- **Visual:** capturas de Hoy a 390, 768 y 1280px con el viaje de prueba, con el reloj en un día con parque y en un día libre.

## Para quien lo construya

- **Leer antes:**
  - Las guías de Next citadas en Restricciones.
  - La documentación de Serwist para Turbopack (`@serwist/turbopack`), y comprobar que funciona con el build de Next 16.4.6, que usa Turbopack.
- **Las respuestas de Next llevan `Vary`** (RSC, Next-Router-State-Tree…). Hay que revisar que la copia guardada coincida con el pedido de navegación del documento.
- **Reiniciar Supabase:**
  - Cambiar `site_url` y la plantilla del mail obliga a reiniciarlo.
  - `supabase stop` sin `--no-backup`, y después `supabase start`, conservan la base. Antes hay que hacer un dump de los datos por las dudas.
  - Nunca `supabase db reset`.
  - Avisar al usuario antes, porque Chiara puede estar usando el server.
- **Caddy en Windows** guarda su raíz en `%AppData%\Caddy\pki\authorities\local\root.crt`. Comprobarlo.
- **Build de los e2e:**
  - El service worker funciona solo en el build de producción.
  - El build de los e2e no puede pisar el `.next` del server de la red local. Por ejemplo, con un `distDir` que salga de una variable de entorno.
  - Si ese server no corre en el puerto 3000, su dirección va a `additional_redirect_urls` en el mismo reinicio de Supabase. Si no, el login por link de esos e2e no anda.
  - Los e2e de siempre siguen corriendo contra `pnpm dev` en `127.0.0.1:3000` (memoria del entorno local).
- **Lo que decidís vos:**
  - Los puertos.
  - Los nombres de los cachés.
  - Cómo se dispara el guardado y cómo se espacia.
  - Cómo sabe la página que es una copia.
  - Cómo se esconden los controles de edición.
  - Cómo se generan los íconos.
  - Si conviene una ruta que devuelva la lista de páginas y adjuntos a guardar.
- **Sin deploy.** El server de la red local se reconstruye cuando lo pide el usuario o cuando el paso del HTTPS lo necesita, avisando antes.
