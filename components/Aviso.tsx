'use client'

import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'

/** Cinta con "Deshacer". Se va a los 9s; no mientras el puntero o el foco estén encima, y a los 4s de salir. */
export function Aviso({ texto, deshacer, onCerrar }: { texto: string; deshacer?: () => Promise<void>; onCerrar: () => void }) {
  const reloj = useRef<ReturnType<typeof setTimeout>>(undefined)
  const cerrar = useRef(onCerrar)
  cerrar.current = onCerrar
  const irse = (ms: number) => { clearTimeout(reloj.current); reloj.current = setTimeout(() => cerrar.current(), ms) }
  const quedarse = () => clearTimeout(reloj.current)
  useEffect(() => { irse(9000); return quedarse }, [texto])

  return createPortal(
    <div className="toast" role="status" onMouseEnter={quedarse} onFocus={quedarse} onMouseLeave={() => irse(4000)} onBlur={() => irse(4000)}>
      <span>{texto}</span>
      {deshacer && <button type="button" onClick={async () => { await deshacer(); onCerrar() }}>Deshacer</button>}
    </div>,
    document.body,
  )
}
