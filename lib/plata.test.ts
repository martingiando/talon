import { test, expect } from 'vitest'
import { parseMonto, esDudoso, formatMonto, formatNumero, saldo, totalesPorMoneda, pagadoDe, totalDe } from './plata'
import type { PagoCuenta } from './plata'

test('parseMonto lee formatos de acá y de afuera', () => {
  expect(parseMonto('1.545,60')).toBe(154560)
  expect(parseMonto('1,545.60')).toBe(154560)   // si hay punto y coma, el último separa los centavos
  expect(parseMonto('1545,6')).toBe(154560)
  expect(parseMonto('300.5')).toBe(30050)
  expect(parseMonto('450.000')).toBe(45000000)
  expect(parseMonto('1.545')).toBe(154500)
  expect(parseMonto(' 12 ')).toBe(1200)
  expect(parseMonto('0')).toBe(0)
})
test('parseMonto rechaza lo inválido o ambiguo', () => {
  for (const t of ['', 'abc', '-50', 'USD 300', '1545,605', '1.5.5', '450,000', '1,545'])
    expect(parseMonto(t)).toBeNull()
})
test('esDudoso', () => {
  expect(esDudoso('450,000')).toBe(true)
  expect(esDudoso(' 1,545 ')).toBe(true)
  expect(esDudoso('450,00')).toBe(false)
  expect(esDudoso('1.545,60')).toBe(false)
})
test('formatMonto', () => {
  expect(formatMonto(154560, 'USD')).toBe('USD 1.545,60')
  expect(formatMonto(140000000, 'ARS')).toBe('ARS 1.400.000,00')
  expect(formatNumero(92023)).toBe('920,23')
})
test('saldo con los datos reales', () => {
  expect(saldo(230576, 76016)).toMatchObject({ faltaCents: 154560, pct: 33, decimos: 3, completo: false })
  expect(saldo(194220, 98800)).toMatchObject({ faltaCents: 95420, pct: 51, decimos: 5 })
  expect(saldo(92023, 0)).toMatchObject({ faltaCents: 92023, pct: 0, decimos: 0 })
})
test('saldo nunca muestra completo si falta algo', () => {
  expect(saldo(10000, 9996)).toMatchObject({ faltaCents: 4, pct: 99, decimos: 9, completo: false })
  expect(saldo(10000, 10000)).toMatchObject({ faltaCents: 0, pct: 100, decimos: 10, completo: true })
  expect(saldo(10000, 12000)).toMatchObject({ faltaCents: 0, demasCents: 2000, completo: true })
})
test('totalesPorMoneda no mezcla monedas ni descuenta lo pagado de más', () => {
  const t = totalesPorMoneda([
    { moneda: 'USD', totalCents: 230576, pagadoCents: 76016 },
    { moneda: 'USD', totalCents: 194220, pagadoCents: 98800 },
    { moneda: 'USD', totalCents: 92023, pagadoCents: 0 },
    { moneda: 'ARS', totalCents: 100000, pagadoCents: 150000 },
  ], 'USD')
  expect(t.map(x => x.moneda)).toEqual(['USD', 'ARS'])
  expect(t[0]).toMatchObject({ totalCents: 516819, pagadoCents: 174816, faltaCents: 342003, pct: 34, decimos: 3 })
  expect(t[1]).toMatchObject({ pagadoCents: 100000, completo: true })
})
const pg = (o: Partial<PagoCuenta>): PagoCuenta => ({
  moneda: 'USD', monto_cents: 0, equivalente_cents: null, fecha: '2027-01-01', programado: false, extra: false, ...o,
})
test('pagadoDe cuenta la equivalencia y no resta lo que no se sabe', () => {
  expect(pagadoDe({ moneda: 'USD', pagos: [
    pg({ monto_cents: 40000 }),
    pg({ moneda: 'ARS', monto_cents: 140000000, equivalente_cents: 100000 }),
    pg({ moneda: 'ARS', monto_cents: 50000000 }),
  ] }, '2027-08-21')).toBe(140000)
})
test('pagadoDe: un programado cuenta desde su fecha, ese mismo día incluido', () => {
  const g = { moneda: 'USD', pagos: [pg({ monto_cents: 59475, fecha: '2027-08-22', programado: true })] }
  expect(pagadoDe(g, '2027-08-21')).toBe(0)
  expect(pagadoDe(g, '2027-08-22')).toBe(59475)
})
test('totalDe suma los extras al total', () => {
  expect(totalDe({ total_cents: 320000, pagos: [pg({ monto_cents: 10000, extra: true }), pg({ monto_cents: 5000 })] })).toBe(330000)
})
