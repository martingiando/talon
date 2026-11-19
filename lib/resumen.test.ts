import { describe, expect, it } from 'vitest'
import type { GastoRow, IntegranteRow, PagoRow, ReservaRow, ViajeRow } from '@/lib/supabase/filas'
import { armarResumen } from './resumen'

const viaje = {
  id: 'v', nombre: 'Orlando + Miami', destino: 'Orlando y Miami', inicio: '2027-09-04', fin: '2027-09-18', moneda: 'USD',
} as ViajeRow
const res = (id: string, o: Partial<ReservaRow>): ReservaRow => ({
  id, titulo: id, tipo: 'alojamiento', estado: 'reservada', viaje_id: 'v', incluida_en: null, inicio: null, fin: null,
  ciudad: null, codigo: null, detalles: {}, grupo: null, incluye: [], link: null, moneda: null, notas: null,
  precio_cents: null, proveedor: null, sin_precio: false, creado_en: '2026-01-01', ...o,
})
const gasto = (id: string, concepto: string, total: number, o: Partial<GastoRow>, pagos: number[] = []) => ({
  id, concepto, total_cents: total, moneda: 'USD', categoria: 'otros', fecha_limite: null, reserva_id: null,
  viaje_id: 'v', en_alojamiento: false, creado_en: '2026-01-01', ...o,
  pagos: pagos.map((m, i) => ({ id: `${id}${i}`, gasto_id: id, monto_cents: m, fecha: '2026-07-07', moneda: o.moneda ?? 'USD',
    equivalente_cents: null, pagado_por: 'caro', concepto: null, extra: false, programado: false as boolean, viaje_id: 'v', creado_en: '2026-07-07' } satisfies PagoRow)),
}) satisfies GastoRow & { pagos: PagoRow[] }

// el viaje de muestra: Pop Century 4→11 y Cabana Bay 11→15 (incluidos en sus paquetes), RIU 15→18
const reservas = [
  res('disney', { tipo: 'paquete', ciudad: 'Orlando', inicio: '2027-09-04T00:00:00', fin: '2027-09-11T00:00:00', precio_cents: 230576 }),
  res('pop', { titulo: "Disney's Pop Century Resort", ciudad: 'Orlando', inicio: '2027-09-04T16:00:00', fin: '2027-09-11T11:00:00', incluida_en: 'disney' }),
  res('universal', { tipo: 'paquete', ciudad: 'Orlando', inicio: '2027-09-11T00:00:00', fin: '2027-09-15T00:00:00', precio_cents: 194220 }),
  res('cabana', { titulo: 'Cabana Bay Beach Resort', ciudad: 'Orlando', inicio: '2027-09-11T16:00:00', fin: '2027-09-15T11:00:00', incluida_en: 'universal' }),
  res('gates', { estado: 'descartada', grupo: 'Hotel en Miami', ciudad: 'Miami', inicio: '2027-09-15T15:00:00', fin: '2027-09-18T11:00:00' }),
  res('riu', { titulo: 'Hotel RIU Plaza Miami Beach', grupo: 'Hotel en Miami', ciudad: 'Miami', inicio: '2027-09-15T15:00:00', fin: '2027-09-18T12:00:00', precio_cents: 92023 }),
  res('hertz', { tipo: 'alquiler_auto', estado: 'opcion', grupo: 'Auto en Miami', ciudad: 'Miami', precio_cents: 45500 }),
  res('alamo', { tipo: 'alquiler_auto', estado: 'opcion', grupo: 'Auto en Miami', ciudad: 'Miami', precio_cents: 38000 }),
  res('everglades', { tipo: 'excursion', estado: 'opcion', ciudad: 'Miami', precio_cents: 9800 }),
  res('vuelta', { tipo: 'transporte', ciudad: 'Miami', inicio: '2027-09-18T23:55:00', fin: '2027-09-19T09:40:00' }),
]
const gastos = [
  gasto('g-u', 'Paquete Universal', 194220, { reserva_id: 'universal' }, [26800, 36000, 36000]),
  gasto('g-d', 'Paquete Disney', 230576, { reserva_id: 'disney', fecha_limite: '2027-08-05' }, [40000, 36016]),
  gasto('g-r', 'Hotel RIU Plaza Miami Beach', 92023, { reserva_id: 'riu', fecha_limite: '2027-09-08' }),
  gasto('g-s', 'Seguro de viaje', 18500000, { moneda: 'ARS' }, [9250000]),
]
const integrantes = [{ id: 'caro', nombre: 'Caro', usuario_id: 'u1', se_fue_en: null }, { id: 'dani', nombre: 'Dani', usuario_id: 'u2', se_fue_en: null }] as IntegranteRow[]
const muestra = { viaje, reservas, gastos, integrantes, yo: 'caro', hoy: '2026-11-13' }

