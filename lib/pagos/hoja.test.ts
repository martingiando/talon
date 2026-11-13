import { describe, expect, it } from 'vitest'
import { fd } from '@/lib/pruebas'
import { cubre, fraseDespues, leerPago } from './hoja'

const id = crypto.randomUUID()
const base = { id, fecha: '2026-11-13' }
const leer = (c: Record<string, string>) => leerPago(fd({ ...base, ...c }), 'USD')
const errs = (c: Record<string, string>) => { const r = leer(c); return r.ok ? {} as Record<string, string> : r.errores }
const cents = (c: Record<string, string>) => { const r = leer(c); return r.ok ? r.fila.equivalente_cents : 'error' }

describe('leerPago', () => {
  it('lee un pago en la moneda del gasto', () => {
    expect(leerPago(fd({ id, fecha: '2026-11-13', monto: '300', moneda: 'USD', pagado_por: '' }), 'USD'))
      .toEqual({ ok: true, fila: { id, fecha: '2026-11-13', monto_cents: 30000, moneda: 'USD', equivalente_cents: null, pagado_por: null } })
  })
  it('pide la equivalencia si la moneda es otra', () => {
    expect(cents({ monto: '1.400.000', moneda: 'ARS', equivalente: '1.000' })).toBe(100000)
    expect(cents({ monto: '1.400.000', moneda: 'ARS', nose: 'on' })).toBeNull()
    expect(errs({ monto: '1.400.000', moneda: 'ARS' }).equivalente).toBe('Poné cuánto cubrió en USD, o marcá "Todavía no lo sé".')
  })
  it('valida monto, fecha e id', () => {
    expect(errs({ monto: '', moneda: 'USD' }).monto).toBe('Poné el monto.')
    expect(errs({ monto: '450,000', moneda: 'USD' }).monto).toBe('¿Quisiste decir 450.000? Acá la coma separa los centavos.')
    expect(errs({ fecha: '', monto: '1', moneda: 'USD' }).fecha).toBe('Poné la fecha del pago.')
    expect(leerPago(fd({ id: 'x', fecha: '2026-11-13', monto: '1', moneda: 'USD' }), 'USD').ok).toBe(false)
  })
})

describe('fraseDespues y cubre', () => {
  const disney = { moneda: 'USD', faltaCents: 154560 }
  it('dice qué pasa con la deuda', () => {
    expect(fraseDespues(disney, 'USD', 30000, 30000)).toBe('Cargás USD 300,00. Después de este pago faltan USD 1.245,60.')
    expect(fraseDespues(disney, 'USD', 154560, 154560)).toBe('Cargás USD 1.545,60. Con este pago, la compra queda paga.')
    expect(fraseDespues(disney, 'USD', 200000, 200000)).toBe('Cargás USD 2.000,00. Ojo: es USD 454,40 más de lo que falta.')
    expect(fraseDespues(disney, 'ARS', 140000000, null)).toBe('Cargás ARS 1.400.000,00. Queda sin restar de lo que falta hasta que sepas cuánto cubrió.')
  })
  it('cubre', () => {
    expect(cubre({ monedaGasto: 'USD', moneda: 'USD', montoCents: 30000, equivalenteCents: null })).toBe(30000)
    expect(cubre({ monedaGasto: 'USD', moneda: 'ARS', montoCents: 1, equivalenteCents: null })).toBeNull()
  })
})
