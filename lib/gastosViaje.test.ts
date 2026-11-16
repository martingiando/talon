import { describe, expect, it } from 'vitest'
import { armarGastosViaje, leerGastoViaje } from '@/lib/gastosViaje'
import type { GastoViajeRow, IntegranteRow } from '@/lib/supabase/filas'

const ID = '11111111-1111-4111-8111-111111111111'
const gente = [{ id: 'yo', nombre: 'Martín' }, { id: 'ch', nombre: 'Chiara' }] as IntegranteRow[]
const fila = (o: Partial<GastoViajeRow>): GastoViajeRow => ({
  id: 'x', viaje_id: 'v', dia: '2027-09-11', concepto: 'Top Golf', monto_cents: 12000, moneda: 'USD', pagado_por: 'yo',
  categoria: 'salidas', creado_en: '', ticket_ruta: null, ...o,
})
const form = (o: Record<string, string>) => { const f = new FormData(); for (const [k, v] of Object.entries({ id: ID, dia: '2027-09-11', concepto: 'Top Golf', monto: '120', moneda: 'USD', ...o })) f.set(k, v); return f }

describe('armarGastosViaje', () => {
  const filas = [fila({}), fila({ id: 'y', dia: '2027-09-12', concepto: 'Cheesecake Factory', monto_cents: 9000, categoria: 'comida', pagado_por: 'ch' })]
  it('días del más nuevo al más viejo, totales y categorías', () => {
    const r = armarGastosViaje(filas, gente, 'yo')
    expect(r.dias.map((d) => d.fecha)).toEqual(['2027-09-12', '2027-09-11'])
    expect(r.dias[0].items[0]).toMatchObject({ concepto: 'Cheesecake Factory', quien: 'Chiara', categoria: 'Comida' })
    expect(r.dias[1].items[0].quien).toBe('Vos')
    expect(r.totales).toEqual([{ moneda: 'USD', cents: 21000 }])
    expect(r.porCategoria).toEqual([{ moneda: 'USD', partes: [{ categoria: 'Comida', cents: 9000 }, { categoria: 'Salidas', cents: 12000 }] }])
  })
  it('un gasto en ARS va en su propio total', () => {
    const r = armarGastosViaje([...filas, fila({ id: 'z', moneda: 'ARS', monto_cents: 500000, categoria: null })], gente, 'yo', 'USD')
    expect(r.totales).toEqual([{ moneda: 'USD', cents: 21000 }, { moneda: 'ARS', cents: 500000 }])
    // la moneda del viaje va primero aunque la fila de ARS venga antes
    expect(armarGastosViaje([fila({ id: 'z', moneda: 'ARS' }), ...filas], gente, 'yo', 'USD').totales.map((t) => t.moneda)).toEqual(['USD', 'ARS'])
  })
})

describe('leerGastoViaje', () => {
  it('lee un gasto válido', () => {
    expect(leerGastoViaje(form({ categoria: 'salidas', pagado_por: 'p' }), 'USD')).toEqual({ ok: true, fila: {
      id: ID, dia: '2027-09-11', concepto: 'Top Golf', monto_cents: 12000, moneda: 'USD', pagado_por: 'p', categoria: 'salidas' } })
  })
  it('errores', () => {
    const r = leerGastoViaje(form({ concepto: ' ', dia: '', monto: '' }), 'USD')
    expect(r).toEqual({ ok: false, errores: { concepto: 'Poné qué fue.', dia: 'Poné el día.', monto: 'Poné el monto.' } })
  })
})
