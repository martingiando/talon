import { diaCorto, hora, rangoCorto } from '@/lib/fechas'
import { formatMonto } from '@/lib/plata'
import type { GastoRow, PagoRow, ReservaRow, TipoReserva } from '@/lib/supabase/filas'
import { TIPOS } from './tipos'

export type ReservaLista = ReservaRow & { gasto: (GastoRow & { pagos: PagoRow[] }) | null; incluidas: ReservaRow[] }

const ORDEN: TipoReserva[] = ['paquete', 'transporte', 'alojamiento', 'alquiler_auto', 'parque', 'excursion', 'extra']

// nulos al final
const porNulo = <T,>(a: T | null, b: T | null, cmp: (x: T, y: T) => number) =>
  a == null ? (b == null ? 0 : 1) : b == null ? -1 : cmp(a, b)
const porInicio = (a: ReservaRow, b: ReservaRow) =>
  porNulo(a.inicio, b.inicio, (x, y) => x.localeCompare(y)) || a.titulo.localeCompare(b.titulo)
type Orden = Pick<ReservaRow, 'inicio' | 'tipo' | 'titulo'>
export const porDiaYTipo = (a: Orden, b: Orden) =>
  porNulo(a.inicio?.slice(0, 10) ?? null, b.inicio?.slice(0, 10) ?? null, (x, y) => x.localeCompare(y)) ||
  ORDEN.indexOf(a.tipo) - ORDEN.indexOf(b.tipo) || a.titulo.localeCompare(b.titulo)
const porPrecio = (a: ReservaRow, b: ReservaRow) => porNulo(a.precio_cents, b.precio_cents, (x, y) => x - y)

export function agruparReservas(reservas: ReservaRow[], gastos: (GastoRow & { pagos: PagoRow[] })[]) {
  const gastoDe = new Map(gastos.filter((g) => g.reserva_id).map((g) => [g.reserva_id, g]))
  const incluidasDe = new Map<string, ReservaRow[]>()
  for (const r of [...reservas].sort(porDiaYTipo))
    if (r.incluida_en) incluidasDe.set(r.incluida_en, [...(incluidasDe.get(r.incluida_en) ?? []), r])
  const lista = (r: ReservaRow): ReservaLista => ({ ...r, gasto: gastoDe.get(r.id) ?? null, incluidas: incluidasDe.get(r.id) ?? [] })
  const sueltas = reservas.filter((r) => !r.incluida_en)

  const grupos = new Map<string, { nombre: string | null; opciones: ReservaLista[] }>()
  for (const r of sueltas.filter((r) => r.estado === 'opcion').sort(porPrecio)) {
    const k = r.grupo ? `g:${r.grupo}` : `s:${r.id}`
    const g = grupos.get(k) ?? { nombre: r.grupo || null, opciones: [] }
    g.opciones.push(lista(r))
    grupos.set(k, g)
  }
  const porDecidir = [...grupos.values()].map((g) => ({ ...g, tipo: g.opciones[0].tipo }))

  const secciones = ORDEN.flatMap((tipo) => {
    const deTipo = sueltas.filter((r) => r.tipo === tipo).sort(porInicio)
    const reservadas = deTipo.filter((r) => r.estado === 'reservada').map(lista)
    const descartadas = deTipo.filter((r) => r.estado === 'descartada').map(lista)
    return reservadas.length || descartadas.length
      ? [{ tipo, titulo: TIPOS[tipo].seccion, reservas: reservadas, descartadas }] : []
  })
  return { porDecidir, secciones }
}

const ROTULOS: Record<TipoReserva, string[]> = {
  transporte: ['Salida', 'Llegada', 'Escalas'],
  alojamiento: ['Ciudad', 'Fechas', 'Cancelación'],
  alquiler_auto: ['Retiro', 'Devolución', 'Seguro'],
  parque: ['Entrada', 'Validez'],
  excursion: ['Encuentro', 'Duración'],
  paquete: ['Fechas'],
  extra: ['Fechas'],
}

const VACIO = '—'
const fechas = (r: ReservaRow) => (r.inicio ? rangoCorto(r.inicio, r.fin ?? r.inicio) : VACIO)
// "Aeropuerto, sáb 15 de sep, 10:00": la hora siempre con su fecha
const conHora = (lugar: unknown, ts: string | null) => {
  const h = ts && hora(ts) !== '00:00' ? hora(ts) : null
  return [lugar, ts && /^\d{4}-\d{2}-\d{2}/.test(ts) ? diaCorto(ts) : null, h].filter(Boolean).join(', ') || VACIO
}

function valor(rotulo: string, r: ReservaRow): string {
  const d = r.detalles as Record<string, unknown>
  const tramos = (Array.isArray(d.tramos) ? d.tramos : []) as Record<string, string>[]
  const s = (k: string) => (d[k] ? String(d[k]) : VACIO)
  switch (rotulo) {
    case 'Salida': return conHora(tramos[0]?.origen, tramos[0]?.salida ?? null)
    case 'Llegada': { const l = d.ida_y_vuelta ? tramos[0] : tramos.at(-1); return conHora(l?.destino, l?.llegada ?? null) }
    case 'Escalas': return s('escalas')
    case 'Ciudad': return r.ciudad ?? VACIO
    case 'Fechas': case 'Validez': return fechas(r)
    case 'Cancelación': return s('cancelacion_politica')
    case 'Retiro': return conHora(d.retiro_lugar, r.inicio)
    case 'Devolución': return conHora(d.devolucion_lugar, r.fin)
    case 'Seguro': return s('seguro')
    case 'Entrada': return s('tipo_entrada')
    case 'Encuentro': return conHora(d.punto_encuentro, r.inicio)
    case 'Duración': return s('duracion')
  }
  return VACIO
}

export function filasComparacion(tipo: TipoReserva, opciones: ReservaRow[]): { rotulo: string; valores: string[]; mejor?: number }[] {
  const conPrecio = opciones.filter((o) => o.precio_cents != null && o.moneda)
  const mismaMoneda = conPrecio.length > 0 && conPrecio.every((o) => o.moneda === conPrecio[0].moneda)
  const min = mismaMoneda ? Math.min(...conPrecio.map((o) => o.precio_cents!)) : null
  const mejor = min == null ? -1 : opciones.findIndex((o) => o.precio_cents === min)
  return [
    {
      rotulo: 'Precio total',
      valores: opciones.map((o) => (o.precio_cents != null && o.moneda ? formatMonto(o.precio_cents, o.moneda) : o.sin_precio ? 'Todavía sin precio' : 'Sin precio')),
      ...(mejor >= 0 ? { mejor } : {}),
    },
    ...ROTULOS[tipo].map((rotulo) => ({ rotulo, valores: opciones.map((o) => valor(rotulo, o)) })),
    { rotulo: 'Incluye', valores: opciones.map((o) => o.incluye.join(', ') || VACIO) },
  ].filter((f) => f.rotulo === 'Precio total' || f.valores.some((v) => v !== VACIO))
}
