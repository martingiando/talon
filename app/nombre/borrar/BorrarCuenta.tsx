'use client'

import Link from 'next/link'
import { useRef, useState } from 'react'
import { borrarGuardado } from '@/components/Guardado'
import { ElegirSucesor } from '@/components/ElegirSucesor'
import { avisoSinSubir, borrarPendientesDe, subirAntesDeSalir } from '@/lib/colaGastos'
import { armarSucesores, type AlIrme } from '@/lib/integrantes'
import { borrarMiCuenta } from './acciones'

type Viaje = { id: string; nombre: string; al: AlIrme }

/** Confirma el borrado: muestra qué pasa con cada viaje, sube lo pendiente y borra la cuenta. */
export function BorrarCuenta({ viajes, usuarioId }: { viajes: Viaje[]; usuarioId: string }) {
  const [elegidos, setElegidos] = useState<Record<string, string>>({})
  const [error, setError] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const enCurso = useRef(false)

  const de = <T extends AlIrme['tipo']>(tipo: T) => viajes.flatMap((v) => (v.al.tipo === tipo ? [{ ...v, al: v.al as Extract<AlIrme, { tipo: T }> }] : []))
  const solos = de('se-borra')
  const elegir = de('elegir')
  const pasan = de('pasa')
  const teVas = de('te-vas')

  const borrar = async () => {
    if (enCurso.current) return
    const s = armarSucesores(viajes, elegidos)
    if (!s.ok) return setError(`Elegí quién sigue organizando ${s.falta}.`)
    enCurso.current = true
    setOcupado(true)
    setError('')
    try {
      const quedan = (await subirAntesDeSalir(usuarioId)).filter((p) => p.error === null).length
      if (quedan) {
        return setError(avisoSinSubir(quedan))
      }
      const r = await borrarMiCuenta(elegidos, viajes.map((v) => ({ id: v.id, tipo: v.al.tipo })))
      if (r) return setError(r.error)
      // la cuenta ya no existe: si la limpieza local falla, igual se sale
      try { await borrarPendientesDe(usuarioId); await borrarGuardado() } catch {}
      location.assign('/login')
      return // sigue ocupado hasta que cargue /login
    } catch {
      setError('No pudimos borrar tu cuenta. Probá de nuevo.')
    }
    enCurso.current = false
    setOcupado(false)
  }

  return (
    <div className="pasos">
      {solos.length > 0 && (
        <section className="paso"><h2><b>Se borran, porque estás solo</b></h2>
          <ul>{solos.map((v) => <li key={v.id}>{v.nombre}</li>)}</ul></section>
      )}
      {elegir.length > 0 && (
        <section className="paso"><h2><b>Elegí quién sigue organizando</b></h2>
          {elegir.map((v) => (
            <ElegirSucesor key={v.id} nombre={v.nombre} candidatos={v.al.candidatos}
              valor={elegidos[v.id] ?? (v.al.candidatos.length === 1 ? v.al.candidatos[0].id : undefined)}
              onCambio={(id) => setElegidos((e) => ({ ...e, [v.id]: id }))} />
          ))}</section>
      )}
      {pasan.length > 0 && (
        <section className="paso"><h2><b>Pasan a quien se sumó primero</b></h2>
          <ul>{pasan.map((v) => <li key={v.id}>{`${v.nombre}: ahora organiza ${v.al.a}`}</li>)}</ul></section>
      )}
      {teVas.length > 0 && (
        <section className="paso"><h2><b>Te vas</b></h2>
          <ul>{teVas.map((v) => <li key={v.id}>{v.al.organiza ? `${v.nombre}, que organiza ${v.al.organiza}` : v.nombre}</li>)}</ul></section>
      )}
      {elegir.length + pasan.length + teVas.length > 0 && <p className="mute">Lo que pagaste queda en cada viaje, con tu nombre.</p>}
      {error && <p className="err" role="alert">{error}</p>}
      <div className="actions">
        <button type="button" className="btn solid solo-red" aria-busy={ocupado} onClick={() => void borrar()}>Borrar mi cuenta</button>
        <Link className="linkbtn" href="/nombre">Cancelar</Link>
      </div>
    </div>
  )
}
