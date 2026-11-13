'use client'

import Link from 'next/link'
import { useActionState, useState } from 'react'
import { Campo } from '@/components/Campo'
import { Filas } from '@/components/Filas'
import { filasN } from '@/lib/formulario'
import { formatNumero, MONEDAS, parseMonto } from '@/lib/plata'
import { CAMPOS_TIPO, MEDIOS, TIPOS } from '@/lib/reservas/tipos'
import type { TipoReserva } from '@/lib/supabase/filas'
import type { EstadoReservaForm } from './acciones'

const TIPOS_INCLUIBLES = Object.fromEntries(
  Object.entries(TIPOS).filter(([k]) => k !== 'paquete').map(([k, v]) => [k, v.etiqueta]),
)

const filasDe = (v: Record<string, string>, prefijo: string) => {
  const f = new FormData()
  for (const [k, x] of Object.entries(v)) f.set(k, x)
  return filasN(f, prefijo)
}

export function FormularioReserva({ accion, tipo, inicial, grupos, monedaViaje, incluida, incluidasExistentes, viajeId, boton, cancelar, editando, gastoId }: {
  accion: (prev: EstadoReservaForm, form: FormData) => Promise<EstadoReservaForm>
  tipo: TipoReserva
  inicial: Record<string, string>
  grupos: string[]
  monedaViaje: string
  incluida: boolean
  incluidasExistentes?: { id: string; titulo: string }[]
  viajeId: string
  boton: string
  cancelar: string
  editando?: boolean
  gastoId?: string
}) {
  const [version, setVersion] = useState(0)
  const [estado, enviar, pendiente] = useActionState(async (p: EstadoReservaForm, f: FormData) => {
    setVersion((n) => n + 1) // remonta las filas: el reset del form las dejaría con sus valores viejos
    return accion(p, f)
  }, null)
  const e = estado?.errores ?? {}
  const vals = { ...inicial, ...estado?.valores }
  const v = (k: string) => vals[k] ?? ''
  const fechas = TIPOS[tipo].fechas === 'fecha' ? 'date' : 'datetime-local'
  const c = (k: string, etiqueta: string, extra: { type?: string } = {}) =>
    <Campo key={k} etiqueta={etiqueta} name={k} defaultValue={v(k)} error={e[k]} {...extra} />
  return (
    <form action={enviar} style={{ display: 'grid', gap: 16 }}>
      {e.general && <p className="err" role="alert">{e.general}</p>}
      {tipo !== 'transporte' && c('titulo', 'Nombre')}
      {tipo === 'transporte' && (
        <>
          <label className="field">
            <span>Medio</span>
            <select name="medio" defaultValue={v('medio')}>
              <option value="">Elegí</option>
              {Object.entries(MEDIOS).map(([k, t]) => <option key={k} value={k}>{t}</option>)}
            </select>
            {e.medio && <small role="alert">{e.medio}</small>}
          </label>
          {c('titulo', 'Nombre (opcional: sale de los tramos)')}
        </>
      )}
      {!incluida && (
        <>
          {!editando && <fieldset className="field">
            <legend>Estado</legend>
            <div className="chips">
              <label className="chip"><input type="radio" name="estado" value="opcion" defaultChecked={v('estado') !== 'reservada'} /><span>Es una opción</span></label>
              <label className="chip"><input type="radio" name="estado" value="reservada" defaultChecked={v('estado') === 'reservada'} /><span>Ya está reservada</span></label>
            </div>
          </fieldset>}
          <div className="field">
            <Campo etiqueta="Grupo de opciones (opcional)" name="grupo" list="grupos" defaultValue={v('grupo')} error={e.grupo} />
            <datalist id="grupos">{grupos.map((g) => <option key={g} value={g} />)}</datalist>
            <small className="mute">Las opciones del mismo grupo compiten entre sí: al reservar una, las otras se descartan.</small>
          </div>
          {gastoId ? (
            <div className="field">
              <input type="hidden" name="precio" value={v('precio')} />
              <input type="hidden" name="moneda" value={v('moneda') || monedaViaje} />
              <span>Precio</span>
              <p>{v('precio') ? `${v('precio')} ${v('moneda') || monedaViaje}` : 'Sin precio'}</p>
              <Link className="tap" href={`/viajes/${viajeId}/pagos/gasto/${gastoId}`}>El monto vive en Pagos</Link>
            </div>
          ) : (
          <div className="pair">
            <Campo etiqueta="Precio" name="precio" inputMode="decimal" defaultValue={v('precio')} error={e.precio}
              onBlur={(ev) => { const n = parseMonto(ev.currentTarget.value); if (n !== null) ev.currentTarget.value = formatNumero(n) }} />
            <label className="field">
              <span>Moneda</span>
              <select name="moneda" defaultValue={v('moneda') || monedaViaje}>
                {MONEDAS.map((m) => <option key={m}>{m}</option>)}
              </select>
            </label>
          </div>
          )}
        </>
      )}
      {c('ciudad', 'Ciudad')}
      {c('proveedor', 'Proveedor')}
      {c('codigo', 'Código de reserva')}
      {tipo !== 'transporte' && (
        <div className="pair dos">
          {c('inicio', tipo === 'parque' ? 'Válida desde' : tipo === 'alquiler_auto' ? 'Retiro' : tipo === 'excursion' ? 'Encuentro' : 'Desde', { type: fechas })}
          {c('fin', tipo === 'parque' ? 'Válida hasta' : tipo === 'alquiler_auto' ? 'Devolución' : 'Hasta', { type: fechas })}
        </div>
      )}
      {tipo === 'transporte' && (
        <>
          <Filas key={`t${version}`} prefijo="tramos" agregar="Agregá otro tramo" errores={e}
            inicial={filasDe(vals, 'tramos')}
            campos={[
              { nombre: 'origen', etiqueta: 'Origen' }, { nombre: 'destino', etiqueta: 'Destino' },
              { nombre: 'salida', etiqueta: 'Sale', type: 'datetime-local' }, { nombre: 'llegada', etiqueta: 'Llega', type: 'datetime-local' },
              { nombre: 'numero', etiqueta: 'Número de vuelo o servicio' },
            ]} />
          {e.tramos && <small role="alert">{e.tramos}</small>}
        </>
      )}
      {Object.entries(CAMPOS_TIPO[tipo]).map(([k, et]) => c(k, et))}
      <label className="field">
        <span>Qué incluye (uno por línea)</span>
        <textarea name="incluye" rows={3} defaultValue={v('incluye')} />
      </label>
      {c('link', 'Link')}
      <label className="field">
        <span>Notas</span>
        <textarea name="notas" rows={3} defaultValue={v('notas')} />
      </label>
      {tipo === 'paquete' && (incluidasExistentes ? (
        <div style={{ display: 'grid', gap: 8 }}>
          <b>Incluye</b>
          {incluidasExistentes.map((i) => <Link key={i.id} href={`/viajes/${viajeId}/reservas/${i.id}/editar`}>{i.titulo}</Link>)}
        </div>
      ) : (
        <Filas key={`i${version}`} prefijo="incluidas" agregar="Agregá algo incluido" errores={e}
          inicial={filasDe(vals, 'incluidas')}
          campos={[
            { nombre: 'tipo', etiqueta: 'Tipo', opciones: TIPOS_INCLUIBLES },
            { nombre: 'titulo', etiqueta: 'Nombre' }, { nombre: 'ciudad', etiqueta: 'Ciudad' },
            { nombre: 'inicio', etiqueta: 'Desde', type: 'datetime-local' }, { nombre: 'fin', etiqueta: 'Hasta', type: 'datetime-local' },
          ]} />
      ))}
      <div className="form-actions">
        <button className="btn solid" disabled={pendiente}>{boton}</button>
        <Link className="btn" href={cancelar}>Cancelar</Link>
      </div>
    </form>
  )
}
