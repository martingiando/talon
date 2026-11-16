'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useActionState, useState, useTransition } from 'react'
import { SubirArchivo } from '@/components/SubirArchivo'
import { Campo } from '@/components/Campo'
import { CampoRango } from '@/components/Fecha'
import { MONEDAS } from '@/lib/plata'
import { ponerPortada, quitarPortada, type EstadoViaje } from './acciones'

type Valores = { nombre: string; destino: string; inicio: string; fin: string; moneda: string }

export function FormularioViaje({ accion, inicial, boton, cancelar, portada }: {
  accion: (prev: EstadoViaje, form: FormData) => Promise<EstadoViaje>
  inicial?: Valores
  boton: string
  cancelar: string
  portada?: { viajeId: string; url: string | null }
}) {
  const [version, setVersion] = useState(0)
  const [estado, enviar, pendiente] = useActionState(async (p: EstadoViaje, f: FormData) => {
    setVersion((n) => n + 1) // remonta las fechas con lo que devuelva el servidor
    return accion(p, f)
  }, null)
  const router = useRouter()
  const [quitando, quitar] = useTransition()
  const [errorPortada, setErrorPortada] = useState<string | null>(null)
  const e = estado?.errores ?? {}
  const v = (k: keyof Valores) => estado?.valores?.[k] ?? inicial?.[k] ?? (k === 'moneda' ? 'USD' : '')
  return (
    <form action={enviar} style={{ display: 'grid', gap: 16 }}>
      {e.general && <p className="err" role="alert">{e.general}</p>}
      <Campo etiqueta="Nombre" name="nombre" defaultValue={v('nombre')} error={e.nombre} />
      <Campo etiqueta="Destino" name="destino" defaultValue={v('destino')} error={e.destino} />
      <CampoRango key={version} etiquetas={['Desde', 'Hasta']} names={['inicio', 'fin']} defaultValues={[v('inicio'), v('fin')]} errores={[e.inicio, e.fin]} />
      <label className="field">
        <span>Moneda</span>
        <select key={version} name="moneda" defaultValue={v('moneda')}>
          {MONEDAS.map((m) => <option key={m}>{m}</option>)}
        </select>
        {e.moneda && <small role="alert">{e.moneda}</small>}
      </label>
      {portada && (
        <div className="field" style={{ gap: 8 }}>
          <span>Portada (opcional)</span>
          {portada.url && <img className="portada-vista" src={portada.url} alt="Portada del viaje" />}
          <SubirArchivo tipo="portada" viajeId={portada.viajeId} etiqueta="Subí una portada" accept="image/png,image/jpeg,image/webp"
            alSubir={(d) => ponerPortada(portada.viajeId, d.ruta)} />
          {portada.url && (
            <button type="button" className="btn" disabled={quitando}
              onClick={() => quitar(async () => { const r = await quitarPortada(portada.viajeId); setErrorPortada(r.error ?? null); router.refresh() })}>Quitá la portada</button>
          )}
          {errorPortada && <small className="err" role="alert">{errorPortada}</small>}
        </div>
      )}
      <div className="form-actions">
        <button className="btn solid" disabled={pendiente}>{boton}</button>
        <Link className="btn" href={cancelar}>Cancelar</Link>
      </div>
    </form>
  )
}
