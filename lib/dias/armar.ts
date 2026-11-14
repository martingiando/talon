import { ciudadDelDia, nochesDelViaje } from '@/lib/ciudades'
import { diasEntre, sumarDias } from '@/lib/fechas'
import { enLista } from '@/lib/resumen'
import type { PlanRow, ReservaRow } from '@/lib/supabase/filas'

export type Momento = 'checkout' | 'devolucion' | 'salida' | 'llegada' | 'retiro' | 'excursion' | 'checkin'
export type Evento = { clave: string; momento: Momento; reservaId: string; dia: string; hora: string | null; texto: string; detalle: string | null }
export type PlanVista = { id: string; dia: string; hora: string | null; titulo: string; lugar: string | null; notas: string | null; orden: number; reservaId: string | null; vinculo: string | null }
export type Item = { tipo: 'evento'; evento: Evento; clave: number } | { tipo: 'plan'; plan: PlanVista; clave: number }
export type Dia = { fecha: string; ciudad: string | null; dentro: boolean; items: Item[] }

type Tramo = { origen?: string; destino?: string; salida?: string | null; llegada?: string | null }

/** "Miami (MIA)" -> "Miami" */
const lugar = (x: string | undefined) => (x ?? '').replace(/\s*\([^()]*\)\s*$/, '')
export const minutos = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5))
// sin hora, el momento fija el lugar en el día: checkout y devolución al principio, el resto después de lo que tiene hora
const BASE_SIN_HORA: Record<Momento, number> = { checkout: -20, devolucion: -10, salida: 1500, llegada: 1510, excursion: 1520, retiro: 2900, checkin: 2910 }
const MOMENTO: Record<string, Momento> = { in: 'checkin', out: 'checkout', inicio: 'excursion' }
const horaDe = (ts: string) => { const h = ts.slice(11, 16); return h && h !== '00:00' ? h : null }

export function eventosDe(reservas: ReservaRow[]): Evento[] {
  const out: Evento[] = []
  // la base no garantiza el orden: los empates del día (y los sin hora) salen siempre igual
  for (const r of [...reservas].sort((a, b) => (a.inicio ?? '').localeCompare(b.inicio ?? '') || a.id.localeCompare(b.id))) {
    if (r.estado !== 'reservada') continue
    const nuevo = (ts: string | null | undefined, sufijo: string, texto: string, detalle: string | null = null) => {
      if (ts && ts.length >= 10) out.push({ clave: `${r.id}:${sufijo}`, momento: MOMENTO[sufijo.split(':').at(-1)!] ?? (sufijo.split(':').at(-1) as Momento), reservaId: r.id, dia: ts.slice(0, 10), hora: horaDe(ts), texto, detalle })
    }
    const d = (r.detalles ?? {}) as Record<string, unknown>
    if (r.tipo === 'transporte') {
      const tramos = Array.isArray(d.tramos) ? (d.tramos as Tramo[]) : []
      if (tramos.length === 0) {
        nuevo(r.inicio, 'salida', r.titulo ? `Salida: ${r.titulo}` : 'Salida')
        nuevo(r.fin, 'llegada', r.titulo ? `Llegada: ${r.titulo}` : 'Llegada')
        continue
      }
      // un tramo se une al anterior si sale el mismo día que llegó el otro
      const viajes: Tramo[][] = []
      for (const t of tramos) {
        const u = viajes.at(-1)
        const llegada = u?.at(-1)?.llegada
        if (u && llegada && t.salida && llegada.slice(0, 10) === t.salida.slice(0, 10)) u.push(t)
        else viajes.push([t])
      }
      viajes.forEach((v, i) => {
        const destino = lugar(v.at(-1)!.destino)
        const escalas = v.slice(0, -1).map((t) => lugar(t.destino))
        const detalle = escalas.length ? `${escalas.length === 1 ? 'escala' : 'escalas'} en ${enLista(escalas)}` : null
        nuevo(v[0].salida, `${i}:salida`, destino ? `Salida a ${destino}` : 'Salida', detalle)
        nuevo(v.at(-1)!.llegada, `${i}:llegada`, destino ? `Llegada a ${destino}` : 'Llegada')
      })
    } else if (r.tipo === 'alojamiento') {
      nuevo(r.inicio, 'in', `Check-in ${r.titulo}`)
      nuevo(r.fin, 'out', `Checkout ${r.titulo}`)
    } else if (r.tipo === 'alquiler_auto') {
      nuevo(r.inicio, 'retiro', 'Retiro del auto', (d.retiro_lugar as string) ?? null)
      nuevo(r.fin, 'devolucion', 'Devolución del auto', (d.devolucion_lugar as string) ?? null)
    } else if (r.tipo === 'excursion') {
      nuevo(r.inicio, 'inicio', r.titulo, d.punto_encuentro ? `encuentro en ${d.punto_encuentro}` : null)
    }
  }
  return out
}

