import { describe, expect, it } from 'vitest'
import type { GastoRow, IntegranteRow, PagoRow, ReservaRow } from '@/lib/supabase/filas'
import { armarPagos, notaSinPrecio, textoVence, type SinPrecio } from './armar'

const gasto = (id: string, concepto: string, total: number, extra: Partial<GastoRow> = {}): GastoRow => ({
  id, concepto, total_cents: total, moneda: 'USD', categoria: 'otros', fecha_limite: null, reserva_id: null,
  viaje_id: 'v', en_alojamiento: false, creado_en: '2026-01-01', ...extra,
})
const pago = (id: string, gasto_id: string, monto: number, fecha: string, extra: Partial<PagoRow> = {}): PagoRow => ({
  id, gasto_id, monto_cents: monto, fecha, moneda: 'USD', equivalente_cents: null, pagado_por: 'yo', concepto: null, extra: false, programado: false,
  viaje_id: 'v', creado_en: fecha, ...extra,
})
const reserva = (id: string, titulo: string, extra: Partial<ReservaRow> = {}): ReservaRow => ({
  id, titulo, tipo: 'alojamiento', estado: 'reservada', viaje_id: 'v', incluida_en: null, inicio: null, fin: null,
  ciudad: null, codigo: null, detalles: {}, grupo: null, incluye: [], link: null, moneda: null, notas: null,
  precio_cents: null, proveedor: null, sin_precio: false, creado_en: '2026-01-01', ...extra,
})
const integrantes = [
  { id: 'yo', nombre: 'Martín', usuario_id: 'u1', se_fue_en: null }, { id: 'ana', nombre: 'Ana', usuario_id: 'u2', se_fue_en: null },
] as IntegranteRow[]

const base = {
  gastos: [
    { ...gasto('g-u', 'Universal', 194220), pagos: [
      pago('u3', 'g-u', 36000, '2026-10-13'), pago('u1', 'g-u', 26800, '2026-07-07'), pago('u2', 'g-u', 36000, '2026-07-31')] },
    { ...gasto('g-d', 'Disney', 230576), pagos: [pago('d1', 'g-d', 40000, '2026-07-07'), pago('d2', 'g-d', 36016, '2026-09-22')] },
    { ...gasto('g-r', 'Hotel RIU', 92023, { fecha_limite: '2027-09-07', reserva_id: 'r-riu' }), pagos: [] },
  ],
  reservas: [reserva('r-riu', 'Hotel RIU', { inicio: '2027-09-14T15:00:00', fin: '2027-09-18T11:00:00' })],
  integrantes, yo: 'yo', hoy: '2026-11-13', monedaViaje: 'USD',
}

