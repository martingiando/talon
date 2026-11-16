import { describe, expect, it } from 'vitest'
import { armarGastosHoy, armarGastosViaje, juntarGastos, leerGastoViaje, type Pendiente } from '@/lib/gastosViaje'
import type { GastoViajeRow, IntegranteRow } from '@/lib/supabase/filas'

const ID = '11111111-1111-4111-8111-111111111111'
const gente = [{ id: 'yo', nombre: 'Martín' }, { id: 'ch', nombre: 'Chiara' }] as IntegranteRow[]
const fila = (o: Partial<GastoViajeRow>): GastoViajeRow => ({
  id: 'x', viaje_id: 'v', dia: '2027-09-11', concepto: 'Top Golf', monto_cents: 12000, moneda: 'USD', pagado_por: 'yo',
  categoria: 'salidas', creado_en: '', ticket_ruta: null, ...o,
})
const form = (o: Record<string, string>) => { const f = new FormData(); for (const [k, v] of Object.entries({ id: ID, dia: '2027-09-11', concepto: 'Top Golf', monto: '120', moneda: 'USD', ...o })) f.set(k, v); return f }

describe('armarGastosViaje', () => {
  const filas = juntarGastos([fila({}), fila({ id: 'y', dia: '2027-09-12', concepto: 'Cheesecake Factory', monto_cents: 9000, categoria: 'comida', pagado_por: 'ch' })], [])
  it('días del más nuevo al más viejo, totales y categorías', () => {
    const r = armarGastosViaje(filas, gente, 'yo')
    expect(r.dias.map((d) => d.fecha)).toEqual(['2027-09-12', '2027-09-11'])
    expect(r.dias[0].items[0]).toMatchObject({ concepto: 'Cheesecake Factory', quien: 'Chiara', categoria: 'Comida' })
    expect(r.dias[1].items[0].quien).toBe('Vos')
    expect(r.totales).toEqual([{ moneda: 'USD', cents: 21000 }])
    expect(r.porCategoria).toEqual([{ moneda: 'USD', partes: [{ categoria: 'Comida', cents: 9000 }, { categoria: 'Salidas', cents: 12000 }] }])
  })
  it('un gasto en ARS va en su propio total', () => {
    const r = armarGastosViaje([...filas, ...juntarGastos([fila({ id: 'z', moneda: 'ARS', monto_cents: 500000, categoria: null })], [])], gente, 'yo', 'USD')
    expect(r.totales).toEqual([{ moneda: 'USD', cents: 21000 }, { moneda: 'ARS', cents: 500000 }])
    // la moneda del viaje va primero aunque la fila de ARS venga antes
    expect(armarGastosViaje([...juntarGastos([fila({ id: 'z', moneda: 'ARS' })], []), ...filas], gente, 'yo', 'USD').totales.map((t) => t.moneda)).toEqual(['USD', 'ARS'])
  })
})

describe('leerGastoViaje', () => {
  it('lee un gasto válido', () => {
    expect(leerGastoViaje(form({ categoria: 'salidas', pagado_por: 'p' }), 'USD')).toEqual({ ok: true, fila: {
      id: ID, dia: '2027-09-11', concepto: 'Top Golf', monto_cents: 12000, moneda: 'USD', pagado_por: 'p', categoria: 'salidas' } })
  })
  it('errores', () => {
    const r = leerGastoViaje(form({ concepto: ' ', dia: '', monto: '', categoria: 'comida' }), 'USD')
    expect(r).toEqual({ ok: false, errores: { concepto: 'Poné qué fue.', dia: 'Poné el día.', monto: 'Poné el monto.' } })
  })
  it('la categoría es obligatoria y tiene que ser de la lista', () => {
    expect(leerGastoViaje(form({}), 'USD')).toMatchObject({ ok: false, errores: { categoria: 'Elegí una categoría.' } })
    expect(leerGastoViaje(form({ categoria: 'toString' }), 'USD')).toMatchObject({ ok: false, errores: { categoria: 'Elegí una categoría de la lista.' } })
  })
})

const pend = (id: string, dia: string, o: Partial<Pendiente> = {}, f: Partial<Pendiente['fila']> = {}): Pendiente => ({
  id, usuarioId: 'u', viajeId: 'v', foto: null, error: null, subidoEn: null, creadoEn: Date.parse(`${dia}T12:00:00Z`),
  fila: { id, dia, concepto: 'Café', monto_cents: 500, moneda: 'USD', pagado_por: 'yo', categoria: 'comida', ticket_ruta: null, ...f }, ...o,
})

describe('juntarGastos', () => {
  it('si está en la base y en la cola, gana la base', () => {
    const r = juntarGastos([fila({ id: 'a', concepto: 'De la base' })], [pend('a', '2027-09-11', {}, { concepto: 'De la cola' })])
    expect(r).toHaveLength(1)
    expect(r[0]).toMatchObject({ id: 'a', concepto: 'De la base', estado: 'subido', error: null })
  })
  it('estados de la cola', () => {
    const r = juntarGastos([], [pend('a', '2027-09-11', { error: 'Quien pagó ya no está en el viaje.' }), pend('b', '2027-09-11'), pend('c', '2027-09-11', { subidoEn: 1 })])
    expect(r.map((g) => g.estado)).toEqual(['error', 'pendiente', 'subido'])
    expect(r[0].error).toBe('Quien pagó ya no está en el viaje.')
    expect(r[1].creado_en).toBe(new Date(Date.parse('2027-09-11T12:00:00Z')).toISOString())
  })
})

describe('armarGastosHoy', () => {
  const todos = juntarGastos([], [
    pend('a', '2027-09-14', { subidoEn: 1 }), pend('b', '2027-09-14'), pend('c', '2027-09-13'), pend('d', '2027-09-12'), pend('e', '2027-09-13', { subidoEn: 1 }),
  ])
  it('el día suma solo hoy y por subir va del más viejo al más nuevo', () => {
    const r = armarGastosHoy(todos, gente, 'yo', '2027-09-14', 'USD')
    expect(r.dia.totales).toEqual([{ moneda: 'USD', cents: 1000 }])
    expect(r.porSubir.map((x) => x.id)).toEqual(['d', 'c'])
    expect(r.porSubir[0]).toMatchObject({ estado: 'pendiente', quien: 'Vos', ticket: false })
  })
})

it('un ítem con ticket_ruta lleva ticket: true', () => {
  const r = armarGastosViaje(juntarGastos([fila({ ticket_ruta: 'v/gastos/a/b.jpg' })], []), gente, 'yo')
  expect(r.dias[0].items[0].ticket).toBe(true)
})
