import type { ResultadoFormulario } from '@/lib/formulario'
import { esDudoso, MONEDAS, parseMonto } from '@/lib/plata'
import type { CategoriaGasto, TipoReserva } from '@/lib/supabase/filas'

export const CATEGORIAS: Record<CategoriaGasto, string> = {
  alojamiento: 'Alojamiento', transporte: 'Transporte', paquete: 'Paquete', alquiler_auto: 'Alquiler de auto',
  parques: 'Parques', actividades: 'Actividades', otros: 'Otros',
}

/** Espeja privado.categoria_de, que no se expone al Data API. */
export const categoriaDe = (t: TipoReserva): CategoriaGasto =>
  t === 'parque' ? 'parques' : t === 'excursion' ? 'actividades' : t === 'extra' ? 'otros' : t

/** Solo una reserva reservada y que no es incluida tiene gasto propio. */
export const puedeTenerGasto = (r: { estado: string; incluida_en: string | null }) => r.estado === 'reservada' && !r.incluida_en

export function leerGasto(form: FormData, monedaViaje: string): ResultadoFormulario<{
  concepto: string; categoria: CategoriaGasto; total_cents: number | null; moneda: string; fecha_limite: string | null; en_alojamiento: boolean
}> {
  const t = (k: string) => String(form.get(k) ?? '').trim()
  const errores: Record<string, string> = {}
  const concepto = t('concepto')
  if (!concepto) errores.concepto = 'Poné qué es.'
  const categoria = (t('categoria') || 'otros') as CategoriaGasto
  if (!(categoria in CATEGORIAS)) errores.categoria = 'Elegí una categoría de la lista.'
  const sinPrecio = !!form.get('sin_precio')
  const total = sinPrecio ? '' : t('total')
  const n = parseMonto(total)
  if (sinPrecio) { /* sin precio: no hay total que validar */ }
  else if (!total) errores.total = 'Poné el total.'
  else if (esDudoso(total)) errores.total = `¿Quisiste decir ${total.replace(',', '.')}? Acá la coma separa los centavos.`
  else if (n === null) errores.total = 'Escribí el monto con números, por ejemplo 1.545,60.'
  else if (n <= 0) errores.total = 'El total tiene que ser mayor que cero.'
  const moneda = t('moneda') || monedaViaje
  if (!(MONEDAS as readonly string[]).includes(moneda)) errores.moneda = 'Elegí una moneda de la lista.'
  const fecha = t('fecha_limite')
  if (fecha && !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) errores.fecha_limite = 'Poné una fecha válida.'
  if (Object.keys(errores).length) return { ok: false, errores }
  return { ok: true, fila: { concepto, categoria, total_cents: sinPrecio ? null : n!, moneda, fecha_limite: fecha || null, en_alojamiento: !!form.get('en_alojamiento') } }
}

/** Con pagos cargados la moneda no cambia: sus montos y equivalentes están en la moneda vieja. */
export const errorMoneda = (tienePagos: boolean, actual: string, enviada: string): string | null =>
  tienePagos && enviada !== actual ? 'Tiene pagos cargados: no se puede cambiar la moneda.' : null
