import type { ResultadoFormulario } from '@/lib/formulario'
import type { TipoReserva } from '@/lib/supabase/filas'

/** Las claves son las que lee la función `reservar` de la base. */
export type Cobro =
  | { forma: 'yo'; fecha_limite: string | null }
  | { forma: 'pagado'; fecha: string; pagado_por: string | null; pago_id: string }
  | { forma: 'programado'; fecha: string; pago_id: string }
  | { forma: 'alojamiento' }

export function leerCobro(form: FormData, tipo: TipoReserva, hoy: string): ResultadoFormulario<Cobro> {
  const t = (k: string) => String(form.get(k) ?? '').trim()
  const forma = t('cobro') || 'yo'
  // sin JS no hay id del cliente: se genera acá y no hay reintento idempotente
  const pago_id = t('cobro_pago_id') || crypto.randomUUID()
  const fecha = t('cobro_fecha')
  if (forma === 'pagado' || forma === 'programado') {
    if (!fecha) return { ok: false, errores: { cobro_fecha: 'Poné la fecha del pago.' } }
    if (forma === 'programado' && fecha <= hoy) {
      return { ok: false, errores: { cobro_fecha: 'La fecha del cobro tiene que ser después de hoy. Si ya se cobró, elegí "Ya está pago".' } }
    }
    return { ok: true, fila: forma === 'pagado' ? { forma, fecha, pagado_por: t('cobro_pagado_por') || null, pago_id } : { forma, fecha, pago_id } }
  }
  if (forma === 'alojamiento') {
    return tipo === 'alojamiento' ? { ok: true, fila: { forma } } : { ok: false, errores: { cobro: 'Solo un alojamiento se paga en el alojamiento.' } }
  }
  return { ok: true, fila: { forma: 'yo', fecha_limite: t('cobro_fecha_limite') || null } }
}
