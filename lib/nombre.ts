import { destinoSeguro } from '@/lib/destino'

/** Rutas que se ven sin sesión. */
export const PUBLICAS = ['/login', '/auth/', '/api/ping', '/manifest.webmanifest', '/serwist/', '/sin-conexion']

const enLista = (ruta: string, lista: string[]) =>
  lista.some((p) => (p.endsWith('/') ? ruta.startsWith(p) : ruta === p || ruta.startsWith(`${p}/`)))
export const esPublica = (ruta: string) => enLista(ruta, PUBLICAS)

const texto = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null)

/** El nombre general de la cuenta: full_name y, si no está, name (Google trae los dos). */
export function nombreDeCuenta(meta: unknown): string | null {
  const m = (meta ?? {}) as Record<string, unknown>
  return texto(m.full_name) ?? texto(m.name)
}

export function leerNombre(form: FormData): { nombre: string } | { error: string } {
  const nombre = String(form.get('nombre') ?? '').trim()
  if (!nombre) return { error: 'Poné tu nombre.' }
  if (nombre.length > 60) return { error: 'Usá hasta 60 letras.' }
  return { nombre }
}

/** Los nombres de viaje que siguen al general: lo de antes de la arroba y el general anterior. */
export function nombresPorDefecto(email: string | null, anterior: string | null): string[] {
  return [...new Set([email?.split('@')[0], anterior].filter((n): n is string => Boolean(n)))]
}

/** Con sesión y sin nombre, toda página pide el nombre. Solo GET: un server action no se redirige. */
export function debePedirNombre(r: { metodo: string; ruta: string; conSesion: boolean; nombre: string | null }): boolean {
  return r.metodo === 'GET' && r.conSesion && !r.nombre && !esPublica(r.ruta) && !enLista(r.ruta, ['/nombre', '/salir', '/api/'])
}

export function destinoTrasNombre(next: string | null | undefined): string {
  const d = destinoSeguro(next)
  return d === '/nombre' || d.startsWith('/nombre?') || d.startsWith('/nombre/') ? '/' : d
}
