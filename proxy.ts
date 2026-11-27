import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { debePedirNombre, esPublica, nombreDeCuenta } from '@/lib/nombre'

export async function proxy(req: NextRequest) {
  let response = NextResponse.next({ request: req })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => req.cookies.getAll(),
        setAll(toSet, headers) {
          for (const { name, value } of toSet) req.cookies.set(name, value)
          response = NextResponse.next({ request: req })
          for (const { name, value, options } of toSet) response.cookies.set(name, value, options)
          // headers de no-cache: que la respuesta con cookies nuevas no se cachee
          for (const [k, v] of Object.entries(headers)) response.headers.set(k, v)
        },
      },
    },
  )

  const { data } = await supabase.auth.getClaims()
  const conSesion = Boolean(data?.claims?.sub)
  const { pathname, search } = req.nextUrl
  const publica = esPublica(pathname)

  // La redirección conserva las cookies refrescadas y los headers de no-cache
  const redirigir = (url: URL) => {
    const r = NextResponse.redirect(url)
    for (const c of response.cookies.getAll()) r.cookies.set(c)
    response.headers.forEach((v, k) => {
      if (k === 'cache-control' || k === 'expires' || k === 'pragma') r.headers.set(k, v)
    })
    return r
  }

  // sin sesión, / es la portada (app/Portada.tsx); con sesión, Mis viajes
  if (!conSesion && !publica && pathname !== '/') {
    const url = req.nextUrl.clone()
    url.pathname = '/login'
    url.search = `?next=${encodeURIComponent(pathname + search)}`
    return redirigir(url)
  }
  // con sesión y sin nombre general, primero "¿Cómo te llamás?" (una invitación se acepta después, ya con el nombre)
  if (debePedirNombre({ metodo: req.method, ruta: pathname, conSesion, nombre: nombreDeCuenta(data?.claims?.user_metadata) })) {
    const url = req.nextUrl.clone()
    url.pathname = '/nombre'
    url.search = `?next=${encodeURIComponent(pathname + search)}`
    return redirigir(url)
  }
  if (conSesion && pathname === '/login') {
    const url = req.nextUrl.clone()
    url.pathname = '/'
    url.search = ''
    return redirigir(url)
  }
  return response
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
}
