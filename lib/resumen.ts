import { nochesDelViaje } from '@/lib/ciudades'
import { activo } from '@/lib/integrantes'
import { cuentaRegresiva } from '@/lib/fechas'
import { armarPagos, cubierta, notaSinPrecio } from '@/lib/pagos/armar'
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
  const noches = nochesDelViaje(viaje, reservas)
  const recorrido: Tramo[] = []
  for (const { ciudad } of noches) {
    const ultimo = recorrido.at(-1)
    if (ultimo && ultimo.ciudad === ciudad) ultimo.noches++
    else recorrido.push({ ciudad, noches: 1 })
  }

  const { totales, compras, vencen, cobros, sinPrecio } = armarPagos({ gastos, reservas, integrantes, yo, hoy, monedaViaje: viaje.moneda })
  const { porDecidir } = agruparReservas(reservas, gastos)
  const otros = integrantes.filter((i) => i.id !== yo && activo(i)).map((i) => i.nombre).sort((a, b) => a.localeCompare(b, 'es'))
  const quienes = [...(integrantes.some((i) => i.id === yo) ? ['vos'] : []), ...otros]
  // lo que ya está cubierto por cobros programados no vence: no hay nada que hacer
  const proximoVence = compras.find((c) => c.fechaLimite && !c.completo && !cubierta(c)) ?? null // compras ya viene por fecha límite

  return {
    faltanDias: cuentaRegresiva(hoy, viaje.inicio, viaje.fin),
    viajan: quienes.length === 1 ? (quienes[0] === 'vos' ? 'Viajás vos' : `Viaja ${quienes[0]}`) : `Viajan ${enLista(quienes)}`,
    recorrido,
    nochesSinAlojamiento: noches.filter((x) => !x.ciudad).map((x) => x.n),
    totales,
    vencen,
    cobros,
    notaSinPrecio: notaSinPrecio(sinPrecio),
    proximoVence,
    // la compra cuya hoja abre "Cargá un pago"
    pagar: (proximoVence ?? compras.find((c) => !c.completo))?.id ?? null,
    porDecidir: [...porDecidir.filter((g) => g.opciones.length > 1), ...porDecidir.filter((g) => g.opciones.length === 1)],
  }
}

export type Resumen = ReturnType<typeof armarResumen>
