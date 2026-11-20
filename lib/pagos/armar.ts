import { diaCorto, diasEntre, fechaNatural, plazo } from '@/lib/fechas'
import { nombreVisible } from '@/lib/integrantes'
import { saldoDeGasto, totalesPorMoneda, type Saldo, type TotalMoneda } from '@/lib/plata'
import type { CategoriaGasto, EstadoReserva, GastoRow, IntegranteRow, PagoRow, ReservaRow } from '@/lib/supabase/filas'

export { CATEGORIAS } from './leer'

export type PagoVista = {
  id: string; fecha: string; montoCents: number; moneda: string; equivalenteCents: number | null
  cubreCents: number | null; quien: string; pagadoPor: string | null
  concepto: string | null; extra: boolean; programado: boolean; futuro: boolean
}

export type Compra = Saldo & {
  id: string; concepto: string; categoria: CategoriaGasto; moneda: string; fechaLimite: string | null
  reserva: { id: string; titulo: string; estado: EstadoReserva; inicio: string | null; fin: string | null } | null
  pagos: PagoVista[]; sinEquivalencia: number
  baseCents: number; extras: { concepto: string; montoCents: number }[]; programados: PagoVista[]; enAlojamiento: boolean
}

export type SinPrecio = { tipo: 'gasto' | 'reserva'; id: string; titulo: string; inicio: string | null; fin: string | null; fechaLimite: string | null }

/** "No incluye …" para lo que todavía no tiene precio: reservas y compras sin total. */
export function notaSinPrecio(items: SinPrecio[]): string | null {
  const n = items.length
  if (!n) return null
  const soloReservas = items.every((x) => x.tipo === 'reserva')
  const cosa = soloReservas ? 'reserva' : 'compra'
  return n === 1 ? `No incluye la ${cosa} que todavía no tiene precio.` : `No incluye ${n} ${cosa}s que todavía no tienen precio.`
}

/** Lo que falta ya lo cubren cobros programados: no hay nada que hacer. */
/** "Vence el …", o "Se paga en el alojamiento, al llegar el …" si el gasto vence con el check-in. */
export const textoVence = (c: Pick<Compra, 'enAlojamiento' | 'fechaLimite' | 'reserva'>, anio: number) =>
  c.enAlojamiento && c.reserva?.inicio
    ? `Se paga en el alojamiento, al llegar el ${diaCorto(c.fechaLimite!)}`
    : `Vence el ${fechaNatural(c.fechaLimite!, anio)}`

export const cubierta = (c: Pick<Compra, 'faltaCents' | 'programados'>) =>
  c.faltaCents <= c.programados.reduce((s, p) => s + (p.cubreCents ?? 0), 0)

const SIN_PERSONA = 'Alguien que ya no está en el viaje'

export function armarPagos({ gastos, reservas, integrantes, yo, hoy, monedaViaje }: {
  gastos: (GastoRow & { pagos: PagoRow[] })[]; reservas: ReservaRow[]; integrantes: IntegranteRow[]
  yo: string; hoy: string; monedaViaje: string
}): { totales: TotalMoneda[]; compras: Compra[]; vencen: (Compra & { plazo: string })[]; sinCosto: ReservaRow[]; sinPrecio: SinPrecio[]
  cobros: { compraId: string; concepto: string; fecha: string; montoCents: number; moneda: string }[] } {
  const nombres = new Map(integrantes.map((i) => [i.id, nombreVisible(i)]))
  const porId = new Map(reservas.map((r) => [r.id, r]))
  const quien = (id: string | null) => (id === yo ? 'Vos' : (id && nombres.get(id)) || SIN_PERSONA)

  // un gasto sin total no tiene talón, no cuenta y no vence
  const conTotal = gastos.filter((g): g is typeof g & { total_cents: number } => g.total_cents != null)
  const compras: Compra[] = conTotal.map((g) => {
    const r = g.reserva_id ? porId.get(g.reserva_id) : undefined
    const todos = [...g.pagos].sort((a, b) => a.fecha.localeCompare(b.fecha) || a.creado_en.localeCompare(b.creado_en)).map((p): PagoVista => {
      const otra = p.moneda !== g.moneda
      return {
        id: p.id, fecha: p.fecha, montoCents: p.monto_cents, moneda: p.moneda,
        equivalenteCents: otra ? p.equivalente_cents : null,
        cubreCents: otra ? p.equivalente_cents : p.monto_cents,
        // un cobro automático cargado al reservar no dice quién pagó: no es alguien que se fue del viaje
        quien: p.programado && !p.pagado_por ? '' : quien(p.pagado_por), pagadoPor: p.pagado_por,
        concepto: p.concepto, extra: p.extra, programado: p.programado, futuro: p.programado && p.fecha > hoy,
      }
    })
    const pagos = todos.filter((p) => !p.futuro)
    return {
      ...saldoDeGasto(g, hoy),
      id: g.id, concepto: g.concepto, categoria: g.categoria, moneda: g.moneda,
      fechaLimite: g.en_alojamiento ? (r?.inicio?.slice(0, 10) ?? g.fecha_limite) : g.fecha_limite,
      reserva: r ? { id: r.id, titulo: r.titulo, estado: r.estado, inicio: r.inicio, fin: r.fin } : null,
      baseCents: g.total_cents, enAlojamiento: g.en_alojamiento,
      extras: todos.filter((p) => p.extra).map((p) => ({ concepto: p.concepto ?? 'Extra', montoCents: p.montoCents })),
      programados: todos.filter((p) => p.futuro),
      pagos, sinEquivalencia: pagos.filter((p) => p.moneda !== g.moneda && p.equivalenteCents === null).length,
    }
  }).sort((a, b) =>
    (a.fechaLimite ?? '9999').localeCompare(b.fechaLimite ?? '9999') || a.concepto.localeCompare(b.concepto))

  const conGasto = new Set(gastos.map((g) => g.reserva_id))
  const sinGasto = reservas.filter((r) => r.estado === 'reservada' && !r.incluida_en && !conGasto.has(r.id))
  return {
    totales: totalesPorMoneda(compras, monedaViaje),
    compras,
    vencen: compras
      .filter((c) => !c.completo && !cubierta(c) && c.fechaLimite && diasEntre(hoy, c.fechaLimite) <= 30)
      .map((c) => ({ ...c, plazo: plazo(hoy, c.fechaLimite!) })),
    cobros: compras
      .flatMap((c) => c.programados.map((p) => ({ compraId: c.id, concepto: c.concepto, fecha: p.fecha, montoCents: p.montoCents, moneda: p.moneda })))
      .sort((a, b) => a.fecha.localeCompare(b.fecha)),
    sinCosto: sinGasto.filter((r) => !r.sin_precio),
    sinPrecio: [
      ...sinGasto.filter((r) => r.sin_precio).map((r): SinPrecio => ({ tipo: 'reserva', id: r.id, titulo: r.titulo, inicio: r.inicio, fin: r.fin, fechaLimite: null })),
      ...gastos.filter((g) => g.total_cents == null).map((g): SinPrecio => ({ tipo: 'gasto', id: g.id, titulo: g.concepto, inicio: null, fin: null, fechaLimite: g.fecha_limite })),
    ].sort((a, b) => (a.inicio ?? '9999').localeCompare(b.inicio ?? '9999') || (a.fechaLimite ?? '9999').localeCompare(b.fechaLimite ?? '9999') || a.titulo.localeCompare(b.titulo)),
  }
}
