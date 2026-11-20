'use client'

import Link from 'next/link'
import { useActionState, useState } from 'react'
import { Campo } from '@/components/Campo'
import { CampoRango } from '@/components/Fecha'
import { Filas } from '@/components/Filas'
import { CampoHora } from '@/components/Hora'
import { filasN } from '@/lib/formulario'
import { formatNumero, MONEDAS, parseMonto } from '@/lib/plata'
import { CamposCobro } from './CamposCobro'
import { CamposTransporte } from './CamposTransporte'
import { PartesPaquete } from './PartesPaquete'
import { CAMPOS_TIPO, ETIQUETAS_FECHAS, HORAS, MEDIOS } from '@/lib/reservas/tipos'
import type { TipoReserva } from '@/lib/supabase/filas'
import type { EstadoReservaForm } from './acciones'
import type { Quien } from '@/lib/integrantes'

const filasDe = (v: Record<string, string>, prefijo: string) => {
  const f = new FormData()
  for (const [k, x] of Object.entries(v)) f.set(k, x)
  return filasN(f, prefijo)
}

export function FormularioReserva({ accion, tipo, inicial, grupos, monedaViaje, incluida, incluidasExistentes, viajeId, viaje, boton, cancelar, editando, gastoId, integrantes, hoy }: {
  accion: (prev: EstadoReservaForm, form: FormData) => Promise<EstadoReservaForm>
  tipo: TipoReserva
  inicial: Record<string, string>
  grupos: string[]
  monedaViaje: string
  incluida: boolean
  incluidasExistentes?: { id: string; titulo: string }[]
  viajeId: string
  viaje: { inicio: string; fin: string }
  boton: string
  cancelar: string
  editando?: boolean
  gastoId?: string
  integrantes: Quien[]
  hoy: string
}) {
  const [version, setVersion] = useState(0)
  // "Cómo se paga" depende de lo que se está tecleando: estado, precio y la casilla
  const [reservada, setReservada] = useState(inicial.estado ? inicial.estado === 'reservada' : true)
  const [precio, setPrecio] = useState(inicial.precio ?? '')
  const [sinPrecio, setSinPrecio] = useState(!!inicial.sin_precio)
  const [estado, enviar, pendiente] = useActionState(async (p: EstadoReservaForm, f: FormData) => {
    setVersion((n) => n + 1) // remonta las filas: el reset del form las dejaría con sus valores viejos
    return accion(p, f)
  }, null)
  const e = estado?.errores ?? {}
  const vals = { ...inicial, ...estado?.valores }
  const v = (k: string) => vals[k] ?? ''
  const lista = vals.sentido === 'lista' // una conexión o más de dos tramos: se edita como lista, para no perder ninguno
  const abierto = [...Object.keys(CAMPOS_TIPO[tipo]), 'incluye', 'link', 'notas'].some((k) => v(k))
  const c = (k: string, etiqueta: string, extra: { type?: string } = {}) =>
    <Campo key={k} etiqueta={etiqueta} name={k} defaultValue={v(k)} error={e[k]} {...extra} />
  return (
    <form action={enviar} className="form-grupos">
      {e.general && <p className="err" role="alert">{e.general}</p>}
      <fieldset className="grupo">
        <legend>Lo básico</legend>
        {tipo !== 'transporte' && c('titulo', 'Nombre')}
        {tipo === 'transporte' && (
          <>
            <label className="field">
              <span>Medio</span>
              <select key={`me${version}`} name="medio" defaultValue={v('medio')}>
                <option value="">Elegí</option>
                {Object.entries(MEDIOS).map(([k, t]) => <option key={k} value={k}>{t}</option>)}
              </select>
              {e.medio && <small role="alert">{e.medio}</small>}
            </label>
            <div className="field">
              <Campo etiqueta="Nombre (opcional)" name="titulo" defaultValue={v('titulo')} error={e.titulo} aria-describedby="nombre-ayuda" />
              <small id="nombre-ayuda" className="mute sm">Si lo dejás vacío, se arma con el recorrido: Buenos Aires → Miami.</small>
            </div>
          </>
        )}
        {!incluida && !editando && <fieldset className="field">
          <legend>Estado</legend>
          <div className="chips">
            <label className="chip"><input type="radio" name="estado" value="opcion" defaultChecked={v('estado') === 'opcion'} onChange={() => setReservada(false)} /><span>Es una opción</span></label>
            <label className="chip"><input type="radio" name="estado" value="reservada" defaultChecked={v('estado') !== 'opcion'} onChange={() => setReservada(true)} /><span>Ya está reservada</span></label>
          </div>
        </fieldset>}
        {/* el grupo es cosa de opciones: en una reservada no se muestra, pero se manda igual para no borrarlo */}
        {!incluida && (reservada ? <input type="hidden" name="grupo" value={v('grupo')} /> : (
          <div className="field">
            <Campo etiqueta="Grupo de opciones (opcional)" name="grupo" list="grupos" defaultValue={v('grupo')} error={e.grupo} />
            <datalist id="grupos">{grupos.map((g) => <option key={g} value={g} />)}</datalist>
            <small className="mute">Las opciones del mismo grupo compiten entre sí: cuando marques una como reservada, las otras pasan a descartadas.</small>
          </div>
        ))}
        <div className="fila3">
          {c('ciudad', 'Ciudad')}
          {c('proveedor', tipo === 'transporte' ? 'Empresa' : 'Proveedor')}
          {c('codigo', 'Código de reserva')}
        </div>
      </fieldset>
      <fieldset className="grupo">
        <legend>Cuándo</legend>
        {tipo !== 'transporte' && (
          <>
            <CampoRango key={`r${version}`} viaje={viaje} defaultValues={[v('inicio'), v('fin')]} errores={[e.inicio, e.fin]}
              names={['inicio', 'fin']} etiquetas={ETIQUETAS_FECHAS[tipo]} />
            {HORAS[tipo] && (
              <div className="pair dos">
                <CampoHora key={`hi${version}`} etiqueta={HORAS[tipo][0]} name="inicio_hora" defaultValue={v('inicio_hora')} />
                <CampoHora key={`hf${version}`} etiqueta={HORAS[tipo][1]} name="fin_hora" defaultValue={v('fin_hora')} />
              </div>
            )}
          </>
        )}
        {tipo === 'transporte' && !lista && <CamposTransporte key={`c${version}`} valores={vals} errores={e} viaje={viaje} />}
        {tipo === 'transporte' && lista && (
          <>
            <Filas key={`t${version}`} prefijo="tramos" agregar="Agregá otro tramo" quitar="el tramo" errores={e} viaje={viaje}
              inicial={filasDe(vals, 'tramos')}
              campos={[
                { nombre: 'origen', etiqueta: 'Origen' }, { nombre: 'destino', etiqueta: 'Destino' },
                { nombre: 'salida', etiqueta: 'Sale', rango: { nombre: 'llegada', etiqueta: 'Llega' }, conHora: true },
                { nombre: 'numero', etiqueta: 'Número de vuelo o servicio' },
              ]} />
            {e.tramos && <small role="alert">{e.tramos}</small>}
            {e.fin && <small role="alert">{e.fin}</small>}
          </>
        )}
      </fieldset>
      {!incluida && (
        <fieldset className="grupo">
          <legend>Plata</legend>
          {gastoId ? (
            <div className="field">
              <input type="hidden" name="precio" value={v('precio')} />
              <input type="hidden" name="moneda" value={v('moneda') || monedaViaje} />
              <span>Precio</span>
              <p>{v('precio') ? `${v('precio')} ${v('moneda') || monedaViaje}` : 'Sin precio'}</p>
              <Link className="tap" href={`/viajes/${viajeId}/pagos/gasto/${gastoId}`}>El monto vive en Pagos</Link>
            </div>
          ) : (
            <>
              {/* controlada: el reset del form la vuelve a como se montó; con la key se remonta con lo que dice sinPrecio */}
              <label className="check"><input key={`sp${version}`} type="checkbox" name="sin_precio" checked={sinPrecio} onChange={(ev) => setSinPrecio(ev.target.checked)} /> Todavía no tiene precio</label>
              {!sinPrecio && (
                <div className="pair">
                  <Campo etiqueta="Precio" name="precio" inputMode="decimal" defaultValue={v('precio')} error={e.precio}
                    onChange={(ev) => setPrecio(ev.currentTarget.value)}
                    onBlur={(ev) => { const n = parseMonto(ev.currentTarget.value); if (n !== null) ev.currentTarget.value = formatNumero(n) }} />
                  <label className="field">
                    <span>Moneda</span>
                    <select key={`mo${version}`} name="moneda" defaultValue={v('moneda') || monedaViaje}>
                      {MONEDAS.map((m) => <option key={m}>{m}</option>)}
                    </select>
                  </label>
                </div>
              )}
              {reservada && !(editando && inicial.precio) && !sinPrecio && (parseMonto(precio) ?? 0) > 0 && <CamposCobro key={`co${version}`} tipo={tipo} integrantes={integrantes} hoy={hoy} valores={vals} errores={e} />}
            </>
          )}
        </fieldset>
      )}
      <fieldset className="grupo">
        <legend>Detalles</legend>
        <details open={abierto}>
          <summary>Más datos (opcional)</summary>
          <div className="grupo">
            {Object.entries(CAMPOS_TIPO[tipo]).map(([k, et]) => c(k, et))}
            <label className="field">
              <span>{tipo === 'paquete' ? 'Qué más incluye (uno por línea)' : 'Qué incluye (uno por línea)'}</span>
              <textarea name="incluye" rows={3} defaultValue={v('incluye')} />
            </label>
            {c('link', 'Link')}
            <label className="field">
              <span>Notas</span>
              <textarea name="notas" rows={3} defaultValue={v('notas')} aria-invalid={e.notas ? true : undefined} />
              {e.notas && <small role="alert">{e.notas}</small>}
            </label>
          </div>
        </details>
      </fieldset>
      {tipo === 'paquete' && (
      <fieldset className="grupo">
        <legend>Qué incluye</legend>
      {incluidasExistentes ? (
        <div style={{ display: 'grid', gap: 8 }}>
          {incluidasExistentes.map((i) => <Link key={i.id} href={`/viajes/${viajeId}/reservas/${i.id}/editar`}>{i.titulo}</Link>)}
        </div>
      ) : (
        <PartesPaquete key={`i${version}`} inicial={filasDe(vals, 'incluidas')} errores={e} viaje={viaje} />
      )}
      </fieldset>
      )}
      <div className="form-actions">
        <button className="btn solid" disabled={pendiente}>{boton}</button>
        <Link className="btn" href={cancelar}>Cancelar</Link>
      </div>
    </form>
  )
}
