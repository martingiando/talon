// Solo rutas internas: evita open redirects vía ?next=
export function destinoSeguro(next: string | null | undefined): string {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return '/'
  const base = 'http://talon.invalid'
  // new URL descarta tabs/saltos de línea: normalizamos para que los destinos nunca vean esos caracteres
  const u = new URL(next, base)
  return u.origin === base ? u.pathname + u.search + u.hash : '/'
}