describe('armarResumen', () => {
  it('el recorrido sale de los alojamientos reservados, incluidos en paquetes también', () => {
    expect(armarResumen(muestra).recorrido).toEqual([{ ciudad: 'Orlando', noches: 11 }, { ciudad: 'Miami', noches: 3 }])
  })
  it('las noches van del inicio al fin menos un día: con la muestra no falta ninguna', () => {
    expect(armarResumen(muestra).nochesSinAlojamiento).toEqual([])
  })
  it('sin el RIU faltan las noches del 15 al 17 (la descartada no cuenta)', () => {
    const r = armarResumen({ ...muestra, reservas: reservas.filter((x) => x.id !== 'riu') })
    expect(r.nochesSinAlojamiento).toEqual(['2027-09-15', '2027-09-16', '2027-09-17'])
    expect(r.recorrido).toEqual([{ ciudad: 'Orlando', noches: 11 }, { ciudad: null, noches: 3 }])
  })
  it('un alojamiento incluido en un paquete que es opción no cuenta', () => {
    const r = armarResumen({ ...muestra, reservas: reservas.map((x) => (x.id === 'cabana' ? { ...x, estado: 'opcion' as const } : x)) })
    expect(r.nochesSinAlojamiento).toEqual(['2027-09-11', '2027-09-12', '2027-09-13', '2027-09-14'])
  })
  it('lo próximo que vence: la compra sin completar con la fecha límite más cercana', () => {
    expect(armarResumen({ ...muestra, hoy: '2027-08-10' }).proximoVence?.concepto).toBe('Paquete Disney')
    const pagoDisney = gastos.map((g) => (g.id === 'g-d' ? gasto('g-d', 'Paquete Disney', 230576, { fecha_limite: '2027-08-05' }, [230576]) : g))
    expect(armarResumen({ ...muestra, gastos: pagoDisney }).proximoVence?.concepto).toBe('Hotel RIU Plaza Miami Beach')
  })
  it('lo próximo que vence salta la compra cubierta por cobros programados', () => {
    const d = gasto('g-d', 'Paquete Disney', 230576, { fecha_limite: '2027-08-05' }, [230576])
    d.pagos[0] = { ...d.pagos[0], programado: true, fecha: '2027-08-20' }
    const r = armarResumen({ ...muestra, hoy: '2027-08-10', gastos: gastos.map((g) => (g.id === 'g-d' ? d : g)) })
    expect(r.proximoVence?.concepto).toBe('Hotel RIU Plaza Miami Beach')
    expect(r.cobros[0]).toMatchObject({ concepto: 'Paquete Disney', fecha: '2027-08-20' })
  })
  it('"Cargá un pago" va a la compra que vence primero; sin fechas límite, a la primera sin pagar', () => {
    expect(armarResumen(muestra).pagar).toBe('g-d')
    expect(armarResumen({ ...muestra, gastos: [gastos[0]] }).pagar).toBe('g-u') // Universal no tiene fecha límite
    expect(armarResumen({ ...muestra, reservas: [], gastos: [] }).pagar).toBeNull()
  })
  it('faltan días, totales por moneda y lo que hay por decidir', () => {
    const r = armarResumen(muestra)
    expect(r.faltanDias).toBe('Faltan 295 días')
    expect(r.totales.map((t) => [t.moneda, t.faltaCents])).toEqual([['USD', 342003], ['ARS', 9250000]])
    expect(r.porDecidir.map((g) => [g.nombre, g.opciones.length])).toEqual([['Auto en Miami', 2], [null, 1]])
  })
  it('un gasto sin total no vence y se cuenta en la nota', () => {
    const sin = { ...gasto('g-n', 'Seguro de viaje', null as unknown as number, { fecha_limite: '2027-01-01' }), pagos: [] }
    const r = armarResumen({ ...muestra, gastos: [...gastos, sin] })
    expect(r.notaSinPrecio).toBe('No incluye la compra que todavía no tiene precio.')
    expect(r.proximoVence?.id).not.toBe('g-n')
  })
  it('quiénes viajan: vos primero', () => {
    expect(armarResumen(muestra).viajan).toBe('Viajan vos y Dani')
    expect(armarResumen({ ...muestra, integrantes: [...integrantes, { id: 'beto', nombre: 'Beto', usuario_id: 'u3', se_fue_en: null } as IntegranteRow] }).viajan).toBe('Viajan vos, Beto y Dani')
    expect(armarResumen({ ...muestra, integrantes: integrantes.slice(0, 1) }).viajan).toBe('Viajás vos')
    const seFue = { ...integrantes[1], se_fue_en: '2026-11-19T00:00:00Z' }
    expect(armarResumen({ ...muestra, integrantes: [integrantes[0], seFue] }).viajan).toBe('Viajás vos')
  })
  it('un viaje vacío no tiene totales, ni nada por decidir, ni recorrido', () => {
    const r = armarResumen({ ...muestra, reservas: [], gastos: [] })
    expect(r.totales).toEqual([])
    expect(r.porDecidir).toEqual([])
    expect(r.proximoVence).toBeNull()
    expect(r.recorrido).toEqual([{ ciudad: null, noches: 14 }])
  })
})
