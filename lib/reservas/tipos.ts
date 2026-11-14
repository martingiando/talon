import type { TipoReserva } from '@/lib/supabase/filas'

export const TIPOS: Record<TipoReserva, { etiqueta: string; seccion: string; fechas: 'fecha' | 'fechahora' }> = {
  transporte: { etiqueta: 'Transporte', seccion: 'Transporte', fechas: 'fechahora' },
  alojamiento: { etiqueta: 'Alojamiento', seccion: 'Alojamiento', fechas: 'fechahora' },
  paquete: { etiqueta: 'Paquete', seccion: 'Paquetes', fechas: 'fechahora' },
  alquiler_auto: { etiqueta: 'Alquiler de auto', seccion: 'Alquiler de auto', fechas: 'fechahora' },
  parque: { etiqueta: 'Entradas a parque', seccion: 'Parques', fechas: 'fecha' },
  excursion: { etiqueta: 'Excursión', seccion: 'Excursiones', fechas: 'fechahora' },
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
}

type Guardada = {
  inicio: string | null; fin: string | null; detalles: unknown; incluye: string[]; precio_cents: number | null
  [k: string]: unknown
}

/** Pasa una reserva guardada a las claves planas del formulario. */
export function aValores(r: Guardada, tipo: TipoReserva): Record<string, string> {
  const corte = TIPOS[tipo].fechas === 'fecha' ? 10 : 16
  const d = (r.detalles ?? {}) as Record<string, unknown>
  const v: Record<string, string> = {
    inicio: r.inicio?.slice(0, corte) ?? '', fin: r.fin?.slice(0, corte) ?? '', incluye: r.incluye.join('\n'),
    precio: r.precio_cents == null ? '' : String(r.precio_cents / 100).replace('.', ','),
  }
  for (const k of ['titulo', 'estado', 'grupo', 'ciudad', 'proveedor', 'codigo', 'moneda', 'link', 'notas']) v[k] = String(r[k] ?? '')
  for (const [k, x] of Object.entries(d)) if (typeof x === 'string') v[k] = x
  if (Array.isArray(d.tramos))
    (d.tramos as Record<string, string>[]).forEach((t, i) => {
      for (const [k, x] of Object.entries(t)) v[`tramos.${i}.${k}`] = k === 'salida' || k === 'llegada' ? x.slice(0, 16) : x
    })
  return v
}
