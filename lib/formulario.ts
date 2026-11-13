export type ResultadoFormulario<T> = { ok: true; fila: T } | { ok: false; errores: Record<string, string> }

export const lineas = (texto: string | null): string[] =>
  (texto ?? '').split('\n').map((l) => l.trim()).filter(Boolean)

/** Lee claves `prefijo.N.campo`, ordena por N y descarta filas con todos los campos vacíos. */
export function filas(form: FormData, prefijo: string): Record<string, string>[] {
  const porN = new Map<number, Record<string, string>>()
  for (const [clave, valor] of form.entries()) {
    if (!clave.startsWith(`${prefijo}.`) || typeof valor !== 'string') continue
    const m = /^(\d+)\.(.+)$/.exec(clave.slice(prefijo.length + 1))
    if (!m) continue
    const n = Number(m[1])
    porN.set(n, { ...porN.get(n), [m[2]]: valor.trim() })

  }
  return [...porN.entries()]
    .sort(([a], [b]) => a - b)
    .map(([, fila]) => fila)
    .filter((fila) => Object.values(fila).some(Boolean))
}
