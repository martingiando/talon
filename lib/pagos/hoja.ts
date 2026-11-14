import { diaCorto } from '@/lib/fechas'
import type { ResultadoFormulario } from '@/lib/formulario'
import { esDudoso, formatMonto, MONEDAS, parseMonto } from '@/lib/plata'

export const avisoDudoso = (texto: string) =>
  `¿Quisiste decir ${texto.trim().replace(',', '.')}? Acá la coma separa los centavos.`

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function leerPago(form: FormData, monedaGasto: string): ResultadoFormulario<{
  id: string; fecha: string; monto_cents: number; moneda: string; equivalente_cents: number | null; pagado_por: string | null
  concepto: string | null; extra: boolean; programado: boolean
}> {
  const t = (k: string) => String(form.get(k) ?? '').trim()
  const errores: Record<string, string> = {}
  const id = t('id')
  if (!UUID.test(id)) errores.id = 'Algo salió mal con el formulario. Cerralo y abrilo de nuevo.'
  const fecha = t('fecha')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) errores.fecha = 'Poné la fecha del pago.'
  const moneda = t('moneda') || monedaGasto
  if (!(MONEDAS as readonly string[]).includes(moneda)) errores.moneda = 'Elegí una moneda de la lista.'

  const monto = t('monto')
  const m = parseMonto(monto)
  if (!monto) errores.monto = 'Poné el monto.'
  else if (esDudoso(monto)) errores.monto = avisoDudoso(monto)
  else if (m === null) errores.monto = 'Escribí el monto con números, por ejemplo 1.545,60.'
  else if (m <= 0) errores.monto = 'El monto tiene que ser mayor que cero.'

  let equivalente: number | null = null
  if (moneda !== monedaGasto && !form.get('nose')) {
    const e = t('equivalente')
    equivalente = parseMonto(e)
    if (esDudoso(e)) errores.equivalente = avisoDudoso(e)
    else if (!equivalente || equivalente <= 0) errores.equivalente = `Poné cuánto cubrió en ${monedaGasto}, o marcá "Todavía no lo sé".`
  }
  const concepto = t('concepto')
  if (concepto.length > 80) errores.concepto = 'Usá hasta 80 letras.'
  const extra = !!form.get('extra')
  if (extra && moneda !== monedaGasto) errores.extra = `Un extra va en la moneda de la compra (${monedaGasto}).`
  if (Object.keys(errores).length) return { ok: false, errores }
  return { ok: true, fila: {
    id, fecha, monto_cents: m!, moneda, equivalente_cents: equivalente, pagado_por: t('pagado_por') || null,
    concepto: concepto || null, extra, programado: !!form.get('programado'),
  } }
}

/** Cuánto baja la deuda (en la moneda del gasto), o null si todavía no se sabe. */
export const cubre = (p: { monedaGasto: string; moneda: string; montoCents: number; equivalenteCents: number | null }): number | null =>
  p.moneda === p.monedaGasto ? p.montoCents : p.equivalenteCents

export function fraseDespues(compra: { moneda: string; faltaCents: number; totalCents: number }, moneda: string, montoCents: number, cubreCents: number | null,
  opc: { extra?: boolean; programadoEl?: string } = {}): string {
  const carga = `Cargás ${formatMonto(montoCents, moneda)}. `
    + (opc.extra ? `Suma ${formatMonto(montoCents, moneda)} al total: la compra pasa a ${formatMonto(compra.totalCents + montoCents, compra.moneda)}. ` : '')
  if (opc.programadoEl) return carga + `Queda programado: cuenta como pagado el ${diaCorto(opc.programadoEl)}.`
  if (cubreCents === null) return carga + 'Queda sin restar de lo que falta hasta que sepas cuánto cubrió.'
  const resto = compra.faltaCents + (opc.extra ? montoCents : 0) - cubreCents
  return carga + (resto < 0 ? `Ojo: es ${formatMonto(-resto, compra.moneda)} más de lo que falta.`
    : resto === 0 ? 'Con este pago, la compra queda paga.'
    : `Después de este pago faltan ${formatMonto(resto, compra.moneda)}.`)
}
