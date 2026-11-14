export const MONEDAS = ['USD', 'ARS', 'EUR', 'BRL', 'UYU', 'CLP'] as const

/** "1.545,60" → 154560. null si es inválido, ambiguo o tiene más de 2 decimales. */
export function parseMonto(texto: string): number | null {
  const t = texto.trim().replace(/\s/g, '')
  if (!/^[\d.,]+$/.test(t) || esDudoso(t)) return null
  const punto = t.lastIndexOf('.')
  const coma = t.lastIndexOf(',')
  let n: string
  if (punto >= 0 && coma >= 0) {
    const dec = Math.max(punto, coma)
    const miles = punto > coma ? ',' : '.'
    n = t.slice(0, dec).split(miles).join('') + '.' + t.slice(dec + 1)
  } else if (coma >= 0) {
    n = t.replace(',', '.')
  } else if (punto >= 0) {
    if (/^\d+\.\d{1,2}$/.test(t)) n = t
    else if (/^\d{1,3}(\.\d{3})+$/.test(t)) n = t.replace(/\./g, '')
    else return null
  } else n = t
  if (!/^\d+(\.\d{1,2})?$/.test(n)) return null
  return Math.round(Number(n) * 100)
}

/** "450,000" puede ser 450 o 450.000: se pregunta en vez de adivinar. */
export const esDudoso = (texto: string) => /^\d{1,3},\d{3}$/.test(texto.trim())

export const formatNumero = (cents: number) =>
  (cents / 100).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export const formatMonto = (cents: number, moneda: string) => `${moneda} ${formatNumero(cents)}`
/** El mismo monto con un espacio que no se corta: "USD 100,00" queda en un renglón. */
export const montoJunto = (cents: number, moneda: string) => formatMonto(cents, moneda).replace(' ', '\u00a0')

export type Saldo = {
  totalCents: number; pagadoCents: number; faltaCents: number; demasCents: number
  pct: number; decimos: number; completo: boolean
}

export function saldo(totalCents: number, pagadoCents: number): Saldo {
  const faltaCents = Math.max(0, totalCents - pagadoCents)
  const demasCents = Math.max(0, pagadoCents - totalCents)
  // Redondea, pero nunca muestra 100% ni 10 agujeros si todavía falta algo.
  const pct = !totalCents ? 0 : faltaCents > 0 ? Math.min(99, Math.round((pagadoCents / totalCents) * 100)) : 100
  const decimos = !totalCents ? 0 : faltaCents > 0 ? Math.min(9, Math.round((pagadoCents / totalCents) * 10)) : 10
  return { totalCents, pagadoCents, faltaCents, demasCents, pct, decimos, completo: totalCents > 0 && faltaCents === 0 }
}

export type TotalMoneda = Saldo & { moneda: string }

export function totalesPorMoneda(
  items: { moneda: string; totalCents: number; pagadoCents: number }[],
  monedaViaje: string,
): TotalMoneda[] {
  const por = new Map<string, { total: number; pagado: number }>()
  for (const i of items) {
    const a = por.get(i.moneda) ?? { total: 0, pagado: 0 }
    a.total += i.totalCents
    a.pagado += Math.min(i.pagadoCents, i.totalCents) // lo pagado de más no descuenta otras compras
    por.set(i.moneda, a)
  }
  return [...por.entries()]
    .sort(([a], [b]) => (a === monedaViaje ? -1 : b === monedaViaje ? 1 : a.localeCompare(b)))
    .map(([moneda, v]) => ({ moneda, ...saldo(v.total, v.pagado) }))
}

export type PagoCuenta = {
  moneda: string; monto_cents: number; equivalente_cents: number | null; fecha: string; programado: boolean; extra: boolean
}

/** Un cobro programado no cuenta como pagado hasta su fecha (ese mismo día ya cuenta). */
export function pagadoDe(gasto: { moneda: string; pagos: PagoCuenta[] }, hoy: string): number {
  return gasto.pagos.reduce((s, p) =>
    p.programado && p.fecha > hoy ? s
      : s + (p.moneda === gasto.moneda ? p.monto_cents : (p.equivalente_cents ?? 0)), 0)
}

/** El total del gasto más sus extras (siempre en la moneda de la compra). */
export const totalDe = (gasto: { total_cents: number; pagos: PagoCuenta[] }): number =>
  gasto.pagos.reduce((s, p) => (p.extra ? s + p.monto_cents : s), gasto.total_cents)

export const saldoDeGasto = (gasto: { total_cents: number; moneda: string; pagos: PagoCuenta[] }, hoy: string): Saldo =>
  saldo(totalDe(gasto), pagadoDe(gasto, hoy))
