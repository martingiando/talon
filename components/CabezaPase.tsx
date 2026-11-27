import type { ReactNode } from 'react'

/** Arriba de la perforación del pase de entrada (/login, /nombre y el cierre de la portada, que ya tiene su h1): marca, "Pase de entrada", titular y bajada. */
export function CabezaPase({ titulo, bajada, como: H = 'h1' }: { titulo: ReactNode; bajada: string; como?: 'h1' | 'h2' }) {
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
      <H>{titulo}</H>
      <p>{bajada}</p>
    </header>
  )
}
