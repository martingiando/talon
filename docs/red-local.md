# Talón en la red local (para probar en el iPhone)

Un service worker solo funciona por HTTPS. Para que la app ande sin conexión en el iPhone antes del deploy, Caddy pone HTTPS adelante del server de la red local y de Supabase, con un certificado propio.

## Direcciones

| Qué | Dirección | Va a |
| --- | --- | --- |
| La app | `https://192.168.0.57:3443` | el server de la red local, en `192.168.0.57:3000` |
| Supabase | `https://192.168.0.57:55443` | `127.0.0.1:55321` |
| El certificado para el celu | `http://192.168.0.57:3480` | `%APPDATA%\Caddy\pki\authorities\local\root.crt` |

Si cambia la IP de la compu, hay que cambiarla en `docs/red-local/Caddyfile`, en `site_url` de `supabase/config.toml`, en `URL_APP` de `scripts/prueba-hoy.mjs` y en estos comandos.

## Levantar todo

Justo después de `supabase start`, el primer mail del link puede salir con la plantilla por defecto de Supabase, sin el código: esperá unos segundos o pedí otro.

Los dos procesos se cortan cuando se cierra la sesión que los arrancó.

1. **Caddy**, desde la carpeta del repo:

   ```powershell
   caddy run --config docs/red-local/Caddyfile --adapter caddyfile
   ```

2. **El server de la red local.** Antes, `site_url` en `supabase/config.toml` tiene que ser `https://192.168.0.57:3443` (si no, el link del mail lleva a otra dirección), con Supabase reiniciado: `supabase stop` y `supabase start`, nunca `db reset`. Si hay que reconstruirlo, primero hay que parar el que corre (solo el PID que escucha en `192.168.0.57:3000`) y después:

   ```powershell
   $env:NEXT_PUBLIC_SUPABASE_URL='https://192.168.0.57:55443'; pnpm build
   ```

   Para arrancarlo:

   ```powershell
   $env:NEXT_PUBLIC_SUPABASE_URL='https://192.168.0.57:55443'; $env:NODE_EXTRA_CA_CERTS="$env:APPDATA\Caddy\pki\authorities\local\root.crt"; pnpm start -H 192.168.0.57 -p 3000
   ```

   El server le habla a Supabase por la misma dirección HTTPS que el celu, porque las URLs firmadas de las portadas se arman con esa dirección. `NODE_EXTRA_CA_CERTS` hace que Node confíe en el certificado de Caddy.

Para comprobar que anda, desde la compu:

```powershell
$env:NODE_EXTRA_CA_CERTS="$env:APPDATA\Caddy\pki\authorities\local\root.crt"; node -e "fetch('https://192.168.0.57:3443/login').then(r=>console.log(r.status))"
```

Tiene que dar 200. El `curl.exe` de Windows no sirve para esto: no toma bien `--cacert`.

## El certificado en el iPhone

Se hace una sola vez en cada iPhone, en el tuyo y en el de Chiara. El iPhone tiene que estar en el mismo Wi-Fi que la compu.

1. En Safari, abrí `http://192.168.0.57:3480` y tocá **Permitir** para bajar el perfil.
2. Instalá el perfil. En iOS reciente, al bajarlo aparece **Perfil descargado** arriba de todo en **Ajustes**: tocalo e instalalo. También anda el camino por **Ajustes → General → VPN y gestión de dispositivos**.
3. Andá a **Ajustes → General → Información → Ajustes de confianza de certificados** y activá la autoridad de Caddy (el nombre empieza con "Caddy Local Authority"; completo es "Caddy Local Authority - <año> ECC Root").
4. Abrí `https://192.168.0.57:3443`. Tiene que abrir sin avisos de seguridad.

Con el server de la red local armado con HTTPS (los comandos de arriba), un iPhone sin el certificado no puede usar la app: ni la dirección nueva ni la vieja `http://192.168.0.57:3000`, porque la app le habla a Supabase por HTTPS.

## El firewall de Windows

El Wi-Fi de casa es una red "Pública" para Windows, así que `caddy.exe` necesita reglas de Allow para ese perfil. Se aprobó el aviso de Windows el 14/11 y hoy están en Allow. Si se actualiza Caddy con scoop, cambia la ruta del exe y Windows puede bloquearlo de nuevo: aprobá el aviso, o corré como administrador:

```powershell
Get-NetFirewallRule -DisplayName caddy.exe | Set-NetFirewallRule -Action Allow
```

## Probar Hoy sin conexión en el iPhone

Antes de empezar, Caddy y el server de la red local tienen que estar arriba ("Levantar todo"): los dos se caen con la sesión que los arrancó.

Hoy solo muestra algo durante un viaje, y el real empieza en septiembre de 2027. Por eso se prueba con "Prueba Hoy": una copia del viaje real, con las fechas corridas para que hoy (la fecha de la compu, no la del celu) caiga en el día 3. El Wi-Fi tiene que ser el de casa. El iPhone de Chiara también necesita el certificado antes de poder usar la app, ahora que el server anda con HTTPS.

