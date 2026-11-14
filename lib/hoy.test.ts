import { describe, expect, it } from 'vitest'
import type { GastoRow, PagoRow, PlanRow, ReservaRow } from '@/lib/supabase/filas'
import { armarDias, type Item } from '@/lib/dias/armar'
import { armarHoy, dondeDe, linkMaps } from './hoy'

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
const gasto = (id: string, o: Partial<GastoRow>): GastoRow & { pagos: PagoRow[] } => ({
  id, concepto: id, total_cents: 0, moneda: 'USD', categoria: 'otros', fecha_limite: null, reserva_id: null,
  viaje_id: 'v', en_alojamiento: false, creado_en: '2026-01-01', pagos: [], ...o,
})
const tr = (origen: string, destino: string, salida: string, llegada: string) => ({ origen, destino, salida, llegada, numero: 'X1' })

const reservas = [
  res('vuelos', { tipo: 'transporte', codigo: 'PRUEBA1', detalles: { ida_y_vuelta: true, tramos: [
    tr('Buenos Aires (EZE)', 'Miami (MIA)', '2027-09-04T08:00:00', '2027-09-04T16:15:00'),
    tr('Miami (MIA)', 'Buenos Aires (EZE)', '2027-09-18T18:25:00', '2027-09-19T04:30:00')] } }),
  res('auto', { tipo: 'alquiler_auto', codigo: 'PRUEBA2', inicio: '2027-09-04T00:00:00', fin: '2027-09-18T00:00:00',
    detalles: { retiro_lugar: 'Aeropuerto Internacional de Miami', devolucion_lugar: 'Aeropuerto Internacional de Miami' } }),
  res('disney', { tipo: 'paquete', codigo: 'PRUEBA3', ciudad: 'Orlando', inicio: '2027-09-06T00:00:00', fin: '2027-09-10T00:00:00' }),
  res('aoa', { incluida_en: 'disney', ciudad: 'Orlando', inicio: '2027-09-06T15:00:00', fin: '2027-09-10T11:00:00' }),
  res('entrada', { tipo: 'parque', titulo: 'Disneyworld', incluida_en: 'disney' }),
  res('universal', { tipo: 'paquete', codigo: 'PRUEBA4' }),
  res('entradaU', { tipo: 'parque', titulo: 'Universal Studios + Island of Adventure', incluida_en: 'universal', codigo: 'PRUEBA4', detalles: { titulares: 'Caro y Dani' } }),
  res('riu', { titulo: 'Riu Miami Beach', ciudad: 'Miami', inicio: '2027-09-14T14:00:00', fin: '2027-09-18T10:00:00', codigo: 'PRUEBA5', detalles: { direccion: '3101 Collins Ave' } }),
]
const planes = [
  plan('mk', { titulo: 'Magic Kingdom', dia: '2027-09-07', reserva_id: 'entrada' }),
  plan('us', { titulo: 'Universal Studios', dia: '2027-09-12', reserva_id: 'entradaU' }),
  plan('mall', { titulo: 'Aventura Mall', dia: '2027-09-05', lugar: 'Aventura Mall' }),
]
const adjuntos = [{ id: 'a-disney', reserva_id: 'disney', nombre: 'disney.pdf', tipo_mime: 'application/pdf' }]
const gastos = [gasto('g-riu', { concepto: 'Riu Miami Beach', reserva_id: 'riu', total_cents: 92023, fecha_limite: '2027-09-07' })]