export function armarDias({ viaje, reservas, planes }: {
  viaje: { inicio: string; fin: string }; reservas: ReservaRow[]; planes: PlanRow[]
}) {
  const porId = new Map(reservas.map((r) => [r.id, r]))
  // fechas de los planes vinculados a cada reserva, para el "día N" de parques y paquetes
  const fechasDe = new Map<string, string[]>()
  for (const p of planes) if (p.reserva_id) fechasDe.set(p.reserva_id, [...new Set([...(fechasDe.get(p.reserva_id) ?? []), p.dia])].sort())

  const vista = (p: PlanRow): PlanVista => {
    const r = p.reserva_id ? porId.get(p.reserva_id) : undefined
    let vinculo: string | null = null
    if (r && r.estado === 'reservada') {
      vinculo = r.tipo === 'parque' ? `entrada ${r.titulo}` : r.titulo
      const fechas = fechasDe.get(r.id)!
      if ((r.tipo === 'parque' || r.tipo === 'paquete') && fechas.length > 1) vinculo += `, día ${fechas.indexOf(p.dia) + 1}`
    }
    return { id: p.id, dia: p.dia, hora: p.hora ? p.hora.slice(0, 5) : null, titulo: p.titulo, lugar: p.lugar, notas: p.notas, orden: p.orden, reservaId: p.reserva_id, vinculo }
  }

  const eventos = eventosDe(reservas)
  const itemsDe = (fecha: string): Item[] => {
    const k: Partial<Record<Momento, number>> = {}
    const items: Item[] = [
      ...eventos.filter((e) => e.dia === fecha).map((evento): Item => ({ tipo: 'evento', evento, clave: evento.hora ? minutos(evento.hora) : BASE_SIN_HORA[evento.momento] + 0.001 * (k[evento.momento] = (k[evento.momento] ?? -1) + 1) })),
      ...planes.filter((p) => p.dia === fecha).map(vista).map((plan): Item => ({ tipo: 'plan', plan, clave: plan.hora ? minutos(plan.hora) : plan.orden })),
    ]
    // sort estable: en un empate el evento queda antes, y entre planes decide el id
    return items.sort((a, b) => a.clave - b.clave || (a.tipo === b.tipo ? (a.tipo === 'plan' && b.tipo === 'plan' ? a.plan.id.localeCompare(b.plan.id) : 0) : a.tipo === 'evento' ? -1 : 1))
  }

  const noches = nochesDelViaje(viaje, reservas)
  const dias: Dia[] = Array.from({ length: Math.max(0, diasEntre(viaje.inicio, viaje.fin) + 1) }, (_, k) => {
    const fecha = sumarDias(viaje.inicio, k)
    return { fecha, ciudad: ciudadDelDia(noches, k), dentro: true, items: itemsDe(fecha) }
  })
  const fuera = [...new Set([...eventos.map((e) => e.dia), ...planes.map((p) => p.dia)])]
    .filter((f) => f < viaje.inicio || f > viaje.fin).sort()
    .map((fecha): Dia => ({ fecha, ciudad: null, dentro: false, items: itemsDe(fecha) }))

  const ciudades: { ciudad: string; dias: number }[] = []
  for (const { ciudad } of dias) {
    if (!ciudad) continue
    const c = ciudades.find((x) => x.ciudad === ciudad)
    if (c) c.dias++
    else ciudades.push({ ciudad, dias: 1 })
  }
  return { dias, fuera, ciudades }
}

export const ordenEntre = (antes: number | null, despues: number | null) =>
  antes !== null && despues !== null ? (antes + despues) / 2 : antes !== null ? antes + 1 : despues !== null ? despues - 1 : 0

export function ordenAlFinal(dia: Dia, sin?: string) {
  const claves = dia.items.filter((i) => !(i.tipo === 'plan' && i.plan.id === sin)).map((i) => i.clave)
  return claves.length ? Math.max(...claves) + 1 : 0
}
