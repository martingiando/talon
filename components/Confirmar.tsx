'use client'

import { useActionState, useId, useRef } from 'react'

type Estado = { ok: false; errores: Record<string, string> } | null

export function Confirmar({ titulo, texto, confirmar, accion, clase = 'btn' }: {
  titulo: string
  texto: string
  confirmar: string
  accion: () => Promise<Estado | void>
  clase?: string
}) {
  const id = useId()
  const dialogo = useRef<HTMLDialogElement>(null)
  const [estado, enviar, pendiente] = useActionState<Estado, FormData>(async () => {
    const r = (await accion()) ?? null
    if (!r) dialogo.current?.close()
    return r
  }, null)
  return (
    <>
      <button type="button" className={clase} onClick={() => dialogo.current?.showModal()}>{titulo}</button>
      <dialog ref={dialogo} className="sheet" aria-labelledby={id}>
        <form action={enviar} style={{ display: 'grid', gap: 16 }}>
          <p id={id}>{texto}</p>
          {estado && <p className="err" role="alert">{Object.values(estado.errores)[0]}</p>}
          <div className="actions">
            <button type="button" className="btn" onClick={() => dialogo.current?.close()}>Cancelar</button>
            <button className="btn solid" disabled={pendiente}>{confirmar}</button>
          </div>
        </form>
      </dialog>
    </>
  )
}