describe('armarPagos', () => {
  it('totales en la moneda del viaje', () => {
    expect(armarPagos(base).totales[0]).toMatchObject({ moneda: 'USD', totalCents: 516819, pagadoCents: 174816, faltaCents: 342003, pct: 34 })
  })
  it('compras por fecha límite y concepto; pagos por fecha con "Vos"', () => {
    const { compras } = armarPagos(base)
    expect(compras.map((c) => c.concepto)).toEqual(['Hotel RIU', 'Disney', 'Universal'])
    expect(compras[2].pagos.map((p) => p.fecha)).toEqual(['2026-07-07', '2026-07-31', '2026-10-13'])
    expect(compras[2].pagos[0].quien).toBe('Vos')
    expect(compras[0].reserva).toMatchObject({ id: 'r-riu', estado: 'reservada' })
  })
  it('vencen: a 30 días o menos, nunca las completas', () => {
    expect(armarPagos(base).vencen).toEqual([])
    const v = armarPagos({ ...base, hoy: '2027-08-10' }).vencen
    expect(v.map((c) => [c.concepto, c.plazo])).toEqual([['Hotel RIU', 'Vence en 28 días']])
    const pagado = { ...base, hoy: '2027-08-10', gastos: base.gastos.map((g) => g.id === 'g-r' ? { ...g, pagos: [pago('x', 'g-r', 92023, '2027-08-01')] } : g) }
    expect(armarPagos(pagado).vencen).toEqual([])
  })
  it('pago en otra moneda: suma el equivalente o nada', () => {
    const con = { ...base, gastos: [{ ...gasto('g', 'X', 200000), pagos: [pago('p', 'g', 140000000, '2026-01-01', { moneda: 'ARS', equivalente_cents: 100000 })] }] }
    const c = armarPagos(con).compras[0]
    expect(c.pagadoCents).toBe(100000)
    expect(c.pagos[0]).toMatchObject({ equivalenteCents: 100000, cubreCents: 100000 })
    const sin = { ...base, gastos: [{ ...gasto('g', 'X', 200000), pagos: [pago('p', 'g', 140000000, '2026-01-01', { moneda: 'ARS' })] }] }
    expect(armarPagos(sin).compras[0]).toMatchObject({ pagadoCents: 0, sinEquivalencia: 1 })
  })
  it('quién pagó', () => {
    const g = { ...gasto('g', 'X', 1000), pagos: [pago('a', 'g', 1, '2026-01-01', { pagado_por: 'ana' }), pago('b', 'g', 1, '2026-01-02', { pagado_por: null })] }
    expect(armarPagos({ ...base, gastos: [g] }).compras[0].pagos.map((p) => p.quien)).toEqual(['Ana', 'Alguien que ya no está en el viaje'])
    const solo = { ...gasto('g', 'X', 1000), pagos: [pago('c', 'g', 1, '2026-01-03', { pagado_por: null, programado: true })] }
    expect(armarPagos({ ...base, gastos: [solo] }).compras[0].pagos[0].quien).toBe('') // un cobro automático sin quién
  })
  it('quien se fue sigue figurando en lo que pagó, y los totales no cambian', () => {
    const sofi = { id: 'sofi', nombre: 'Sofi', usuario_id: 'u3', se_fue_en: null } as IntegranteRow
    const g = { ...gasto('g', 'X', 1000), pagos: [pago('a', 'g', 400, '2026-01-01', { pagado_por: 'sofi' })] }
    const con = armarPagos({ ...base, gastos: [g], integrantes: [...integrantes, sofi] })
    const fuera = armarPagos({ ...base, gastos: [g], integrantes: [...integrantes, { ...sofi, usuario_id: null, se_fue_en: '2026-02-01' }] })
    expect(fuera.compras[0].pagos[0].quien).toBe('Sofi (ya no está)')
    expect(fuera.totales).toEqual(con.totales)
  })
  it('sinCosto: solo reservadas sin gasto, no incluidas', () => {
    const { sinCosto } = armarPagos({ ...base, reservas: [
      reserva('v1', 'Vuelo ida', { tipo: 'transporte' }), reserva('v2', 'Vuelo vuelta', { tipo: 'transporte' }), reserva('a', 'Airbnb'),
      reserva('o', 'Opción', { estado: 'opcion' }), reserva('i', 'Incluida', { incluida_en: 'a' }), reserva('r-riu', 'Hotel RIU'),
    ] })
    expect(sinCosto.map((r) => r.id).sort()).toEqual(['a', 'v1', 'v2'])
  })
  it('un gasto en ARS da un segundo total, USD primero', () => {
    const t = armarPagos({ ...base, gastos: [...base.gastos, { ...gasto('g', 'Taxi', 5000, { moneda: 'ARS' }), pagos: [] }] }).totales
    expect(t.map((x) => x.moneda)).toEqual(['USD', 'ARS'])
  })
  it('un cobro programado futuro por el total: no vence y aparece en cobros', () => {
    const g = { ...gasto('g', 'Sunny Isles Beach', 59475, { fecha_limite: '2027-08-25' }), pagos: [pago('p', 'g', 59475, '2027-08-22', { programado: true })] }
    const r = armarPagos({ ...base, gastos: [g], hoy: '2027-08-10' })
    expect(r.vencen).toEqual([])
    expect(r.cobros).toEqual([{ compraId: 'g', concepto: 'Sunny Isles Beach', fecha: '2027-08-22', montoCents: 59475, moneda: 'USD' }])
    expect(r.compras[0]).toMatchObject({ pagadoCents: 0, pagos: [] })
    expect(r.compras[0].programados).toHaveLength(1)
  })
  it('un extra suma al total y borrarlo lo devuelve, sin pago de más', () => {
    const extra = pago('e', 'g', 10000, '2027-01-01', { concepto: 'Equipaje', extra: true })
    const g = (pagos: PagoRow[]) => ({ ...gasto('g', 'Vuelo', 320000), pagos })
    const con = armarPagos({ ...base, gastos: [g([pago('p', 'g', 320000, '2027-01-01'), extra])] }).compras[0]
    expect(con).toMatchObject({ totalCents: 330000, baseCents: 320000, extras: [{ concepto: 'Equipaje', montoCents: 10000 }] })
    const sin = armarPagos({ ...base, gastos: [g([pago('p', 'g', 320000, '2027-01-01')])] }).compras[0]
    expect(sin).toMatchObject({ totalCents: 320000, demasCents: 0, extras: [] })
  })
  it('en el alojamiento: la fecha límite es el check-in', () => {
    const r = reserva('a', 'Airbnb Sunny Isles Beach', { inicio: '2027-09-04T15:00:00' })
    const c = armarPagos({ ...base, reservas: [r], gastos: [{ ...gasto('g', 'Airbnb', 59475, { en_alojamiento: true, reserva_id: 'a', fecha_limite: '2027-01-01' }), pagos: [] }] }).compras[0]
    expect(c).toMatchObject({ fechaLimite: '2027-09-04', enAlojamiento: true })
    expect(textoVence(c, 2027)).toBe('Se paga en el alojamiento, al llegar el sáb 4 de sep')
  })
})

