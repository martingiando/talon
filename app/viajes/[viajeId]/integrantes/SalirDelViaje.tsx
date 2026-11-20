'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { borrarGuardado } from '@/components/Guardado'
import { ElegirSucesor } from '@/components/ElegirSucesor'
import { avisoSinSubir, subirAntesDeSalir } from '@/lib/colaGastos'
import { armarSucesores, type AlIrme } from '@/lib/integrantes'
import { salirDelViaje } from './acciones'

/** Botón y hoja para irse del viaje: si organizás, elegís quién sigue; sube lo pendiente antes de salir. */
export function SalirDelViaje({ viajeId, usuarioId, al }: { viajeId: string; usuarioId: string; al: AlIrme }) {
  const id = useId()
  const dialogo = useRef<HTMLDialogElement>(null)
  const [elegidos, setElegidos] = useState<Record<string, string>>({})
  const [error, setError] = useState('')
  const [abierto, setAbierto] = useState(false) // cerrada, la hoja no suma los nombres a la página
  const [ocupado, setOcupado] = useState(false)
  const enCurso = useRef(false)

  useEffect(() => {
    const d = dialogo.current
    if (abierto && d && !d.open) d.showModal()
  }, [abierto])

  const salir = async () => {
    if (enCurso.current) return
    const s = armarSucesores([{ id: viajeId, nombre: 'el viaje', al }], elegidos)
    if (!s.ok) return setError('Elegí quién sigue organizando.')
    enCurso.current = true
    setOcupado(true)
    setError('')
    try {
      const quedan = (await subirAntesDeSalir(usuarioId)).filter((p) => p.viajeId === viajeId && p.error === null).length
      if (quedan) return setError(avisoSinSubir(quedan))
      const r = await salirDelViaje(viajeId, s.sucesores[viajeId] ?? null)
      if (r) return setError(Object.values(r.errores)[0])
      await borrarGuardado()
      location.assign('/')
      return // sigue ocupado hasta que cargue la home
    } catch {
      setError('No pudimos sacarte del viaje. Probá de nuevo.')
    }
    enCurso.current = false
    setOcupado(false)
  }

  return (
    <>
      <button type="button" className="linkbtn solo-red" onClick={() => setAbierto(true)}>Salí del viaje</button>
      <dialog ref={dialogo} className="sheet" aria-labelledby={id} onClose={() => setAbierto(false)}>
        {abierto && <div style={{ display: 'grid', gap: 16 }}>
          <p id={id}>Salí del viaje</p>
          {al.tipo === 'elegir' && (
            <ElegirSucesor nombre="Elegí quién sigue organizando" candidatos={al.candidatos}
              valor={elegidos[viajeId] ?? (al.candidatos.length === 1 ? al.candidatos[0].id : undefined)}
              onCambio={(c) => setElegidos({ [viajeId]: c })} />
          )}
          {al.tipo === 'pasa' && <p>{`Va a organizar ${al.a}.`}</p>}
          <p className="mute">Lo que cargaste y pagaste queda en el viaje, con tu nombre.</p>
          {error && <p className="err" role="alert">{error}</p>}
          <div className="actions">
            <button type="button" className="btn" onClick={() => dialogo.current?.close()}>Cancelar</button>
            <button type="button" className="btn solid solo-red" aria-busy={ocupado} onClick={() => void salir()}>Salí del viaje</button>
          </div>
        </div>}
      </dialog>
    </>
  )
}
