import { nochesDelViaje } from '@/lib/ciudades'
import { armarDias, type Item } from '@/lib/dias/armar'
import { armarPagos } from '@/lib/pagos/armar'
import type { GastoRow, PagoRow, PlanRow, ReservaRow } from '@/lib/supabase/filas'

export type AdjuntoHoy = { id: string; nombre: string; imagen: boolean }
export type AMano = { codigo: string | null; titulares: string | null; adjuntos: AdjuntoHoy[] }
export type ItemHoy = {
  clave: string; hora: string | null; titulo: string; detalle: string | null; vinculo: string | null
  notas: string | null; donde: string | null
  href: string // relativo al viaje: '/reservas/<id>' o '/dias#d-<fecha>'
  aMano: AMano | null
}
export type EstaNoche = { reservaId: string; titulo: string; codigo: string | null; direccion: string | null }
export type VenceHoy = { id: string; concepto: string; faltaCents: number; moneda: string }
export type DiaHoy = {
  fecha: string; numero: number; ciudad: string | null; items: ItemHoy[]; vence: VenceHoy[]
  noche: EstaNoche | null // null: esa noche no tiene alojamiento
  ultimo: boolean // el último día no tiene noche: sin sección "Esta noche"
}

export const linkMaps = (texto: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(texto)}`

const detalle = (r: ReservaRow, k: string) => { const v = ((r.detalles ?? {}) as Record<string, unknown>)[k]; return typeof v === 'string' && v ? v : null }

/** El lugar propio de una reserva, según su tipo. */
const lugarDe = (r: ReservaRow, retiro = true) =>
  r.tipo === 'alojamiento' ? detalle(r, 'direccion')
    : r.tipo === 'excursion' ? detalle(r, 'punto_encuentro')
      : r.tipo === 'alquiler_auto' ? detalle(r, retiro ? 'retiro_lugar' : 'devolucion_lugar') : null

export function dondeDe(item: Item, reservas: Map<string, ReservaRow>, ciudad: string | null): string | null {
  if (item.tipo === 'evento') {
    const r = reservas.get(item.evento.reservaId)
    return r ? lugarDe(r, item.evento.momento === 'retiro') : null
  }
  const { plan } = item
  if (plan.lugar) return plan.lugar
  const r = plan.vinculo && plan.reservaId ? reservas.get(plan.reservaId) : undefined // vinculo: solo si está reservada
  if (!r) return null
  return r.tipo === 'parque' || r.tipo === 'paquete' ? [plan.titulo, ciudad].filter(Boolean).join(', ') : lugarDe(r)
}

export function armarHoy({ viaje, reservas, planes, adjuntos, gastos }: {
  viaje: { inicio: string; fin: string }; reservas: ReservaRow[]; planes: PlanRow[]
  adjuntos: { id: string; reserva_id: string; nombre: string; tipo_mime: string }[]
  gastos: (GastoRow & { pagos: PagoRow[] })[]
}): DiaHoy[] {
  const porId = new Map(reservas.map((r) => [r.id, r]))
  // sin código propio, el del paquete: es el que piden en el mostrador
  const codigoDe = (r: ReservaRow) => r.codigo || (r.incluida_en && porId.get(r.incluida_en)?.codigo) || null
  const noches = nochesDelViaje(viaje, reservas)
  const { dias } = armarDias({ viaje, reservas, planes })

  return dias.map((dia, k) => {
    const conBloque = new Set<string>()
    const items = dia.items.map((it): ItemHoy => {
      // el código se muestra al llegar, no al irse: el checkout y la devolución del auto van sin bloque
      const alIrse = it.tipo === 'evento' && (it.evento.momento === 'checkout' || it.evento.momento === 'devolucion')
      const reservaId = alIrse ? null : it.tipo === 'evento' ? it.evento.reservaId : it.plan.vinculo ? it.plan.reservaId : null
      let aMano: AMano | null = null
      // titulares y adjuntos, solo los de esa reserva, nunca los de su paquete
      if (reservaId && !conBloque.has(reservaId)) {
        conBloque.add(reservaId)
        const r = porId.get(reservaId)!
        const a = adjuntos.filter((x) => x.reserva_id === reservaId).map((x) => ({ id: x.id, nombre: x.nombre, imagen: x.tipo_mime.startsWith('image/') }))
        const bloque = { codigo: codigoDe(r), titulares: detalle(r, 'titulares'), adjuntos: a }
        if (bloque.codigo || bloque.titulares || a.length) aMano = bloque
      }
      const comun = { donde: dondeDe(it, porId, dia.ciudad), aMano }
      return it.tipo === 'evento'
        ? { clave: it.evento.clave, hora: it.evento.hora, titulo: it.evento.texto, detalle: it.evento.detalle, vinculo: null, notas: null, href: `/reservas/${it.evento.reservaId}`, ...comun }
        : { clave: it.plan.id, hora: it.plan.hora, titulo: it.plan.titulo, detalle: null, vinculo: it.plan.vinculo, notas: it.plan.notas, href: `/dias#d-${dia.fecha}`, ...comun }
    })

    const vence = armarPagos({ gastos, reservas, integrantes: [], yo: '', hoy: dia.fecha, monedaViaje: '' }).vencen
      .filter((c) => c.fechaLimite === dia.fecha)
      .map((c) => ({ id: c.id, concepto: c.concepto, faltaCents: c.faltaCents, moneda: c.moneda }))

    const a = noches[k]?.reservaId ? porId.get(noches[k].reservaId!) : undefined
    const noche = a ? { reservaId: a.id, titulo: a.titulo, codigo: codigoDe(a), direccion: detalle(a, 'direccion') } : null
    return { fecha: dia.fecha, numero: k + 1, ciudad: dia.ciudad, items, vence, noche, ultimo: k === dias.length - 1 }
  })
}
