import { fueraDeOrden, juntar, separar } from './fechahora'

export type Tramo = { origen?: string; destino?: string; salida?: string | null; llegada?: string | null; numero?: string }

/** Un tramo es escala del anterior si sale el mismo día en que el otro llegó. */
export const esEscala = (a: Tramo, b: Tramo): boolean =>
  !!a.llegada && !!b.salida && a.llegada.slice(0, 10) === b.salida.slice(0, 10)

const igual = (x?: string, y?: string) => !!x && !!y && x.trim().toLowerCase() === y.trim().toLowerCase()

/** Cómo se abre un transporte guardado: la marca manda; sin ella, dos tramos que vuelven al origen y no son escala. */
export function sentidoDe(tramos: Tramo[], idaYVuelta?: boolean): 'ida' | 'ida_y_vuelta' | 'lista' {
  if (idaYVuelta) return 'ida_y_vuelta'
  if (tramos.length <= 1) return 'ida'
  const [a, b] = tramos
  return tramos.length === 2 && igual(b.origen, a.destino) && igual(b.destino, a.origen) && !esEscala(a, b) ? 'ida_y_vuelta' : 'lista'
}

const LADOS = ['ida', 'vuelta'] as const

export function leerTramosForm(form: FormData): { tramos: Tramo[]; idaYVuelta: boolean; errores: Record<string, string> } {
  const t = (k: string) => String(form.get(k) ?? '').trim()
  const idaYVuelta = t('sentido') === 'ida_y_vuelta'
  const errores: Record<string, string> = {}
  const tramos = LADOS.slice(0, idaYVuelta ? 2 : 1).map((l) => {
    const salida = juntar(t(`${l}.salida_fecha`), t(`${l}.salida_hora`))
    const llegada = juntar(t(`${l}.llegada_fecha`), t(`${l}.llegada_hora`))
    if (!t(`${l}.origen`)) errores[`${l}.origen`] = 'Poné de dónde sale.'
    if (!t(`${l}.destino`)) errores[`${l}.destino`] = 'Poné a dónde llega.'
    if (!salida) errores[`${l}.salida_fecha`] = 'Poné el día de salida.'
    else if (llegada && fueraDeOrden(salida, llegada)) errores[`${l}.llegada_fecha`] = 'Llega antes de salir. Revisá el día y la hora.'
    return { origen: t(`${l}.origen`), destino: t(`${l}.destino`), salida, llegada, numero: t(`${l}.numero`) }
  })
  // las salidas se comparan entre sí: una vuelta que sale antes que la ida y llega después no la ve el chequeo de inicio y fin
  const [ida, vuelta] = tramos
  if (ida.salida && vuelta?.salida && fueraDeOrden(ida.salida, vuelta.salida)) errores['vuelta.salida_fecha'] = 'La vuelta es antes que la ida. Revisá el día y la hora.'
  return { tramos, idaYVuelta, errores }
}

/** Lo inverso de `leerTramosForm`: las claves planas del formulario. */
export function valoresTramos(tramos: Tramo[], idaYVuelta: boolean): Record<string, string> {
  const v: Record<string, string> = { sentido: idaYVuelta ? 'ida_y_vuelta' : 'ida' }
  LADOS.forEach((l, i) => {
    const x = tramos[i] ?? {}
    const s = separar(x.salida ?? null), ll = separar(x.llegada ?? null)
    Object.assign(v, {
      [`${l}.origen`]: x.origen ?? '', [`${l}.destino`]: x.destino ?? '', [`${l}.numero`]: x.numero ?? '',
      [`${l}.salida_fecha`]: s.fecha, [`${l}.salida_hora`]: s.hora, [`${l}.llegada_fecha`]: ll.fecha, [`${l}.llegada_hora`]: ll.hora,
    })
  })
  return v
}

export function nombreTransporte(tramos: Tramo[], idaYVuelta: boolean): string {
  const a = tramos[0] ?? {}
  return idaYVuelta ? `${a.origen ?? ''} ⇄ ${a.destino ?? ''}` : `${a.origen ?? ''} → ${tramos.at(-1)?.destino ?? ''}`
}
