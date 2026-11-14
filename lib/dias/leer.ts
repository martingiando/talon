import { sumarDias } from '@/lib/fechas'
import type { ResultadoFormulario } from '@/lib/formulario'

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
/** 'YYYY-MM-DD' que existe: sumarDias pasa el 31 de febrero al 3 de marzo, así que no vuelve igual. */
export const esDia = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && sumarDias(s, 0) === s
export const esHora = (s: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(s)

export function leerPlan(form: FormData): ResultadoFormulario<{
  titulo: string; hora: string | null; dia: string; lugar: string | null; notas: string | null; reserva_id: string | null; orden: number
}> {
  const t = (k: string) => String(form.get(k) ?? '').trim()
  const errores: Record<string, string> = {}
  const titulo = t('titulo'), hora = t('hora'), dia = t('dia'), lugar = t('lugar'), notas = t('notas'), reserva = t('reserva_id')
  const orden = t('orden') === '' ? NaN : Number(t('orden')) // Number('') es 0: sin orden no es el principio del día
  if (!titulo) errores.titulo = 'Poné un título.'
  else if (titulo.length > 200) errores.titulo = 'Es muy largo: hasta 200 caracteres.'
  if (hora && !esHora(hora)) errores.hora = 'Poné una hora válida.'
  if (!esDia(dia)) errores.dia = 'Elegí un día válido.'
  if (lugar.length > 200) errores.lugar = 'Es muy largo: hasta 200 caracteres.'
  if (notas.length > 2000) errores.notas = 'Es muy largo: hasta 2000 caracteres.'
  if (reserva && !UUID.test(reserva)) errores.reserva_id = 'Elegí una reserva de este viaje.'
  if (!Number.isFinite(orden)) errores.orden = 'Algo salió mal con el formulario. Cerralo y abrilo de nuevo.'
  if (Object.keys(errores).length) return { ok: false, errores }
  return { ok: true, fila: { titulo, hora: hora || null, dia, lugar: lugar || null, notas: notas || null, reserva_id: reserva || null, orden } }
}
