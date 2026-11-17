import { describe, expect, it } from 'vitest'
import { cuandoSeGuardo, esCopia, guardable, urlsAGuardar, viajeAGuardar } from './sinConexion'

describe('sin conexión', () => {
  const a = { id: 'a', inicio: '2027-09-04', fin: '2027-09-18' }, b = { id: 'b', inicio: '2027-07-10', fin: '2027-07-20' }
  it('elige el viaje a guardar', () => {
    expect(viajeAGuardar([a, b], '2027-09-12')).toBe('a') // en curso
    expect(viajeAGuardar([a, b], '2027-06-01')).toBe('b') // el próximo en empezar
    expect(viajeAGuardar([a, b], '2027-12-01')).toBeNull()
  })
  it('arma las urls', () => {
    expect(urlsAGuardar('v', [{ id: 'r1', estado: 'reservada' }, { id: 'r2', estado: 'opcion' }], [{ id: 'a1', reserva_id: 'r1' }, { id: 'a2', reserva_id: 'r2' }]))
      .toEqual(['/', '/viajes/v/hoy', '/viajes/v/dias', '/viajes/v/valija', '/viajes/v/reservas/r1', '/viajes/v/adjuntos/a1', '/viajes/v/adjuntos/a1/archivo'])
    expect(urlsAGuardar(null, [], [])).toEqual(['/'])
  })
  it('dice cuándo se guardó', () => {
    expect(cuandoSeGuardo(new Date(2027, 8, 7, 8, 12).getTime(), new Date(2027, 8, 7, 20, 0))).toBe('hoy a las 08:12')
    expect(cuandoSeGuardo(new Date(2027, 8, 6, 21, 40).getTime(), new Date(2027, 8, 7, 9, 0))).toBe('el lun 6 a las 21:40')
  })
  it('guardable y esCopia', () => {
    expect(guardable({ ok: true, redirected: false })).toBe(true)
    expect(guardable({ ok: true, redirected: true })).toBe(false) // sesión vencida: es /login
    expect(guardable({ ok: false, redirected: false })).toBe(false)
    const t = 1_900_000_000_000
    expect([esCopia(t - 31_000, t), esCopia(t - 5_000, t), esCopia(t + 1_000, t)]).toEqual([true, false, false])
  })
})
