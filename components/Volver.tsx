import Link from 'next/link'

/** Vuelve siempre al padre lógico de la pantalla, nunca a history.back(): el link puede abrirse sin historial. */
export function Volver({ href, texto }: { href: string; texto: string }) {
  return (
    <Link className="volver" href={href}>
      <span aria-hidden="true">‹</span>
      {texto}
    </Link>
  )
}
