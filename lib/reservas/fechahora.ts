/** Fecha 'YYYY-MM-DD' + hora 'HH:MM' → 'YYYY-MM-DDTHH:MM'. Sin hora queda 00:00 ("sin hora"); sin fecha, ''. */
export const juntar = (fecha: string, hora: string): string => (fecha ? `${fecha}T${hora || '00:00'}` : '')

/** Lo inverso de `juntar` para un timestamp guardado: la hora 00:00 vuelve como ''. */
export function separar(ts: string | null): { fecha: string; hora: string } {
  const hora = ts?.slice(11, 16) ?? ''
  return { fecha: ts?.slice(0, 10) ?? '', hora: hora === '00:00' ? '' : hora }
}

/** `fin` antes que `inicio`. Si a uno le falta la hora (00:00) solo cuentan las fechas. */
export function fueraDeOrden(inicio: string, fin: string): boolean {
  const sinHora = inicio.slice(11, 16) === '00:00' || fin.slice(11, 16) === '00:00'
  return sinHora ? fin.slice(0, 10) < inicio.slice(0, 10) : fin < inicio
}
