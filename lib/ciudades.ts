import { diasEntre, sumarDias } from '@/lib/fechas'
import type { ReservaRow } from '@/lib/supabase/filas'

export type Noche = { n: string; ciudad: string | null; reservaId: string | null }

/** Una entrada por noche del viaje; ciudad null si esa noche no tiene alojamiento reservado. */
export function nochesDelViaje(viaje: { inicio: string; fin: string }, reservas: ReservaRow[]): Noche[] {
  // las incluidas heredan el estado de su paquete (trigger en la base), así que "reservada" cubre las dos
  const alojamientos = reservas
    .filter((r) => r.tipo === 'alojamiento' && r.estado === 'reservada' && r.inicio && r.fin)
    .sort((a, b) => a.inicio!.localeCompare(b.inicio!))
  // la noche del día n la cubre el alojamiento que entra ese día o antes y sale después
  return Array.from({ length: Math.max(0, diasEntre(viaje.inicio, viaje.fin)) }, (_, k) => {
    const n = sumarDias(viaje.inicio, k)
    const a = alojamientos.find((x) => x.inicio!.slice(0, 10) <= n && n < x.fin!.slice(0, 10))
    return { n, ciudad: a ? (a.ciudad ?? a.titulo) : null, reservaId: a?.id ?? null }
  })
}

/** Ciudad del día k: la de su noche, o la de la anterior (el último día no tiene noche propia). */
export const ciudadDelDia = (noches: Noche[], k: number) => noches[k]?.ciudad ?? noches[k - 1]?.ciudad ?? null

const PALETA = ['--orl', '--mia', '--ciudad-3', '--ciudad-4', '--ciudad-5']

export function coloresDeCiudad(ciudades: (string | null)[]) {
  const colores = new Map<string, string>()
  for (const c of ciudades) if (c && !colores.has(c)) colores.set(c, `var(${PALETA[colores.size % PALETA.length]})`)
  return colores
}
