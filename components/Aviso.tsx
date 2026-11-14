'use client'

import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

/** Cinta con "Deshacer". Se va a los 9s; no mientras el puntero o el foco estén encima, y a los 4s de salir. */
export function Aviso({ texto, deshacer, onCerrar }: { texto: string; deshacer?: () => Promise<void>; onCerrar: () => void }) {
  const reloj = useRef<ReturnType<typeof setTimeout>>(undefined)
  const cerrar = useRef(onCerrar)
  cerrar.current = onCerrar
  const irse = (ms: number) => { clearTimeout(reloj.current); reloj.current = setTimeout(() => cerrar.current(), ms) }
  const quedarse = () => clearTimeout(reloj.current)
  const [fallo, setFallo] = useState(false)
  const caja = useRef<HTMLDivElement>(null)
  const mensaje = useRef<HTMLSpanElement>(null)
  // con el foco adentro (el aviso nuevo de un Deshacer que falló) no se va: se iría con el foco.
  // Cada aviso trae su propio deshacer: dos con el mismo texto (dos planes al mismo día) arrancan su cuenta cada uno.
  useEffect(() => { setFallo(false); if (!caja.current?.contains(document.activeElement)) irse(9000); return quedarse }, [texto, deshacer])

  return createPortal(
    <div ref={caja} className="toast" role="status" onMouseEnter={quedarse} onFocus={quedarse} onMouseLeave={() => irse(4000)} onBlur={() => irse(4000)}>
      <span ref={mensaje} tabIndex={-1}>{fallo ? 'No pudimos deshacerlo. Probá de nuevo.' : texto}</span>
      {deshacer && <button type="button" onClick={async (e) => {
        const boton = e.currentTarget
        // sin red la acción rechaza; onCerrar cierra solo este aviso: si deshacer puso otro (un error), ese queda
        try { await deshacer() } catch { setFallo(true); return }
        // si deshacer dejó otro aviso (un error), el botón se va: el foco pasa al mensaje y no cae en <body>
        if (document.activeElement === boton) mensaje.current?.focus()
        onCerrar()
      }}>Deshacer</button>}
    </div>,
    document.body,
  )
}
