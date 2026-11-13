/** Base de los links que mandamos por mail o compartimos. SITE_URL en producción; sin ella, el pedido (local y LAN). */
export function urlBase(h: { get(n: string): string | null }, siteUrl = process.env.SITE_URL): string {
  if (siteUrl) return siteUrl.replace(/\/+$/, '')
  const origin = h.get('origin')
  if (origin) return origin
  return `${h.get('x-forwarded-proto') ?? 'http'}://${h.get('host') ?? 'localhost:3000'}`
}
