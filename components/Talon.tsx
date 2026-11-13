import { formatMonto, type Saldo } from '@/lib/plata'

/** Talón de una compra. Estático por ahora: la animación es de la Task 11. */
export function Talon({ variante, saldo, moneda }: { variante: 'falta' | 'pagado'; saldo: Saldo; moneda: string }) {
  return (
    <div className={`stub${saldo.completo ? ' done' : ''}`}>
      {saldo.completo ? (
        <span className="lbl">Pago completo</span>
      ) : (
        <>
          <span className="lbl">{variante === 'falta' ? 'Falta' : 'Pagado'}</span>
          <b className="amt">{variante === 'falta' ? formatMonto(saldo.faltaCents, moneda) : `${saldo.pct}% · ${formatMonto(saldo.pagadoCents, moneda)}`}</b>
        </>
      )}
      <span className="holes" aria-hidden="true">
        {Array.from({ length: 10 }, (_, i) => <i key={i} className={i < saldo.decimos ? 'p' : undefined} />)}
      </span>
      {!saldo.completo && <span className="sm mute">de {formatMonto(saldo.totalCents, moneda)}</span>}
    </div>
  )
}
