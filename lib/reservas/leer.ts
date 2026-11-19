import { filas, filasN, lineas, type ResultadoFormulario } from '@/lib/formulario'
import { esDudoso, MONEDAS, parseMonto } from '@/lib/plata'
import type { ReservaInsert, TipoReserva } from '@/lib/supabase/filas'
import { fueraDeOrden, juntar } from './fechahora'
import { CAMPOS_TIPO, MEDIOS, TIPOS } from './tipos'
import { leerTramosForm, nombreTransporte } from './transporte'

export type FilaReserva = Omit<ReservaInsert, 'viaje_id'>

const dt = (s: string, fecha: boolean) => (!s ? null : fecha ? `${s.slice(0, 10)}T00:00:00` : s.length === 16 ? `${s}:00` : s)

function leerLink(texto: string): { link: string | null; error?: string } {
  if (!texto) return { link: null }
  const malo = { link: null, error: 'Pegá un link que empiece con https://.' }
  if (/^[a-z][a-z0-9+.-]*:(?!\d)/i.test(texto) && !/^https?:/i.test(texto)) return malo
  const link = /^https?:\/\//i.test(texto) ? texto : `https://${texto}`
  try { new URL(link) } catch { return malo }
  return { link }
}

// shortcut: validación a mano en vez de zod; alcanza para estos campos, migrar si crece
export function leerReserva(
  tipo: TipoReserva,
  form: FormData,
  opciones: { monedaViaje: string; incluida?: boolean },
): ResultadoFormulario<FilaReserva & { incluidas?: FilaReserva[] }> {
  const t = (k: string) => String(form.get(k) ?? '').trim()
  const errores: Record<string, string> = {}
  const fecha = TIPOS[tipo].fechas === 'fecha'
  const detalles: Record<string, unknown> = {}
  let titulo = t('titulo')
  // fecha y hora vienen en campos separados (el transporte saca las suyas de los tramos)
  const separadas = !fecha && tipo !== 'transporte'
  const ts = (k: string) => dt(separadas ? juntar(t(k).slice(0, 10), t(`${k}_hora`)) : t(k), fecha)
  let inicio = ts('inicio')
  let fin = ts('fin')

  for (const k of Object.keys(CAMPOS_TIPO[tipo])) if (t(k)) detalles[k] = t(k)

  if (tipo === 'transporte') {
    const medio = t('medio')
    if (medio in MEDIOS) detalles.medio = medio
    else errores.medio = 'Elegí el medio.'
    if (form.has('sentido')) {
      const r = leerTramosForm(form)
      Object.assign(errores, r.errores)
      detalles.tramos = r.tramos
      if (r.idaYVuelta) detalles.ida_y_vuelta = true
      if (!titulo) titulo = nombreTransporte(r.tramos, r.idaYVuelta)
      inicio = dt(r.tramos[0].salida ?? '', false)
      const u = r.tramos.at(-1)!
      fin = dt(u.llegada || (r.idaYVuelta ? u.salida ?? '' : ''), false)
    } else if (!filas(form, 'tramos').length) errores.tramos = 'Agregá al menos un tramo.'
    else {
      const tramos = filas(form, 'tramos')
      detalles.tramos = tramos.map((x) => ({ ...x, salida: dt(x.salida ?? '', false) ?? '', llegada: dt(x.llegada ?? '', false) ?? '' }))
      const a = tramos[0], z = tramos[tramos.length - 1]
      if (!titulo) titulo = `${a.origen ?? ''} → ${z.destino ?? ''}`
      inicio = dt(a.salida ?? '', false)
      fin = dt(z.llegada ?? '', false) ?? fin
    }
  }
  if (!titulo) errores.titulo = 'Poné un nombre.'
  const ciudad = t('ciudad')
  if (tipo === 'alojamiento' && !ciudad) errores.ciudad = 'Poné la ciudad: con ella se arma el itinerario.'
  if (inicio && fin && fueraDeOrden(inicio, fin)) {
    errores.fin = 'Termina antes de empezar. Revisá las fechas.'
    // un transporte no tiene campo "fin": se marca en la vuelta (en solo ida ya lo marca la llegada de la ida)
    if (tipo === 'transporte' && t('sentido') === 'ida_y_vuelta') errores['vuelta.salida_fecha'] ??= 'La vuelta es antes que la ida. Revisá el día y la hora.'
  }

  const { link, error } = leerLink(t('link'))
  if (error) errores.link = error
  // los topes de la base: pegar un mail entero en las notas es lo más probable
  const largo = 'Es muy largo: hasta 2000 caracteres.'
  if (t('notas').length > 2000) errores.notas = largo
  if ((link ?? '').length > 2000) errores.link = largo

  let precio_cents: number | null = null
  let moneda: string | null = null
  const sin_precio = !opciones.incluida && !!form.get('sin_precio')
  const precio = opciones.incluida || sin_precio ? '' : t('precio')
  if (precio) {
    const n = parseMonto(precio)
    if (esDudoso(precio)) errores.precio = `¿Quisiste decir ${precio.replace(',', '.')}? Acá la coma separa los centavos.`
    else if (n === null) errores.precio = 'Escribí el monto con números, por ejemplo 1.545,60.'
    else if (n <= 0) errores.precio = 'Si no tiene costo, dejalo vacío.'
    else {
      precio_cents = n
      const m = t('moneda') || opciones.monedaViaje
      if ((MONEDAS as readonly string[]).includes(m)) moneda = m
      else errores.moneda = 'Elegí una moneda de la lista.'
    }
  }

  const incluidas: FilaReserva[] = []
  if (tipo === 'paquete') {
    filasN(form, 'incluidas').forEach(([i, x]) => {
      const tipoI = x.tipo as TipoReserva
      if (tipoI === 'paquete') { errores[`incluidas.${i}.tipo`] = 'Un paquete no puede ir dentro de otro.'; return }
      if (!(tipoI in TIPOS)) { errores[`incluidas.${i}.tipo`] = 'Elegí el tipo.'; return }
      const sub = new FormData()
      for (const [k, v] of Object.entries(x)) if (k !== 'tipo') sub.set(k, v)
      const r = leerReserva(tipoI, sub, { ...opciones, incluida: true })
      if (!r.ok) for (const [k, v] of Object.entries(r.errores)) errores[`incluidas.${i}.${k}`] = v
      else incluidas.push({ ...r.fila, tipo: tipoI })
    })
  }

  if (Object.keys(errores).length) return { ok: false, errores }
  return {
    ok: true,
    fila: {
      tipo, titulo, ciudad: ciudad || null, proveedor: t('proveedor') || null, codigo: t('codigo') || null,
      inicio, fin, precio_cents, moneda, sin_precio, incluye: lineas(t('incluye')), link, notas: t('notas') || null,
      detalles: detalles as FilaReserva['detalles'],
      ...(!opciones.incluida && { estado: t('estado') === 'reservada' ? 'reservada' as const : 'opcion' as const, grupo: t('grupo') || null }),
      ...(tipo === 'paquete' && { incluidas }),
    },
  }
}