describe('algo por pagar sin precio', () => {
  const sinTotal = { ...gasto('g-s', 'Seguro de viaje', null as unknown as number, { fecha_limite: '2026-11-20' }), pagos: [] }
  const conSin = { ...base, hoy: '2026-11-13', gastos: [...base.gastos, sinTotal],
    reservas: [...base.reservas, reserva('r-x', 'Airboat', { tipo: 'excursion', sin_precio: true, inicio: '2027-09-08' })] }
  it('no suma, no es compra y no vence', () => {
    const r = armarPagos(conSin)
    expect(r.totales).toEqual(armarPagos(base).totales)
    expect(r.compras.map((c) => c.id)).not.toContain('g-s')
    expect(r.vencen.map((c) => c.id)).not.toContain('g-s')
  })
  it('sinPrecio va por fecha y sinCosto no lo incluye', () => {
    const r = armarPagos(conSin)
    expect(r.sinPrecio.map((x) => [x.tipo, x.id])).toEqual([['reserva', 'r-x'], ['gasto', 'g-s']])
    expect(r.sinCosto.map((x) => x.id)).not.toContain('r-x')
  })
})

describe('notaSinPrecio', () => {
  const it_ = (tipo: SinPrecio['tipo']): SinPrecio => ({ tipo, id: tipo, titulo: 'x', inicio: null, fin: null, fechaLimite: null })
  it('arma la frase según cantidad y tipo', () => {
    expect(notaSinPrecio([])).toBeNull()
    expect(notaSinPrecio([it_('reserva')])).toBe('No incluye la reserva que todavía no tiene precio.')
    expect(notaSinPrecio([it_('reserva'), it_('reserva')])).toBe('No incluye 2 reservas que todavía no tienen precio.')
    expect(notaSinPrecio([it_('gasto')])).toBe('No incluye la compra que todavía no tiene precio.')
    expect(notaSinPrecio([it_('reserva'), it_('gasto')])).toBe('No incluye 2 compras que todavía no tienen precio.')
  })
})
