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
  useEffect(() => { setFallo(false); irse(9000); return quedarse }, [texto])

  return createPortal(
    <div className="toast" role="status" onMouseEnter={quedarse} onFocus={quedarse} onMouseLeave={() => irse(4000)} onBlur={() => irse(4000)}>
      <span>{fallo ? 'No pudimos deshacerlo. Probá de nuevo.' : texto}</span>
      {deshacer && <button type="button" onClick={async () => {
        // sin red la acción rechaza; onCerrar cierra solo este aviso: si deshacer puso otro (un error), ese queda
        try { await deshacer(); onCerrar() } catch { setFallo(true) }
      }}>Deshacer</button>}
    </div>,
    document.body,
  )
}
