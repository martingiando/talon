import { describe, expect, it } from 'vitest'
import type { PlanRow, ReservaRow } from '@/lib/supabase/filas'
import { armarDias, eventosDe, ordenAlFinal, ordenEntre } from './armar'

const viaje = { inicio: '2027-09-04', fin: '2027-09-18' }
const res = (id: string, o: Partial<ReservaRow>): ReservaRow => ({
  id, titulo: id, tipo: 'alojamiento', estado: 'reservada', viaje_id: 'v', incluida_en: null, inicio: null, fin: null,
  ciudad: null, codigo: null, detalles: {}, grupo: null, incluye: [], link: null, moneda: null, notas: null,
  precio_cents: null, proveedor: null, sin_precio: false, creado_en: '2026-01-01', ...o,
})
const plan = (id: string, o: Partial<PlanRow>): PlanRow => ({
  id, viaje_id: 'v', dia: '2027-09-06', hora: null, titulo: id, lugar: null, notas: null, orden: 0, reserva_id: null,
  creado_en: '2026-01-01', ...o,
})
const tr = (origen: string, destino: string, salida: string, llegada: string) => ({ origen, destino, salida, llegada, numero: 'X1' })
const vuelo = (tramos: ReturnType<typeof tr>[]) => res('vuelo', { tipo: 'transporte', detalles: { tramos } })
const dia = (r: ReturnType<typeof armarDias>, f: string) => [...r.dias, ...r.fuera].find((d) => d.fecha === f)!

