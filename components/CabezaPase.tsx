import type { ReactNode } from 'react'

/** Arriba de la perforación del pase de entrada (/login y /nombre): marca, "Pase de entrada", titular y bajada. */
export function CabezaPase({ titulo, bajada }: { titulo: ReactNode; bajada: string }) {
  return (
    <header className="pase-cabeza">
      <div className="pase-marca">
        <span className="marca">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/talon-mark.svg" alt="" width={34} height={34} />
          Talón
        </span>
        <span className="pase-clase">Pase de entrada</span>
      </div>
      <h1>{titulo}</h1>
      <p>{bajada}</p>
    </header>
  )
}
