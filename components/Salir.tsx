'use client'

import { useId, useRef, useState } from 'react'
import { borrarPendientesDe, conCandado, leerPendientes, subirPendientes } from '@/lib/colaGastos'
import { borrarGuardado } from './Guardado'

/** "Salí de tu cuenta": antes de cerrar la sesión sube lo pendiente, avisa si queda algo y borra lo guardado en el teléfono. */
export function Salir() {
  const id = useId()
  const form = useRef<HTMLFormElement>(null)
  const boton = useRef<HTMLButtonElement>(null)
  const dialogo = useRef<HTMLDialogElement>(null)
  const ocupado = useRef(false)
  const [usuario, setUsuario] = useState('')
  const [n, setN] = useState(0)
  const [buscando, setBuscando] = useState(false)

  const salir = async (borrar?: string) => {
    if (borrar) await borrarPendientesDe(borrar)
    await borrarGuardado()
    form.current?.submit()
  }

  return (
    <>
      <form
        ref={form}
        action="/salir"
        method="post"
        className="solo-red salir"
        onSubmit={async (e) => {
          e.preventDefault()
          if (ocupado.current) return
          ocupado.current = true
          setBuscando(true)
          let uid = ''
          let pendientes = 0
          try {
            const { crearClienteNavegador } = await import('@/lib/supabase/client')
            const { data } = await crearClienteNavegador().auth.getSession()
            uid = data.session?.user.id ?? ''
            if (uid) {
              // primero espera la vuelta que ya esté en marcha (subirPendientes no espera: la saltea); con mala señal no espera más de 5 s; si falla, igual se cuentan los que quedan
              const subir = async () => { await conCandado(async () => {}); return subirPendientes(uid) }
              await Promise.race([subir().catch(() => false), new Promise((ok) => setTimeout(ok, 5000, false))])
              pendientes = (await leerPendientes()).filter((p) => p.usuarioId === uid && p.subidoEn === null).length
            }
          } catch {}
          if (!pendientes) return void (await salir())
          setUsuario(uid)
          setN(pendientes)
          ocupado.current = false
          setBuscando(false)
          dialogo.current?.showModal()
        }}
      >
        <button ref={boton} className="linkbtn" aria-busy={buscando}>Salí de tu cuenta</button>
      </form>
      <dialog ref={dialogo} className="sheet" aria-labelledby={id} onClose={() => boton.current?.focus()}>
        <div style={{ display: 'grid', gap: 16 }}>
          <p id={id}>{n === 1 ? 'Tenés 1 gasto que todavía no se subió. Si salís, se pierde.' : `Tenés ${n} gastos que todavía no se subieron. Si salís, se pierden.`}</p>
          <div className="actions">
            <button type="button" className="btn" onClick={() => dialogo.current?.close()}>Cancelar</button>
            <button type="button" className="btn solid" onClick={() => void salir(usuario)}>Salí igual</button>
          </div>
        </div>
      </dialog>
    </>
  )
}