describe('armarHoy', () => {
  const hoy = armarHoy({ viaje, reservas, planes, adjuntos, gastos })
  const d = (f: string) => hoy.find((x) => x.fecha === f)!
  it('un día por día del viaje, en el orden de Días', () => {
    expect(hoy.map((x) => x.numero)).toEqual(Array.from({ length: 15 }, (_, i) => i + 1))
    expect(d('2027-09-04').items.map((i) => [i.titulo, i.aMano?.codigo ?? null])).toEqual([
      ['Salida a Miami', 'PRUEBA1'], ['Llegada a Miami', null], ['Retiro del auto', 'PRUEBA2']])
    expect(d('2027-09-04').items.map((i) => i.clave)).toEqual(armarDias({ viaje, reservas, planes }).dias[0].items.map((i) => (i.tipo === 'evento' ? i.evento.clave : i.plan.id)))
  })
  it('el checkout y la devolución del auto van sin código: se muestra al llegar, no al irse', () => {
    expect(d('2027-09-18').items.map((i) => [i.titulo, i.aMano?.codigo ?? null])).toEqual([
      ['Devolución del auto', null], ['Checkout Riu Miami Beach', null], ['Salida a Buenos Aires', 'PRUEBA1']])
  })
  it('una incluida sin código propio muestra el del paquete, pero no sus adjuntos', () => {
    const mk = d('2027-09-07').items.find((i) => i.titulo === 'Magic Kingdom')!
    expect([mk.aMano, mk.vinculo, mk.donde, mk.href]).toEqual([{ codigo: 'PRUEBA3', titulares: null, adjuntos: [] }, 'entrada Disneyworld', 'Magic Kingdom, Orlando', '/dias#d-2027-09-07'])
    expect(d('2027-09-06').items.find((i) => i.titulo === 'Check-in aoa')!.aMano?.codigo).toBe('PRUEBA3')
    expect(d('2027-09-06').noche?.codigo).toBe('PRUEBA3')
  })
  it('Universal: su propio código y titulares', () => {
    expect(d('2027-09-12').items[0].aMano).toEqual({ codigo: 'PRUEBA4', titulares: 'Caro y Dani', adjuntos: [] })
  })
  it('los adjuntos van en la reserva que los tiene', () => {
    const otro = armarHoy({ viaje, reservas, planes, gastos, adjuntos: [{ id: 'a-riu', reserva_id: 'riu', nombre: 'riu.png', tipo_mime: 'image/png' }] })
    expect(otro.find((x) => x.fecha === '2027-09-14')!.items[0].aMano?.adjuntos).toEqual([{ id: 'a-riu', nombre: 'riu.png', imagen: true }])
  })
  it('esta noche, sin alojamiento, último día y día libre', () => {
    expect(d('2027-09-14').noche).toEqual({ reservaId: 'riu', titulo: 'Riu Miami Beach', codigo: 'PRUEBA5', direccion: '3101 Collins Ave' })
    expect([d('2027-09-05').noche, d('2027-09-05').ultimo]).toEqual([null, false])
    expect(d('2027-09-18').ultimo).toBe(true)
    expect(d('2027-09-15').items).toEqual([])
  })
  it('vence hoy: solo ese día', () => {
    expect(d('2027-09-07').vence).toEqual([{ id: expect.any(String), concepto: 'Riu Miami Beach', faltaCents: 92023, moneda: 'USD' }])
    expect(d('2027-09-06').vence).toEqual([])
  })
  it('dónde por tipo', () => {
    const checkin = d('2027-09-14').items.find((i) => i.titulo === 'Check-in Riu Miami Beach')!
    expect([checkin.donde, checkin.href]).toEqual(['3101 Collins Ave', '/reservas/riu'])
    expect(d('2027-09-04').items.map((i) => i.donde)).toEqual([null, null, 'Aeropuerto Internacional de Miami'])
    expect(d('2027-09-05').items.find((i) => i.titulo === 'Aventura Mall')!.donde).toBe('Aventura Mall')
  })
})

describe('dondeDe', () => {
  const porId = new Map(reservas.concat(res('exc', { tipo: 'excursion', detalles: { punto_encuentro: 'Muelle 5' } })).map((r) => [r.id, r]))
  it('excursión: punto de encuentro', () => {
    const item: Item = { tipo: 'evento', clave: 0, evento: { clave: 'exc:inicio', momento: 'excursion', reservaId: 'exc', dia: '2027-09-08', hora: null, texto: 'exc', detalle: null } }
    expect(dondeDe(item, porId, null)).toBe('Muelle 5')
  })
  it('plan vinculado a un alojamiento sin lugar: su dirección', () => {
    const item: Item = { tipo: 'plan', clave: 0, plan: { id: 'p', dia: '2027-09-15', hora: null, titulo: 'Descansar', lugar: null, notas: null, orden: 0, reservaId: 'riu', vinculo: 'Riu Miami Beach' } }
    expect(dondeDe(item, porId, 'Miami')).toBe('3101 Collins Ave')
  })
})

it('linkMaps', () => {
  expect(linkMaps('Magic Kingdom, Orlando')).toBe('https://www.google.com/maps/search/?api=1&query=Magic%20Kingdom%2C%20Orlando')
})