describe('eventosDe', () => {
  it('un extra no arma eventos', () => {
    expect(eventosDe([res('seguro', { tipo: 'extra', inicio: '2027-09-04T00:00:00', fin: '2027-09-18T00:00:00' })])).toEqual([])
  })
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
  it('un ida y vuelta en el día son dos viajes', () => {
    const r = res('ferry', { tipo: 'transporte', detalles: { ida_y_vuelta: true, tramos: [tr('A', 'B', '2027-09-04T08:00:00', '2027-09-04T10:00:00'), tr('B', 'A', '2027-09-04T17:00:00', '2027-09-04T19:00:00')] } })
    expect(eventosDe([r]).map((e) => [e.hora, e.texto])).toEqual([['08:00', 'Salida a B'], ['10:00', 'Llegada a B'], ['17:00', 'Salida a A'], ['19:00', 'Llegada a A']])
  })
  it('sale el 03 y llega el 04', () => {
    const r = armarDias({ viaje, reservas: [vuelo([tr('A', 'B', '2027-09-03T23:00:00', '2027-09-04T07:00:00')])], planes: [] })
    expect(r.fuera.map((d) => d.fecha)).toEqual(['2027-09-03'])
    expect(dia(r, '2027-09-04').items.map((i) => i.tipo === 'evento' && [i.evento.hora, i.evento.texto])).toEqual([['07:00', 'Llegada a B']])
    expect(dia(r, '2027-09-03').items.map((i) => i.tipo === 'evento' && [i.evento.hora, i.evento.texto])).toEqual([['23:00', 'Salida a B']])
  })
  it('conexión al día siguiente: dos viajes', () => {
    const ev = eventosDe([vuelo([tr('A', 'B', '2027-09-04T08:00:00', '2027-09-04T10:00:00'), tr('B', 'C', '2027-09-05T08:00:00', '2027-09-05T10:00:00')])])
    expect(ev.map((e) => [e.dia, e.texto, e.detalle])).toEqual([
      ['2027-09-04', 'Salida a B', null], ['2027-09-04', 'Llegada a B', null],
      ['2027-09-05', 'Salida a C', null], ['2027-09-05', 'Llegada a C', null],
    ])
  })
  it('varias escalas en plural', () => {
    const [e] = eventosDe([vuelo([tr('A', 'B (BBB)', '2027-09-04T08:00:00', '2027-09-04T09:00:00'), tr('B', 'C', '2027-09-04T10:00:00', '2027-09-04T11:00:00'), tr('C', 'D', '2027-09-04T12:00:00', '2027-09-04T13:00:00')])])
    expect([e.texto, e.detalle]).toEqual(['Salida a D', 'escalas en B y C'])
  })
  it('un tramo sin destino no deja espacio colgando', () => {
    const ev = eventosDe([vuelo([{ origen: 'A', salida: '2027-09-04T08:00:00', llegada: '2027-09-04T09:00:00' } as never])])
    expect(ev.map((e) => e.texto)).toEqual(['Salida', 'Llegada'])
  })
  it('transporte sin tramos', () => {
    const t = res('Bus', { tipo: 'transporte', inicio: '2027-09-04T08:00:00', fin: '2027-09-04T10:30:00' })
    expect(eventosDe([t, { ...t, id: 'x', titulo: '' }]).map((e) => [e.texto, e.hora])).toEqual([
      ['Salida: Bus', '08:00'], ['Llegada: Bus', '10:30'], ['Salida', '08:00'], ['Llegada', '10:30'],
    ])
  })
  it('un transporte sin tramos (dato viejo) arma la salida con inicio', () => {
    expect(eventosDe([res('v', { tipo: 'transporte', titulo: 'Vuelo ida', inicio: '2027-09-04T00:00:00' })]))
      .toEqual([expect.objectContaining({ texto: 'Salida: Vuelo ida', dia: '2027-09-04' })])
  })
  it('auto y excursión con su detalle', () => {
    const ev = eventosDe([
      res('auto', { tipo: 'alquiler_auto', inicio: '2027-09-05T10:00:00', fin: '2027-09-07T10:00:00', detalles: { retiro_lugar: 'MIA', devolucion_lugar: 'Hotel' } }),
      res('Everglades', { tipo: 'excursion', inicio: '2027-09-06T09:00:00', detalles: { punto_encuentro: 'el lobby' } }),
      res('Sola', { tipo: 'excursion', inicio: '2027-09-06T11:00:00' }),
    ])
    expect(ev.map((e) => [e.texto, e.detalle])).toEqual([
      ['Retiro del auto', 'MIA'], ['Devolución del auto', 'Hotel'], ['Everglades', 'encuentro en el lobby'], ['Sola', null],
    ])
  })
  it('el orden no depende de cómo vuelven las reservas: por inicio y después por id', () => {
    const tarde = res('tarde', { tipo: 'excursion', inicio: '2027-09-07T00:00:00' })
    const b = res('b', { tipo: 'excursion', inicio: '2027-09-06T00:00:00' })
    const a = res('a', { tipo: 'excursion', inicio: '2027-09-06T00:00:00' })
    expect(eventosDe([tarde, b, a]).map((e) => e.texto)).toEqual(['a', 'b', 'tarde'])
    expect(eventosDe([a, tarde, b])).toEqual(eventosDe([tarde, b, a]))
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
    const reservas = [
      res('A', { ciudad: 'Orlando', inicio: '2027-09-04T15:00:00', fin: '2027-09-06T10:00:00' }),
      res('B', { ciudad: 'Orlando', inicio: '2027-09-06T15:00:00', fin: '2027-09-08T10:00:00' }),
    ]
    const r = armarDias({ viaje, reservas, planes: [plan('p1', { titulo: 'Viaje a Orlando', orden: 750 }), plan('p2', { hora: '12:00:00', orden: 0 })] })
    expect(dia(r, '2027-09-06').items.map((i) => (i.tipo === 'evento' ? i.evento.texto : i.plan.titulo)))
      .toEqual(['Checkout A', 'p2', 'Viaje a Orlando', 'Check-in B'])
  })
  it('empates: evento antes que plan, planes por id; sin hora los eventos siguen 1520+0.001i', () => {
    const reservas = [res('H', { inicio: '2027-09-06T10:00:00' }), res('E1', { tipo: 'excursion', inicio: '2027-09-06T00:00:00' }), res('E2', { tipo: 'excursion', inicio: '2027-09-06T00:00:00' })]
    const planes = [plan('z', { hora: '10:00:00' }), plan('a', { hora: '10:00:00' }), plan('m', { orden: 1520.001 })]
    const items = dia(armarDias({ viaje, reservas, planes }), '2027-09-06').items
    expect(items.map((i) => [i.tipo === 'evento' ? i.evento.texto : i.plan.id, i.clave])).toEqual([
      ['Check-in H', 600], ['a', 600], ['z', 600], ['E1', 1520], ['E2', 1520.001], ['m', 1520.001],
    ])
  })
  const textos = (r: ReturnType<typeof armarDias>, f: string) => dia(r, f).items.map((i) => (i.tipo === 'evento' ? i.evento.texto : i.plan.titulo))
  it('sin horas, la salida va antes que el check-in', () => {
    const reservas = [
      res('a-hotel', { titulo: 'Sunny Isles Beach', ciudad: 'Miami', inicio: '2027-09-04T00:00:00', fin: '2027-09-10T00:00:00' }),
      { ...vuelo([tr('Buenos Aires (EZE)', 'Miami (MIA)', '2027-09-04T00:00:00', '2027-09-04T00:00:00')]), inicio: '2027-09-04T00:00:00' }, // mismo inicio y el id del hotel va antes: solo el momento los ordena
    ]
    expect(textos(armarDias({ viaje, reservas, planes: [] }), '2027-09-04')).toEqual(['Salida a Miami', 'Llegada a Miami', 'Check-in Sunny Isles Beach'])
  })
  it('un checkout sin hora va antes de un vuelo con hora', () => {
    const reservas = [
      res('Hotel', { inicio: '2027-09-01T15:00:00', fin: '2027-09-04T00:00:00' }),
      vuelo([tr('Orlando (MCO)', 'Miami (MIA)', '2027-09-04T08:10:00', '2027-09-04T09:10:00')]),
    ]
    expect(textos(armarDias({ viaje, reservas, planes: [] }), '2027-09-04')).toEqual(['Checkout Hotel', 'Salida a Miami', 'Llegada a Miami'])
  })
  it('un check-in sin hora va después de una llegada con hora', () => {
    const reservas = [
      res('Hotel', { inicio: '2027-09-04T00:00:00' }),
      vuelo([tr('Buenos Aires (EZE)', 'Miami (MIA)', '2027-09-04T08:10:00', '2027-09-04T16:05:00')]),
    ]
    expect(textos(armarDias({ viaje, reservas, planes: [] }), '2027-09-04')).toEqual(['Salida a Miami', 'Llegada a Miami', 'Check-in Hotel'])
  })
  it('paquete: día N', () => {
    const v = armarDias({ viaje, reservas: [res('Disney', { tipo: 'paquete' })], planes: [plan('a', { dia: '2027-09-05', reserva_id: 'Disney' }), plan('b', { dia: '2027-09-06', reserva_id: 'Disney' })] })
    expect(v.dias.flatMap((d) => d.items).map((i) => i.tipo === 'plan' && i.plan.vinculo)).toEqual(['Disney, día 1', 'Disney, día 2'])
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
  it('cuenta también los días sin alojamiento', () => {
    const r = armarDias({ viaje, reservas: [res('h', { ciudad: 'Miami', inicio: '2027-09-14T15:00:00', fin: '2027-09-18T10:00:00' })], planes: [] })
    expect(r.ciudades).toEqual([{ ciudad: 'Miami', dias: 5 }])
    expect(r.sinCiudad).toBe(10)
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
