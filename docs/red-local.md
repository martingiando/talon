# Talón en la red local (para probar en el iPhone)

Un service worker solo funciona por HTTPS. Para que la app ande sin conexión en el iPhone antes del deploy, Caddy pone HTTPS adelante del server de la red local y de Supabase, con un certificado propio.

## Direcciones

| Qué | Dirección | Va a |
| --- | --- | --- |
| La app | `https://192.168.0.57:3443` | el server de la red local, en `192.168.0.57:3000` |
| Supabase | `https://192.168.0.57:55443` | `127.0.0.1:55321` |
| El certificado para el celu | `http://192.168.0.57:3480` | `%APPDATA%\Caddy\pki\authorities\local\root.crt` |

Si cambia la IP de la compu, hay que cambiarla en `docs/red-local/Caddyfile`, en `site_url` de `supabase/config.toml` y en estos comandos.

## Levantar todo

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
2. Andá a **Ajustes → General → VPN y gestión de dispositivos**, tocá el perfil de Caddy e instalalo.
3. Andá a **Ajustes → General → Información → Ajustes de confianza de certificados** y activá la autoridad de Caddy ("Caddy Local Authority").
4. Abrí `https://192.168.0.57:3443`. Tiene que abrir sin avisos de seguridad.

Con el server de la red local armado con HTTPS (los comandos de arriba), un iPhone sin el certificado no puede usar la app: ni la dirección nueva ni la vieja `http://192.168.0.57:3000`, porque la app le habla a Supabase por HTTPS.
