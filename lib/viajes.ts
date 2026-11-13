import type { ResultadoFormulario } from './formulario'
import { MONEDAS } from './plata'

type FilaViaje = { nombre: string; destino: string; inicio: string; fin: string; moneda: string }

export function leerViaje(form: FormData): ResultadoFormulario<FilaViaje> {
  const t = (k: string) => String(form.get(k) ?? '').trim()
  const fila = { nombre: t('nombre'), destino: t('destino'), inicio: t('inicio'), fin: t('fin'), moneda: t('moneda') }
  const errores: Record<string, string> = {}
  if (!fila.nombre) errores.nombre = 'Poné un nombre.'
  if (!fila.destino) errores.destino = 'Poné el destino.'
  if (!fila.inicio) errores.inicio = 'Poné la fecha.'
  if (!fila.fin) errores.fin = 'Poné la fecha.'
  else if (fila.inicio && fila.fin < fila.inicio) errores.fin = 'El viaje no puede terminar antes de empezar.'
  if (!(MONEDAS as readonly string[]).includes(fila.moneda)) errores.moneda = 'Elegí una moneda de la lista.'
  return Object.keys(errores).length ? { ok: false, errores } : { ok: true, fila }
}

export function clasificarViajes<T extends { inicio: string; fin: string }>(viajes: T[], hoy: string) {
  const enCurso = viajes.filter((v) => v.inicio <= hoy && hoy <= v.fin)
  const proximos = viajes.filter((v) => v.inicio > hoy).sort((a, b) => a.inicio.localeCompare(b.inicio))
  const pasados = viajes.filter((v) => v.fin < hoy).sort((a, b) => b.fin.localeCompare(a.fin))
  return { enCurso, proximos, pasados }
}
