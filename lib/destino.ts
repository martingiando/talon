// Solo rutas internas: evita open redirects vía ?next=
export function destinoSeguro(next: string | null | undefined): string {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return '/'
  return next
}
