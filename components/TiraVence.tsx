import Link from 'next/link'
import { formatMonto } from '@/lib/plata'

export function TiraVence({ href, plazo, concepto, faltaCents, moneda }: {
  href: string; plazo: string; concepto: string; faltaCents: number; moneda: string
}) {
  return (
    <Link className="due" href={href}>
      <span className="lbl">{plazo}</span>
      <span><b>{concepto}</b> · faltan {formatMonto(faltaCents, moneda).replace(' ', '\u00a0')}</span>
      <svg className="go" viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3l5 5-5 5" /></svg>
    </Link>
  )
}
