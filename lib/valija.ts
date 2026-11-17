// Lo usan la pantalla y las acciones: los mismos límites que pide la base (sin espacios a los costados).
const limpiar = (s: unknown, max: number): string | null => {
  const t = typeof s === 'string' ? s.replace(/\s+/g, ' ').trim() : ''
  return t.length >= 1 && t.length <= max ? t : null
}

/** El texto de una cosa: de 1 a 80 caracteres. */
export const limpiarTexto = (s: unknown) => limpiar(s, 80)
/** El nombre de una sección: de 1 a 40 caracteres. */
export const limpiarNombre = (s: unknown) => limpiar(s, 40)

const cuenta = (items: { hecho: boolean }[], falta: string, faltan: string): string => {
  if (!items.length) return ''
  const n = items.filter((i) => !i.hecho).length
  if (!n) return 'Está todo'
  return `${n === 1 ? falta : faltan} ${n} de ${items.length}`
}

/** La cuenta de todo el equipaje: "Te faltan 3 de 6". */
export const cuantoFalta = (items: { hecho: boolean }[]) => cuenta(items, 'Te falta', 'Te faltan')
/** La cuenta de una sección: "Faltan 2 de 4". */
export const faltaEnSeccion = (items: { hecho: boolean }[]) => cuenta(items, 'Falta', 'Faltan')
