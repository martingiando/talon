// Lo usan la pantalla y las acciones: el mismo límite que pide la base (1 a 80, sin espacios a los costados).
export function limpiarTexto(s: unknown): string | null {
  const t = typeof s === 'string' ? s.replace(/\s+/g, ' ').trim() : ''
  return t.length >= 1 && t.length <= 80 ? t : null
}

export function cuantoFalta(items: { hecho: boolean }[]): string {
  if (!items.length) return ''
  const faltan = items.filter((i) => !i.hecho).length
  if (!faltan) return 'Está todo'
  return `Te ${faltan === 1 ? 'falta' : 'faltan'} ${faltan} de ${items.length}`
}
