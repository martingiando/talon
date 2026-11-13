import { cuentaRegresiva, diasEntre, sumarDias } from '@/lib/fechas'
import { armarPagos } from '@/lib/pagos/armar'
import { agruparReservas } from '@/lib/reservas/agrupar'
import type { GastoRow, IntegranteRow, PagoRow, ReservaRow, ViajeRow } from '@/lib/supabase/filas'

/** "a", "a y b", "a, b y c" ("e" antes de i/hi: "vos e Inés"). */
export const enLista = (xs: string[]) =>
  xs.length < 2 ? (xs[0] ?? '') : `${xs.slice(0, -1).join(', ')} ${/^h?i(?!e)/i.test(xs.at(-1)!) ? 'e' : 'y'} ${xs.at(-1)}`

export type Tramo = { ciudad: string | null; noches: number } // ciudad null: noches sin alojamiento

export function armarResumen({ viaje, reservas, gastos, integrantes, yo, hoy }: {
  viaje: ViajeRow; reservas: ReservaRow[]; gastos: (GastoRow & { pagos: PagoRow[] })[]
  integrantes: IntegranteRow[]; yo: string; hoy: string
}) {
  // las incluidas heredan el estado de su paquete (trigger en la base), así que "reservada" cubre las dos
  const alojamientos = reservas
    .filter((r) => r.tipo === 'alojamiento' && r.estado === 'reservada' && r.inicio && r.fin)
    .sort((a, b) => a.inicio!.localeCompare(b.inicio!))
  // la noche del día n la cubre el alojamiento que entra ese día o antes y sale después
  const noches = Array.from({ length: Math.max(0, diasEntre(viaje.inicio, viaje.fin)) }, (_, k) => {
    const n = sumarDias(viaje.inicio, k)
    const a = alojamientos.find((x) => x.inicio!.slice(0, 10) <= n && n < x.fin!.slice(0, 10))
    return { n, ciudad: a ? (a.ciudad ?? a.titulo) : null }
  })
  const recorrido: Tramo[] = []
  for (const { ciudad } of noches) {
    const ultimo = recorrido.at(-1)
    if (ultimo && ultimo.ciudad === ciudad) ultimo.noches++
    else recorrido.push({ ciudad, noches: 1 })
  }

  const { totales, compras, vencen } = armarPagos({ gastos, reservas, integrantes, yo, hoy, monedaViaje: viaje.moneda })
  const { porDecidir } = agruparReservas(reservas, gastos)
  const otros = integrantes.filter((i) => i.id !== yo).map((i) => i.nombre).sort((a, b) => a.localeCompare(b, 'es'))
  const quienes = [...(integrantes.some((i) => i.id === yo) ? ['vos'] : []), ...otros]

  return {
    faltanDias: cuentaRegresiva(hoy, viaje.inicio, viaje.fin),
    viajan: quienes.length === 1 ? (quienes[0] === 'vos' ? 'Viajás vos' : `Viaja ${quienes[0]}`) : `Viajan ${enLista(quienes)}`,
    recorrido,
    nochesSinAlojamiento: noches.filter((x) => !x.ciudad).map((x) => x.n),
    totales,
    vencen,
    proximoVence: compras.find((c) => c.fechaLimite && !c.completo) ?? null, // compras ya viene por fecha límite
    porDecidir: [...porDecidir.filter((g) => g.opciones.length > 1), ...porDecidir.filter((g) => g.opciones.length === 1)],
  }
}

export type Resumen = ReturnType<typeof armarResumen>
