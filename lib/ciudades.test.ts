import { describe, expect, it } from 'vitest'
import type { ReservaRow } from '@/lib/supabase/filas'
import { ciudadDelDia, coloresDeCiudad, nochesDelViaje } from './ciudades'

const viaje = { inicio: '2027-09-04', fin: '2027-09-18' }
const res = (id: string, o: Partial<ReservaRow>): ReservaRow => ({
  id, titulo: id, tipo: 'alojamiento', estado: 'reservada', viaje_id: 'v', incluida_en: null, inicio: null, fin: null,
  ciudad: null, codigo: null, detalles: {}, grupo: null, incluye: [], link: null, moneda: null, notas: null,
  precio_cents: null, proveedor: null, sin_precio: false, creado_en: '2026-01-01', ...o,
})
const reservas = [
  res('pop', { ciudad: 'Orlando', inicio: '2027-09-04T16:00:00', fin: '2027-09-11T11:00:00' }),
  res('cabana', { ciudad: 'Orlando', inicio: '2027-09-11T16:00:00', fin: '2027-09-15T11:00:00' }),
  res('riu', { ciudad: 'Miami', inicio: '2027-09-15T15:00:00', fin: '2027-09-18T12:00:00' }),
]

describe('ciudades', () => {
  const noches = nochesDelViaje(viaje, reservas)
  it('una entrada por noche', () => {
    expect(noches).toHaveLength(14)
    expect(noches.find((x) => x.n === '2027-09-04')?.ciudad).toBe('Orlando')
    expect(noches.find((x) => x.n === '2027-09-17')?.ciudad).toBe('Miami')
  })
  it('cada noche lleva su reserva, o null', () => {
    expect(noches.find((x) => x.n === '2027-09-17')?.reservaId).toBe('riu')
    expect(nochesDelViaje(viaje, []).every((x) => x.reservaId === null)).toBe(true)
  })
  it('el último día usa la noche anterior', () => expect(ciudadDelDia(noches, 14)).toBe('Miami'))
  it('sin alojamientos todo es null', () => {
    const n = nochesDelViaje(viaje, [])
    expect(n.every((x) => x.ciudad === null)).toBe(true)
    expect(ciudadDelDia(n, 14)).toBeNull()
  })
  it('colores por orden de aparición', () => {
    const c = coloresDeCiudad(['Orlando', null, 'Miami', 'Orlando'])
    expect([...c]).toEqual([['Orlando', 'var(--orl)'], ['Miami', 'var(--mia)']])
  })
})
