/** La visita guiada: los pasos, en orden, y qué le falta ver a cada uno.
 *  Un id no cambia nunca después de publicado: corregir el texto no lo vuelve a mostrar, un id nuevo sí. */

// shortcut: lo visto vive en el dispositivo; si molesta verla de nuevo en otro, pasarlo a la cuenta
export const CLAVE_VISITA = 'talon-visita' // localStorage

export type PasoVisita = { id: string; objetivo: string; titulo: string; texto: string }

const paso = (id: string, titulo: string, texto: string): PasoVisita => ({ id, objetivo: `[data-visita="${id}"]`, titulo, texto })

export const PASOS: readonly PasoVisita[] = [
  paso('reserva', 'Empezá por acá', 'Cargá lo que ya reservaste por tu cuenta: el vuelo, el hotel, las entradas. Talón no reserva ni paga por vos, solo lo anota.'),
  paso('dias', 'Días', 'Cada reserva que cargues aparece en su día, y podés sumar planes como "Aventura Mall". Durante el viaje, la primera pestaña pasa a ser Hoy, con lo que toca ese día.'),
  paso('reservas', 'Reservas', 'Cada reserva con su código y sus archivos, como el voucher. Las opciones que todavía no están decididas van juntas, para compararlas.'),
  paso('pagos', 'Pagos', 'Cuánto se pagó y cuánto falta de cada compra. Cada una tiene su talón, que se perfora con cada pago. Cuando pagues algo, anotalo con "Cargá un pago".'),
  paso('equipaje', 'Tu equipaje', 'Anotá qué va en cada valija y tildalo cuando lo guardes. Solo lo ves vos.'),
]

/** Lo guardado en el dispositivo. Un valor roto o ajeno cuenta como nada visto. */
export function leerVistos(guardado: string | null): string[] {
  try {
    const v: unknown = JSON.parse(guardado ?? '[]')
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

export function pendientes(pasos: readonly PasoVisita[], vistos: readonly string[]): PasoVisita[] {
  return pasos.filter((p) => !vistos.includes(p.id))
}

export function sumarVistos(vistos: readonly string[], ids: readonly string[]): string {
  return JSON.stringify([...new Set([...vistos, ...ids])])
}
