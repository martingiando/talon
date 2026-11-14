import { describe, expect, it } from 'vitest'
import { fd } from '@/lib/pruebas'
import { leerCobro } from './cobro'

const hoy = '2027-08-01'
const id = '11111111-1111-4111-8111-111111111111'

describe('leerCobro', () => {
  it('sin campo es "lo pago yo" sin fecha límite', () => {
    expect(leerCobro(fd({}), 'excursion', hoy)).toEqual({ ok: true, fila: { forma: 'yo', fecha_limite: null } })
  })
  it('lo pago yo con fecha límite', () => {
    expect(leerCobro(fd({ cobro: 'yo', cobro_fecha_limite: '2027-08-20' }), 'excursion', hoy))
      .toEqual({ ok: true, fila: { forma: 'yo', fecha_limite: '2027-08-20' } })
  })
  it('ya está pago', () => {
    expect(leerCobro(fd({ cobro: 'pagado', cobro_fecha: hoy, cobro_pagado_por: 'u1', cobro_pago_id: id }), 'excursion', hoy))
      .toEqual({ ok: true, fila: { forma: 'pagado', fecha: hoy, pagado_por: 'u1', pago_id: id } })
  })
  it('ya está pago sin fecha', () => {
    expect(leerCobro(fd({ cobro: 'pagado' }), 'excursion', hoy)).toEqual({ ok: false, errores: { cobro_fecha: 'Poné la fecha del pago.' } })
  })
  it('se cobra solo', () => {
    expect(leerCobro(fd({ cobro: 'programado', cobro_fecha: '2027-08-22', cobro_pago_id: id }), 'excursion', hoy))
      .toEqual({ ok: true, fila: { forma: 'programado', fecha: '2027-08-22', pago_id: id } })
  })
  it('se cobra solo: la fecha igual a hoy da error', () => {
    expect(leerCobro(fd({ cobro: 'programado', cobro_fecha: hoy }), 'excursion', hoy)).toMatchObject({ ok: false, errores: {
      cobro_fecha: 'La fecha del cobro tiene que ser después de hoy. Si ya se cobró, elegí "Ya está pago".' } })
  })
  it('se paga en el alojamiento', () => {
    expect(leerCobro(fd({ cobro: 'alojamiento' }), 'alojamiento', hoy)).toEqual({ ok: true, fila: { forma: 'alojamiento' } })
    expect(leerCobro(fd({ cobro: 'alojamiento' }), 'excursion', hoy)).toEqual({ ok: false, errores: { cobro: 'Solo un alojamiento se paga en el alojamiento.' } })
  })
})