1. Desde la carpeta del repo: `node scripts/prueba-hoy.mjs crear`.
2. Instalá el certificado en el iPhone (la sección de arriba).
3. Abrí `https://192.168.0.57:3443` en Safari.
4. Agregá la app a la pantalla de inicio: **Compartir → Agregar a inicio**.
5. Abrí la app desde ahí, escribí tu mail y tocá **Mandame el código**. El mail no sale a internet: se lee en Mailpit, en la compu (`http://127.0.0.1:55324`). Escribí el código de 6 números en las casillas de **El código que te llega** (con el sexto entra solo) y no toques el link del mail, que abriría la sesión en la compu. Para Chiara es igual.
6. Abrí "Prueba Hoy" con señal y esperá el pie "Guardado en este teléfono".
7. Poné el modo avión y dejá el Wi-Fi apagado: iOS lo vuelve a prender si alguna vez se lo prendió en modo avión, y con Wi-Fi la prueba no sería sin conexión.
8. Cerrá la app del todo (deslizala para arriba en el selector de apps) y abrila desde el ícono, para probar la pantalla de inicio guardada. Revisá Hoy, Días, un detalle y el PDF. El PDF es el de Vuelos: sin conexión se llega por **Días**, el día 1, tocando el vuelo y después el archivo adjunto. La pestaña Reservas no se guarda a propósito y muestra "Esto necesita conexión". Revisá que la app abra a pantalla completa desde el ícono, sin la barra de Safari, y que el PDF se vea entero: si solo se ve la primera página, avisá (es el `shortcut:` de la Task 4).
9. Al terminar: `node scripts/prueba-hoy.mjs borrar`. Solo borra "Prueba Hoy", nunca el viaje real.

## Probar los gastos del día sin señal en el iPhone

Usa el mismo viaje y el mismo armado que la prueba de arriba: Caddy y el server arriba, el certificado instalado, "Prueba Hoy" creado con `node scripts/prueba-hoy.mjs crear` (así hoy cae dentro de las fechas), la app agregada a la pantalla de inicio y la sesión abierta con el código que se lee en Mailpit. Chiara también tiene que haber entrado una vez a la app.

1. Abrí "Prueba Hoy" con señal y esperá el pie "Guardado en este teléfono".
2. Poné el modo avión y dejá el Wi-Fi apagado, como arriba.
3. En Hoy, tocá **Anotá un gasto**. En la hoja "Anotá un gasto del día" poné un monto y una descripción, tocá **Sumá la foto del ticket** y sacala con la cámara. Al volver de la cámara, la hoja tiene que seguir con el monto y la descripción que pusiste: al abrir la cámara, iOS puede recargar la página para liberar memoria, y lo escrito se perdería. Si la hoja vuelve vacía, avisá. Guardalo: como es de hoy, aparece en **Gastos de hoy**, con el ícono del ticket y la leyenda "Se sube cuando haya señal", y ya suma en "Hoy gastaron".
4. Anotá otro gasto, y en la hoja tocá **Día** y elegí en el calendario la fecha de ayer (el calendario abre en el mes en que empieza el viaje). Como no es de hoy, no aparece en Gastos de hoy: tiene que quedar en **Por subir**, con la leyenda "Se sube cuando haya señal".
5. Cerrá la app del todo (deslizala para arriba en el selector de apps).
6. Todavía en modo avión, abrí la app desde el ícono. El gasto de hoy sigue en **Gastos de hoy** con el ícono del ticket y "Se sube cuando haya señal". Tocalo: la miniatura tiene que mostrar la foto que sacaste, porque la foto guardada sin señal sobrevive al cierre de la app hasta que se sube. Si la miniatura sale vacía, avisá. Tocá **Cancelar** y cerrá la app del todo otra vez.
7. Sacá el modo avión, prendé el Wi-Fi y abrí la app desde el ícono. El de hoy pierde la leyenda y sigue en **Gastos de hoy**. El de ayer sale de **Por subir** y ya no está en Hoy: se ve en **Pagos**, en **Gastos del viaje**.
8. Abrí el gasto con la foto desde **Gastos de hoy** (la fila con el ícono del ticket). En la hoja, la foto es una miniatura: tocala para agrandarla ("Agrandar la foto") y tiene que decir "Ya está subida." La miniatura de un gasto ya subido se baja de la base, así que necesita señal.
9. Alejate del router hasta que el Wi-Fi muestre una sola rayita. En Hoy, tocá **Anotá un gasto**, completá uno y tocá **Anotá y seguí**. Escribí el siguiente sin apurarte: aunque el primero se suba mientras tanto, la página no se recarga y la hoja sigue abierta con lo que estás escribiendo. Si la hoja se cierra o vuelve vacía, avisá. Terminá con **Anotá el gasto**.
10. En el iPhone de Chiara, abrí "Prueba Hoy" con señal. En Hoy tiene que ver el gasto de hoy con su foto, y el de ayer en **Pagos**, en **Gastos del viaje**. Si no aparecen, cerrá la app y abrila de nuevo para que se refresque.
11. Si algo sigue diciendo "Se sube cuando haya señal" con señal, esperá un momento y volvé a abrir la app. Si una fila dice "No se pudo subir: …", es un error de la subida: anotá el motivo que muestra y avisá.
12. Al terminar: `node scripts/prueba-hoy.mjs borrar`, como arriba.
