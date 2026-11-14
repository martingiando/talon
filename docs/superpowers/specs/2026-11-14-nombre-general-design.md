# Nombre general y nombre en cada viaje — diseño corto

Aprobado por el usuario el 2026-11-14, antes del deploy.

## Por qué

La app nunca muestra el mail, pero cada integrante arranca con lo que va antes de la arroba: Chiara aparece como "personadepruebatalon". Lo primero que ve alguien invitado de la otra persona es eso. El nombre se puede cambiar, pero solo por viaje y escondido en Ajustes del viaje → Integrantes.

## Qué se construye

- **Nombre general:** es el de la cuenta. Cada viaje que creás o al que te sumás arranca con ese nombre.
- **Nombre en este viaje:** el de hoy en Integrantes. Cambia solo ese viaje, para usar un apodo con amigos y el nombre normal con la familia.

## Decisiones (del usuario)

- **Solo nombre, sin foto.** Ni foto ni iniciales.
- **Se pregunta una sola vez, apenas entrás,** si la cuenta no tiene nombre general.
  - Vale para quien entra con el código o con el link del mail, y para quien ya tenía la sesión abierta: a la pareja le toca la próxima vez que abra la app.
  - Las cuentas de Google ya traen el nombre: no se les pregunta.
- **Es obligatorio:** un solo campo, sin "saltear".
- **Con una invitación,** primero el nombre y después te suma al viaje, que arranca con ese nombre.
- **La pantalla es el mismo pase del login.** Cabecera Talón / "Pase de entrada", titular "¿Cómo te llamás?" y bajada "Así te ven quienes viajan con vos.". Pasando la perforación, el campo "Tu nombre" y el botón sólido "Seguí".
- **"Tu nombre en este viaje"** (Integrantes) cambia solo ese viaje. Debajo del campo: "Solo cambia en este viaje."
- **Al poner o cambiar el nombre general,** se actualiza en los viajes donde no pusiste otro.
  - Pasa en los viajes donde figurás con el pedazo del mail o con el nombre general anterior.
  - No pasa donde elegiste un apodo: si en el viaje con amigos sos "Tincho", ahí seguís siendo Tincho.
- **El nombre general se cambia desde Mis viajes,** con una línea al pie, junto a "Salí de tu cuenta": "Entrás como {nombre} · Cambiá tu nombre". Abre la misma pantalla con el nombre escrito.
  - Necesita red: va con `solo-red`, como "Creá un viaje".

## Enfoques

- **Elegido: en los datos de la cuenta.** El nombre general va en `user_metadata.full_name` de Supabase Auth y se copia a `integrantes.nombre` de cada viaje.
  - `privado.viaje_creado` y `privado.unirse_a_viaje` ya leen `full_name`, así que los viajes nuevos lo toman solos.
  - Sin tabla nueva.
- **Descartado: una tabla `perfiles`.** Pediría una migración, permisos para que cada integrante lea el perfil de los demás y cambiar todos los lugares que muestran nombres. No suma nada visible: el nombre por viaje igual tiene que vivir en `integrantes`.

## Restricciones

- `getClaims()` (en `proxy.ts`) lee el JWT. Después de guardar el nombre hay que refrescar la sesión para que el JWT traiga el `full_name` nuevo; si no, el proxy vuelve a mandar a la pantalla del nombre.
- Actualizar los viajes "donde no pusiste otro" toca filas de `integrantes` de varios viajes del mismo usuario. El permiso actual (`grant update (nombre)`, más la política de update de la tabla) tiene que dejarlo, o se hace con una función `security definer` que solo toca las filas propias.
- **Sin conexión:**
  - La pantalla del nombre no se guarda para usar sin red.
  - Con sesión y sin nombre, el proxy no puede redirigir si no hay red. Es aceptable: la próxima vez con red pregunta.
- **Los e2e entran con `entrar()`:** con un mail nuevo, ahora pasan por la pantalla del nombre. Los que miran nombres de integrantes ("Beto (vos)") se ajustan.
- **No se toca:** el diseño del login (`f2d2a28`), lo que no tiene que ver con nombres y el viaje real (solo cambia el nombre de Chiara cuando ella lo ponga).

## Queda para quien construye

- La ruta de la pantalla (por ejemplo `/nombre?next=…`) y cómo la excluye el proxy para no entrar en un bucle.
- Si la redirección vive en el proxy (todas las páginas) o en los dos puntos de entrada (después del código y en `/auth/confirm`), más un chequeo para quien ya tenía sesión. El requisito es que nadie con sesión y sin nombre llegue a una página del viaje.
- El largo máximo del nombre y el mensaje de error del campo vacío, en el tono de la app ("Poné tu nombre." ya existe).
- Si la línea "Entrás como…" también se ve en el celular arriba de "Salí de tu cuenta" o en la misma fila.
