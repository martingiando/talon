import type { TipoReserva } from '@/lib/supabase/filas'
import { separar } from './fechahora'
import { sentidoDe, valoresTramos, type Tramo } from './transporte'

export const TIPOS: Record<TipoReserva, { etiqueta: string; seccion: string; fechas: 'fecha' | 'fechahora' }> = {
  transporte: { etiqueta: 'Transporte', seccion: 'Transporte', fechas: 'fechahora' },
  alojamiento: { etiqueta: 'Alojamiento', seccion: 'Alojamiento', fechas: 'fechahora' },
  paquete: { etiqueta: 'Paquete', seccion: 'Paquetes', fechas: 'fecha' },
  alquiler_auto: { etiqueta: 'Alquiler de auto', seccion: 'Alquiler de auto', fechas: 'fechahora' },
  parque: { etiqueta: 'Entradas a parque', seccion: 'Parques', fechas: 'fecha' },
  excursion: { etiqueta: 'Excursión', seccion: 'Excursiones', fechas: 'fechahora' },
  extra: { etiqueta: 'Extra', seccion: 'Extras', fechas: 'fecha' },
}

/** Rótulos del rango de fechas de cada tipo. */
export const ETIQUETAS_FECHAS: Record<TipoReserva, [string, string]> = {
  transporte: ['Sale', 'Llega'],
  alojamiento: ['Check-in', 'Checkout'],
  paquete: ['Empieza', 'Termina'],
  alquiler_auto: ['Retiro', 'Devolución'],
  parque: ['Válida desde', 'Válida hasta'],
  excursion: ['Encuentro', 'Hasta'],
  extra: ['Desde', 'Hasta'],
}

/** Rótulos de las horas, para los tipos que las tienen (el paquete y el parque no). */
export const HORAS: Partial<Record<TipoReserva, [string, string]>> = {
  alojamiento: ['Hora de check-in (opcional)', 'Hora de checkout (opcional)'],
  alquiler_auto: ['Hora de retiro (opcional)', 'Hora de devolución (opcional)'],
  excursion: ['Hora de encuentro (opcional)', 'Hora de fin (opcional)'],
}

export const MEDIOS = { avion: 'Avión', micro: 'Micro', tren: 'Tren', barco: 'Barco' } as const

/** Cómo se nombra en una línea de lista: un transporte dice su medio ("Avión"), el resto su tipo. */
export function nombreCorto(r: { tipo: TipoReserva; detalles: unknown }): string {
  const medio = (r.detalles as { medio?: string } | null)?.medio
  return r.tipo === 'transporte' && medio && medio in MEDIOS ? MEDIOS[medio as keyof typeof MEDIOS] : TIPOS[r.tipo].etiqueta
}

/** Campos propios de cada tipo (van en `detalles`) con su etiqueta. */
export const CAMPOS_TIPO: Record<TipoReserva, Record<string, string>> = {
  transporte: { escalas: 'Escalas', terminal: 'Terminal', pasajeros: 'Pasajeros' },
  alojamiento: { direccion: 'Dirección', contacto: 'Contacto', cancelacion_politica: 'Política de cancelación', cancelacion_limite: 'Cancelación gratis hasta' },
  paquete: {},
  alquiler_auto: { retiro_lugar: 'Lugar de retiro', devolucion_lugar: 'Lugar de devolución', seguro: 'Seguro', deposito: 'Depósito' },
  parque: { tipo_entrada: 'Tipo de entrada', titulares: 'Titulares' },
  excursion: { punto_encuentro: 'Punto de encuentro', duracion: 'Duración' },
  extra: {},
}

type Guardada = {
  inicio: string | null; fin: string | null; detalles: unknown; incluye: string[]; precio_cents: number | null
  [k: string]: unknown
}

/** Pasa una reserva guardada a las claves planas del formulario. */
export function aValores(r: Guardada, tipo: TipoReserva): Record<string, string> {
  const a = separar(r.inicio), z = separar(r.fin)
  const d = (r.detalles ?? {}) as Record<string, unknown>
  const v: Record<string, string> = {
    inicio: a.fecha, inicio_hora: a.hora, fin: z.fecha, fin_hora: z.hora, incluye: r.incluye.join('\n'),
    precio: r.precio_cents == null ? '' : String(r.precio_cents / 100).replace('.', ','),
    sin_precio: r.sin_precio ? 'on' : '',
  }
  for (const k of ['titulo', 'estado', 'grupo', 'ciudad', 'proveedor', 'codigo', 'moneda', 'link', 'notas']) v[k] = String(r[k] ?? '')
  for (const [k, x] of Object.entries(d)) if (typeof x === 'string') v[k] = x
  const tramos = Array.isArray(d.tramos) ? (d.tramos as Tramo[]) : []
  const sentido = tipo === 'transporte' ? sentidoDe(tramos, d.ida_y_vuelta === true) : null
  if (sentido === 'lista') v.sentido = 'lista' // el formulario deja la lista de tramos
  if (sentido === 'ida' || sentido === 'ida_y_vuelta') Object.assign(v, valoresTramos(tramos, sentido === 'ida_y_vuelta'))
  else
    (d.tramos as Record<string, string>[] | undefined)?.forEach((t, i) => {
      for (const [k, x] of Object.entries(t)) v[`tramos.${i}.${k}`] = k === 'salida' || k === 'llegada' ? x.slice(0, 16) : x
    })
  return v
}
