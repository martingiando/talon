import type { ResultadoFormulario } from '@/lib/formulario'
import { avisoDudoso } from '@/lib/pagos/hoja'
import { esDudoso, MONEDAS, parseMonto } from '@/lib/plata'
import type { CategoriaGastoViaje, GastoViajeRow, IntegranteRow } from '@/lib/supabase/filas'

export const CATEGORIAS_VIAJE: Record<CategoriaGastoViaje, string> = {
  comida: 'Comida', salidas: 'Salidas', compras: 'Compras', transporte: 'Transporte', otros: 'Otros',
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export type FilaGasto = {
  id: string; dia: string; concepto: string; monto_cents: number; moneda: string; pagado_por: string | null; categoria: CategoriaGastoViaje
}

/** Un gasto anotado en el teléfono que todavía no se confirmó en la base (o se confirmó y espera la próxima copia). */
export type Pendiente = {
  id: string; usuarioId: string; viajeId: string; fila: FilaGasto & { ticket_ruta: string | null }
  foto: Blob | null; error: string | null; subidoEn: number | null; creadoEn: number
}
export type GastoVista = GastoViajeRow & { estado: 'subido' | 'pendiente' | 'error'; error: string | null }

export const rutaTicket = (viajeId: string, gastoId: string, fotoId: string) => `${viajeId}/gastos/${gastoId}/${fotoId}.jpg`

export function leerGastoViaje(form: FormData, monedaViaje: string): ResultadoFormulario<FilaGasto> {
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
  if (!cat) errores.categoria = 'Elegí una categoría.'
  else if (!Object.hasOwn(CATEGORIAS_VIAJE, cat)) errores.categoria = 'Elegí una categoría de la lista.'
  if (Object.keys(errores).length) return { ok: false, errores }
  return { ok: true, fila: { id, dia, concepto, monto_cents: m!, moneda, pagado_por: t('pagado_por') || null, categoria: cat as CategoriaGastoViaje } }
}

/** Lo de la base y lo de la cola, sin repetir: si una fila está en la base, gana la de la base. */
export function juntarGastos(filas: GastoViajeRow[], pendientes: Pendiente[]): GastoVista[] {
  const enBase = new Set(filas.map((f) => f.id))
  return [
    ...filas.map((f): GastoVista => ({ ...f, estado: 'subido', error: null })),
    ...pendientes.filter((p) => !enBase.has(p.id)).map((p): GastoVista => ({
      ...p.fila, viaje_id: p.viajeId, creado_en: new Date(p.creadoEn).toISOString(),
      estado: p.subidoEn !== null ? 'subido' : p.error ? 'error' : 'pendiente', error: p.error,
    })),
  ]
}

const sumar = (items: GastoVista[], clave: (x: GastoVista) => string) => {
  const m = new Map<string, number>()
  for (const x of items) m.set(clave(x), (m.get(clave(x)) ?? 0) + Number(x.monto_cents))
  return m
}

type Integrantes = Pick<IntegranteRow, 'id' | 'nombre'>[]
const quienDe = (integrantes: Integrantes, yo: string) => {
  const nombres = new Map(integrantes.map((i) => [i.id, i.nombre]))
  return (id: string | null) => (id === yo ? 'Vos' : (id && nombres.get(id)) || 'Alguien que ya no está en el viaje')
}

export function armarGastosViaje(filas: GastoVista[], integrantes: Integrantes, yo: string, monedaViaje?: string) {
  const quien = quienDe(integrantes, yo)
  const porDia = new Map<string, GastoVista[]>()
  for (const f of [...filas].sort((a, b) => a.creado_en.localeCompare(b.creado_en))) porDia.set(f.dia, [...(porDia.get(f.dia) ?? []), f])
  const dias = [...porDia].sort(([a], [b]) => b.localeCompare(a)).map(([fecha, fs]) => ({
    fecha,
    items: fs.map((f) => ({
      id: f.id, concepto: f.concepto, montoCents: Number(f.monto_cents), moneda: f.moneda, quien: quien(f.pagado_por),
      categoria: f.categoria ? CATEGORIAS_VIAJE[f.categoria] : null,
      estado: f.estado, error: f.error, ticket: !!f.ticket_ruta,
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

export type ItemPorSubir = {
  id: string; dia: string; concepto: string; montoCents: number; moneda: string; quien: string
  estado: 'pendiente' | 'error'; error: string | null; ticket: boolean
}

/** Hoy en pantalla, y aparte lo de otros días que todavía no llegó a la base. */
export function armarGastosHoy(filas: GastoVista[], integrantes: Integrantes, yo: string, hoy: string, monedaViaje?: string) {
  const dia = armarGastosViaje(filas.filter((f) => f.dia === hoy), integrantes, yo, monedaViaje)
  const resto = filas.filter((f) => f.dia !== hoy && f.estado !== 'subido').sort((a, b) => a.dia.localeCompare(b.dia) || a.creado_en.localeCompare(b.creado_en))
  const quien = quienDe(integrantes, yo)
  const porSubir: ItemPorSubir[] = resto.map((f) => ({
    id: f.id, dia: f.dia, concepto: f.concepto, montoCents: Number(f.monto_cents), moneda: f.moneda, quien: quien(f.pagado_por),
    estado: f.estado as 'pendiente' | 'error', error: f.error, ticket: !!f.ticket_ruta,
  }))
  return { dia, porSubir }
}
