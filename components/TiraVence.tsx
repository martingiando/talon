import { formatMonto } from '@/lib/plata'

export function TiraVence({ id, plazo, concepto, faltaCents, moneda }: {
  id: string; plazo: string; concepto: string; faltaCents: number; moneda: string
}) {
  return (
    <a className="due" href={`#${id}`}>
      <span className="lbl">{plazo}</span>
      <span><b>{concepto}</b> · faltan {formatMonto(faltaCents, moneda)}</span>
      <svg className="go" viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3l5 5-5 5" /></svg>
    </a>
  )
}
