import { describe, expect, it } from 'vitest'
import type { PlanRow, ReservaRow } from '@/lib/supabase/filas'
import { armarDias, eventosDe, ordenAlFinal, ordenEntre } from './armar'

const viaje = { inicio: '2027-09-04', fin: '2027-09-18' }
const res = (id: string, o: Partial<ReservaRow>): ReservaRow => ({
  id, titulo: id, tipo: 'alojamiento', estado: 'reservada', viaje_id: 'v', incluida_en: null, inicio: null, fin: null,
  ciudad: null, codigo: null, detalles: {}, grupo: null, incluye: [], link: null, moneda: null, notas: null,
  precio_cents: null, proveedor: null, creado_en: '2026-01-01', ...o,
})
const plan = (id: string, o: Partial<PlanRow>): PlanRow => ({
  id, viaje_id: 'v', dia: '2027-09-06', hora: null, titulo: id, lugar: null, notas: null, orden: 0, reserva_id: null,
  creado_en: '2026-01-01', ...o,
})
const tr = (origen: string, destino: string, salida: string, llegada: string) => ({ origen, destino, salida, llegada, numero: 'X1' })
const vuelo = (tramos: ReturnType<typeof tr>[]) => res('vuelo', { tipo: 'transporte', detalles: { tramos } })
const dia = (r: ReturnType<typeof armarDias>, f: string) => [...r.dias, ...r.fuera].find((d) => d.fecha === f)!

describe('eventosDe', () => {
  it('escala el mismo día: salida y llegada finales', () => {
    const ev = eventosDe([vuelo([
      tr('Buenos Aires (EZE)', 'Miami (MIA)', '2027-09-04T08:10:00', '2027-09-04T16:05:00'),
      tr('Miami (MIA)', 'Orlando (MCO)', '2027-09-04T18:30:00', '2027-09-04T19:45:00'),
    ])])
    expect(ev.map((e) => [e.dia, e.hora, e.texto, e.detalle])).toEqual([
      ['2027-09-04', '08:10', 'Salida a Orlando', 'escala en Miami'],
      ['2027-09-04', '19:45', 'Llegada a Orlando', null],
    ])
  })
  it('sale el 03 y llega el 04', () => {
    const r = armarDias({ viaje, reservas: [vuelo([tr('A', 'B', '2027-09-03T23:00:00', '2027-09-04T07:00:00')])], planes: [] })
    expect(r.fuera.map((d) => d.fecha)).toEqual(['2027-09-03'])
    expect(dia(r, '2027-09-04').items).toHaveLength(1)
  })
  it('conexión al día siguiente: dos viajes', () => {
    const ev = eventosDe([vuelo([tr('A', 'B', '2027-09-04T08:00:00', '2027-09-04T10:00:00'), tr('B', 'C', '2027-09-05T08:00:00', '2027-09-05T10:00:00')])])
    expect(ev).toHaveLength(4)
  })
  it('alojamiento a las 00:00 no tiene hora', () => {
    const [e] = eventosDe([res('Hotel', { inicio: '2027-09-14T00:00:00' })])
    expect([e.texto, e.hora]).toEqual(['Check-in Hotel', null])
  })
  it('opciones, descartadas, parques y paquetes no dan eventos', () => {
    const f = { inicio: '2027-09-05T10:00:00', fin: '2027-09-05T12:00:00' }
    expect(eventosDe([res('a', { estado: 'opcion', ...f }), res('b', { estado: 'descartada', ...f }),
      res('c', { tipo: 'parque', ...f }), res('d', { tipo: 'paquete', ...f })])).toEqual([])
  })
})

describe('armarDias', () => {
  it('orden mixto por clave', () => {
    const reservas = [res('Hotel', { ciudad: 'Orlando', inicio: '2027-09-06T15:00:00', fin: '2027-09-06T10:00:00' })]
    const r = armarDias({ viaje, reservas, planes: [plan('p1', { titulo: 'Viaje a Orlando', orden: 750 }), plan('p2', { hora: '12:00:00', orden: 0 })] })
    expect(dia(r, '2027-09-06').items.map((i) => (i.tipo === 'evento' ? i.evento.texto : i.plan.titulo)))
      .toEqual(['Checkout Hotel', 'p2', 'Viaje a Orlando', 'Check-in Hotel'])
  })
  it('sin alojamientos', () => {
    const r = armarDias({ viaje, reservas: [], planes: [] })
    expect(r.dias).toHaveLength(15)
    expect(r.dias.every((d) => d.ciudad === null && d.dentro)).toBe(true)
    expect(r.ciudades).toEqual([])
  })
  it('ciudades cuenta días', () => {
    const r = armarDias({ viaje, reservas: [res('h', { ciudad: 'Orlando', inicio: '2027-09-04T15:00:00', fin: '2027-09-18T10:00:00' })], planes: [] })
    expect(r.ciudades).toEqual([{ ciudad: 'Orlando', dias: 15 }])
  })
  it('un plan fuera del viaje va en fuera', () => {
    const r = armarDias({ viaje, reservas: [], planes: [plan('x', { dia: '2027-09-20' })] })
    expect(r.fuera.map((d) => [d.fecha, d.dentro])).toEqual([['2027-09-20', false]])
  })
  describe('vínculo', () => {
    const parque = res('Disney', { tipo: 'parque' })
    const v = (planes: PlanRow[], reservas = [parque]) =>
      armarDias({ viaje, reservas, planes }).dias.flatMap((d) => d.items).flatMap((i) => (i.tipo === 'plan' ? [[i.plan.id, i.plan.vinculo]] : []))
    it('parque en dos días', () => {
      expect(v([plan('a', { dia: '2027-09-07', reserva_id: 'Disney' }), plan('b', { dia: '2027-09-09', reserva_id: 'Disney' })]))
        .toEqual([['a', 'entrada Disney, día 1'], ['b', 'entrada Disney, día 2']])
    })
    it('mismo día, mismo N', () => {
      expect(v([plan('a', { dia: '2027-09-07', reserva_id: 'Disney' }), plan('b', { dia: '2027-09-07', reserva_id: 'Disney' }), plan('c', { dia: '2027-09-09', reserva_id: 'Disney' })]).map((x) => x[1]))
        .toEqual(['entrada Disney, día 1', 'entrada Disney, día 1', 'entrada Disney, día 2'])
    })
    it('uno solo', () => expect(v([plan('a', { reserva_id: 'Disney' })])[0][1]).toBe('entrada Disney'))
    it('alojamiento', () => expect(v([plan('a', { reserva_id: 'Hotel RIU' })], [res('Hotel RIU', {})])[0][1]).toBe('Hotel RIU'))
    it('opción: null', () => expect(v([plan('a', { reserva_id: 'Disney' })], [{ ...parque, estado: 'opcion' }])[0][1]).toBeNull())
  })
})

describe('orden', () => {
  it('ordenEntre', () => {
    expect([ordenEntre(600, 900), ordenEntre(600, null), ordenEntre(null, 600), ordenEntre(null, null)]).toEqual([750, 601, 599, 0])
  })
  it('ordenAlFinal', () => {
    const r = armarDias({ viaje, reservas: [], planes: [plan('a', { orden: 5 }), plan('b', { orden: 9 })] })
    const d = dia(r, '2027-09-06')
    expect(ordenAlFinal(d)).toBe(10)
    expect(ordenAlFinal(d, 'b')).toBe(6)
    expect(ordenAlFinal(dia(r, '2027-09-07'))).toBe(0)
  })
})
