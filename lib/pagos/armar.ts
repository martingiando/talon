import { diasEntre, plazo } from '@/lib/fechas'
import { pagadoDe, saldo, totalesPorMoneda, type Saldo, type TotalMoneda } from '@/lib/plata'
import type { CategoriaGasto, EstadoReserva, GastoRow, IntegranteRow, PagoRow, ReservaRow } from '@/lib/supabase/filas'

export { CATEGORIAS } from './leer'

export type PagoVista = {
  id: string; fecha: string; montoCents: number; moneda: string; equivalenteCents: number | null
  cubreCents: number | null; quien: string; pagadoPor: string | null
}

export type Compra = Saldo & {
  id: string; concepto: string; categoria: CategoriaGasto; moneda: string; fechaLimite: string | null
  reserva: { id: string; titulo: string; estado: EstadoReserva; inicio: string | null; fin: string | null } | null
  pagos: PagoVista[]; sinEquivalencia: number
}

const SIN_PERSONA = 'Alguien que ya no está en el viaje'

export function armarPagos({ gastos, reservas, integrantes, yo, hoy, monedaViaje }: {
  gastos: (GastoRow & { pagos: PagoRow[] })[]; reservas: ReservaRow[]; integrantes: IntegranteRow[]
  yo: string; hoy: string; monedaViaje: string
}): { totales: TotalMoneda[]; compras: Compra[]; vencen: (Compra & { plazo: string })[]; sinCosto: ReservaRow[] } {
  const nombres = new Map(integrantes.map((i) => [i.id, i.nombre]))
  const porId = new Map(reservas.map((r) => [r.id, r]))
  const quien = (id: string | null) => (id === yo ? 'Vos' : (id && nombres.get(id)) || SIN_PERSONA)

  const compras: Compra[] = gastos.map((g) => {
    const r = g.reserva_id ? porId.get(g.reserva_id) : undefined
    const pagos = [...g.pagos].sort((a, b) => a.fecha.localeCompare(b.fecha) || a.creado_en.localeCompare(b.creado_en)).map((p): PagoVista => {
      const otra = p.moneda !== g.moneda
      return {
        id: p.id, fecha: p.fecha, montoCents: p.monto_cents, moneda: p.moneda,
        equivalenteCents: otra ? p.equivalente_cents : null,
        cubreCents: otra ? p.equivalente_cents : p.monto_cents,
        quien: quien(p.pagado_por), pagadoPor: p.pagado_por,
      }
    })
    return {
      ...saldo(g.total_cents, pagadoDe({ moneda: g.moneda, pagos: g.pagos })),
      id: g.id, concepto: g.concepto, categoria: g.categoria, moneda: g.moneda, fechaLimite: g.fecha_limite,
      reserva: r ? { id: r.id, titulo: r.titulo, estado: r.estado, inicio: r.inicio, fin: r.fin } : null,
      pagos, sinEquivalencia: pagos.filter((p) => p.moneda !== g.moneda && p.equivalenteCents === null).length,
    }
  }).sort((a, b) =>
    (a.fechaLimite ?? '9999').localeCompare(b.fechaLimite ?? '9999') || a.concepto.localeCompare(b.concepto))

  const conGasto = new Set(gastos.map((g) => g.reserva_id))
  return {
    totales: totalesPorMoneda(compras, monedaViaje),
    compras,
    vencen: compras
      .filter((c) => !c.completo && c.fechaLimite && diasEntre(hoy, c.fechaLimite) <= 30)
      .map((c) => ({ ...c, plazo: plazo(hoy, c.fechaLimite!) })),
    sinCosto: reservas.filter((r) => r.estado === 'reservada' && !r.incluida_en && !conGasto.has(r.id)),
  }
}
