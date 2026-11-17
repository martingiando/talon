// Lo importa el service worker: nada de servidor ni de Next acá.
import { archivoDe, paginaAdjunto } from './archivos'
import { clasificarViajes } from './viajes'

export const CACHE_VIAJE = 'talon-viaje'
export const CLAVE_REGISTRO = 'talon-guardado' // localStorage
export const EVENTO_GUARDADO = 'talon-guardado' // evento de window
export type Registro = { usuarioId: string; viajeId: string | null; en: number }
export type ListaGuardar = { usuarioId: string; viajeId: string | null; urls: string[] }

export function viajeAGuardar(viajes: { id: string; inicio: string; fin: string }[], hoy: string): string | null {
  const { enCurso, proximos } = clasificarViajes(viajes, hoy)
  return (enCurso[0] ?? proximos[0])?.id ?? null
}

export function urlsAGuardar(
  viajeId: string | null,
  reservas: { id: string; estado: string }[],
  adjuntos: { id: string; reserva_id: string }[],
): string[] {
  if (!viajeId) return ['/']
  const guardadas = reservas.filter((r) => r.estado === 'reservada').map((r) => r.id)
  return [
    '/', `/viajes/${viajeId}/hoy`, `/viajes/${viajeId}/dias`, `/viajes/${viajeId}/valija`,
    ...guardadas.map((r) => `/viajes/${viajeId}/reservas/${r}`),
    ...adjuntos.filter((a) => guardadas.includes(a.reserva_id)).flatMap((a) => [paginaAdjunto(viajeId, a.id), archivoDe(viajeId, a.id)]),
  ]
}

const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb']
const dos = (n: number) => String(n).padStart(2, '0')

// Hora local del dispositivo
export function cuandoSeGuardo(en: number, ahora: Date = new Date()): string {
  const d = new Date(en)
  const hora = `${dos(d.getHours())}:${dos(d.getMinutes())}`
  const mismoDia = d.getFullYear() === ahora.getFullYear() && d.getMonth() === ahora.getMonth() && d.getDate() === ahora.getDate()
  return mismoDia ? `hoy a las ${hora}` : `el ${DIAS[d.getDay()]} ${d.getDate()} a las ${hora}`
}

export const guardable = (r: { ok: boolean; redirected: boolean }): boolean => r.ok && !r.redirected
export const esCopia = (armadoEn: number, origen: number): boolean => armadoEn < origen - 30_000
