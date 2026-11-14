import type { ResultadoFormulario } from '@/lib/formulario'
import { avisoDudoso } from '@/lib/pagos/hoja'
import { esDudoso, MONEDAS, parseMonto } from '@/lib/plata'
import type { CategoriaGastoViaje, GastoViajeRow, IntegranteRow } from '@/lib/supabase/filas'

export const CATEGORIAS_VIAJE: Record<CategoriaGastoViaje, string> = {
  comida: 'Comida', salidas: 'Salidas', compras: 'Compras', transporte: 'Transporte', otros: 'Otros',
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function leerGastoViaje(form: FormData, monedaViaje: string): ResultadoFormulario<{
  id: string; dia: string; concepto: string; monto_cents: number; moneda: string; pagado_por: string | null; categoria: CategoriaGastoViaje | null
}> {
  const t = (k: string) => String(form.get(k) ?? '').trim()
  const errores: Record<string, string> = {}
  const id = t('id')
  if (!UUID.test(id)) errores.id = 'Algo salió mal con el formulario. Cerralo y abrilo de nuevo.'
  const concepto = t('concepto')
  if (!concepto) errores.concepto = 'Poné qué fue.'
  else if (concepto.length > 80) errores.concepto = 'Usá hasta 80 letras.'
  const dia = t('dia')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dia)) errores.dia = 'Poné el día.'
  const moneda = t('moneda') || monedaViaje
  if (!(MONEDAS as readonly string[]).includes(moneda)) errores.moneda = 'Elegí una moneda de la lista.'
  const monto = t('monto')
  const m = parseMonto(monto)
  if (!monto) errores.monto = 'Poné el monto.'
  else if (esDudoso(monto)) errores.monto = avisoDudoso(monto)
  else if (m === null) errores.monto = 'Escribí el monto con números, por ejemplo 1.545,60.'
  else if (m <= 0) errores.monto = 'El monto tiene que ser mayor que cero.'
  const cat = t('categoria')
  if (cat && !(cat in CATEGORIAS_VIAJE)) errores.categoria = 'Elegí una categoría de la lista.'
  if (Object.keys(errores).length) return { ok: false, errores }
  return { ok: true, fila: { id, dia, concepto, monto_cents: m!, moneda, pagado_por: t('pagado_por') || null, categoria: (cat || null) as CategoriaGastoViaje | null } }
}

const sumar = (items: GastoViajeRow[], clave: (x: GastoViajeRow) => string) => {
  const m = new Map<string, number>()
  for (const x of items) m.set(clave(x), (m.get(clave(x)) ?? 0) + Number(x.monto_cents))
  return m
}

export function armarGastosViaje(filas: GastoViajeRow[], integrantes: IntegranteRow[], yo: string, monedaViaje?: string) {
  const nombres = new Map(integrantes.map((i) => [i.id, i.nombre]))
  const quien = (id: string | null) => (id === yo ? 'Vos' : (id && nombres.get(id)) || 'Alguien que ya no está en el viaje')
  const porDia = new Map<string, GastoViajeRow[]>()
  for (const f of [...filas].sort((a, b) => a.creado_en.localeCompare(b.creado_en))) porDia.set(f.dia, [...(porDia.get(f.dia) ?? []), f])
  const dias = [...porDia].sort(([a], [b]) => b.localeCompare(a)).map(([fecha, fs]) => ({
    fecha,
    items: fs.map((f) => ({
      id: f.id, concepto: f.concepto, montoCents: Number(f.monto_cents), moneda: f.moneda, quien: quien(f.pagado_por),
      categoria: f.categoria ? CATEGORIAS_VIAJE[f.categoria] : null,
    })),
  }))
  const monedas = [...new Set(filas.map((f) => f.moneda))].sort((a, b) => Number(b === monedaViaje) - Number(a === monedaViaje) || a.localeCompare(b))
  const orden = Object.values(CATEGORIAS_VIAJE)
  return {
    dias,
    totales: monedas.map((moneda) => ({ moneda, cents: sumar(filas.filter((f) => f.moneda === moneda), () => '').get('') ?? 0 })),
    porCategoria: monedas.map((moneda) => ({
      moneda,
      partes: [...sumar(filas.filter((f) => f.moneda === moneda && f.categoria), (f) => CATEGORIAS_VIAJE[f.categoria!])]
        .map(([categoria, cents]) => ({ categoria, cents })).sort((a, b) => orden.indexOf(a.categoria) - orden.indexOf(b.categoria)),
    })),
  }
}
