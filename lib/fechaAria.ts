import { parseDate, parseDateTime, toCalendarDate, toCalendarDateTime, type DateValue } from '@internationalized/date'

/** ISO de 10, 16 o 19 caracteres al valor de React Aria. Vacío o imposible (30 de febrero) da null. */
export function aValorAria(iso: string, conHora: boolean) {
  const s = iso.trim()
  try {
    // parseDate/parseDateTime tiran RangeError con un día o mes fuera de rango
    return conHora ? parseDateTime(s.slice(0, 16)) : parseDate(s.slice(0, 10))
  } catch {
    return null
  }
}

export function aISO(v: DateValue | null, conHora: boolean): string {
  if (!v) return ''
  return conHora ? toCalendarDateTime(v).toString().slice(0, 16) : toCalendarDate(v).toString()
}
