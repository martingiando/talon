import { describe, expect, it } from 'vitest'
import type { ReservaRow } from '@/lib/supabase/filas'
import { armarDias } from './armar'
import { diasLibres, diasSueltos, proximo } from './resumen'

const res = (id: string, o: Partial<ReservaRow>): ReservaRow => ({
  id, titulo: id, tipo: 'alojamiento', estado: 'reservada', viaje_id: 'v', incluida_en: null, inicio: null, fin: null,
  ciudad: null, codigo: null, detalles: {}, grupo: null, incluye: [], link: null, moneda: null, notas: null,
  precio_cents: null, proveedor: null, sin_precio: false, creado_en: '2026-01-01', ...o,
})

describe('diasLibres', () => {
  it('junta los días sin ítems; check-in y checkout no son libres', () => {
    const hotel = res('Hotel RIU', { ciudad: 'Miami', inicio: '2027-09-14T15:00:00', fin: '2027-09-18T11:00:00' })
    const { dias } = armarDias({ viaje: { inicio: '2027-09-14', fin: '2027-09-18' }, reservas: [hotel], planes: [] })
    expect(diasLibres(dias)).toEqual([{ fechas: ['2027-09-15', '2027-09-16', '2027-09-17'], ciudad: 'Miami' }])
  })
  it('se parte si cambia la ciudad o si hay un día con ítems en el medio', () => {
    const d = (fecha: string, ciudad: string | null, items: number): never =>
      ({ fecha, ciudad, dentro: true, items: Array(items).fill({}) }) as never
    expect(diasLibres([d('2027-09-01', 'A', 0), d('2027-09-02', 'B', 0), d('2027-09-03', 'B', 1), d('2027-09-04', 'B', 0)]).map((g) => [g.fechas, g.ciudad]))
      .toEqual([[['2027-09-01'], 'A'], [['2027-09-02'], 'B'], [['2027-09-04'], 'B']])
  })
  const d = (fecha: string, ciudad: string | null, dentro = true): never => ({ fecha, ciudad, dentro, items: [] }) as never
  it('sin ciudad también se juntan', () => {
    expect(diasLibres([d('2027-09-01', null), d('2027-09-02', null)])).toEqual([{ fechas: ['2027-09-01', '2027-09-02'], ciudad: null }])
  })
  it('un día fuera del viaje en el medio no es libre y corta el grupo', () => {
    expect(diasLibres([d('2027-09-01', 'A'), d('2027-09-02', 'A', false), d('2027-09-03', 'A')]).map((g) => g.fechas))
      .toEqual([['2027-09-01'], ['2027-09-03']])
  })
})

describe('proximo', () => {
  const vuelo = res('vuelo', {
    tipo: 'transporte',
    detalles: { tramos: [
      { origen: 'Buenos Aires (EZE)', destino: 'Miami (MIA)', salida: '2027-09-04T08:10:00', llegada: '2027-09-04T16:05:00' },
      { origen: 'Miami (MIA)', destino: 'Orlando (MCO)', salida: '2027-09-04T18:30:00', llegada: '2027-09-04T19:45:00' },
    ] },
  })
  const { dias, fuera } = armarDias({ viaje: { inicio: '2027-09-04', fin: '2027-09-18' }, reservas: [vuelo], planes: [] })
  it('antes del viaje: el primer ítem', () => {
    expect(proximo(dias, fuera, { fecha: '2026-11-14', hora: '03:00' })).toEqual({ fecha: '2027-09-04', hora: '08:10', texto: 'Salida a Orlando' })
  })
  it('hoy: el primero que no pasó', () => {
    expect(proximo(dias, fuera, { fecha: '2027-09-04', hora: '09:00' })).toMatchObject({ hora: '19:45', texto: 'Llegada a Orlando' })
  })
  it('lo que es justo ahora todavía cuenta', () => {
    expect(proximo(dias, fuera, { fecha: '2027-09-04', hora: '08:10' })).toMatchObject({ hora: '08:10', texto: 'Salida a Orlando' })
  })
  it('puede ser algo de fuera de las fechas: el vuelo de la víspera', () => {
    const vispera = res('vispera', { tipo: 'transporte', detalles: { tramos: [{ origen: 'A', destino: 'Miami (MIA)', salida: '2027-09-03T23:00:00', llegada: '2027-09-04T07:00:00' }] } })
    const r = armarDias({ viaje: { inicio: '2027-09-04', fin: '2027-09-18' }, reservas: [vispera], planes: [] })
    expect(proximo(r.dias, r.fuera, { fecha: '2026-11-14', hora: '03:00' })).toEqual({ fecha: '2027-09-03', hora: '23:00', texto: 'Salida a Miami' })
  })
  it('lo próximo del día de salida es el vuelo', () => {
    const reservas = [
      res('a-hotel', { titulo: 'Sunny Isles Beach', ciudad: 'Miami', inicio: '2027-09-04T00:00:00', fin: '2027-09-10T00:00:00' }),
      res('z-vuelo', { tipo: 'transporte', inicio: '2027-09-04T00:00:00', detalles: { tramos: [{ origen: 'Buenos Aires (EZE)', destino: 'Miami (MIA)', salida: '2027-09-04T00:00:00', llegada: '2027-09-04T00:00:00' }] } }),
    ]
    const r = armarDias({ viaje: { inicio: '2027-09-04', fin: '2027-09-18' }, reservas, planes: [] })
    expect(proximo(r.dias, r.fuera, { fecha: '2027-09-04', hora: '00:00' })).toMatchObject({ texto: 'Salida a Miami' })
  })
  it('terminado el viaje: null', () => {
    expect(proximo(dias, fuera, { fecha: '2027-09-19', hora: '09:00' })).toBeNull()
  })
  it('un plan sin hora de hoy cuenta, y usa su título', () => {
    const planes = [{ id: 'p', viaje_id: 'v', dia: '2027-09-05', hora: null, titulo: 'Playa', lugar: null, notas: null, orden: 0, reserva_id: null, creado_en: '2026-01-01' }]
    const r = armarDias({ viaje: { inicio: '2027-09-04', fin: '2027-09-18' }, reservas: [], planes })
    expect(proximo(r.dias, r.fuera, { fecha: '2027-09-05', hora: '22:00' })).toEqual({ fecha: '2027-09-05', hora: null, texto: 'Playa' })
  })
})

describe('diasSueltos', () => {
  it('mismo mes y meses distintos', () => {
    expect(diasSueltos(['2027-09-15', '2027-09-16', '2027-09-17'])).toBe('15, 16 y 17 de sep')
    expect(diasSueltos(['2027-09-30', '2027-10-01'])).toBe('30 de sep y 1 de oct')
    expect(diasSueltos(['2027-09-04', '2027-09-05', '2027-09-06', '2027-09-07'])).toBe('4 al 7 de sep')
    expect(diasSueltos(['2027-09-30', '2027-10-01', '2027-10-02', '2027-10-03'])).toBe('30 de sep al 3 de oct')
    expect(diasSueltos(['2027-09-15'])).toBe('15 de sep')
  })
})
