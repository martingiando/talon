'use client'

import { useLayoutEffect, useRef } from 'react'
import { useRecien } from '@/components/Recien'
import { formatMonto, type Saldo } from '@/lib/plata'

const quieto = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Cuenta de `de` a `a` en 700ms con expo-out. Devuelve cómo cancelar (deja el valor final). */
function contar(el: HTMLElement | null, de: number, a: number, f: (v: number) => string): () => void {
  if (!el || de === a) return () => {}
  const t0 = performance.now()
  let cuadro = requestAnimationFrame(function paso(t) {
    const p = Math.max(0, Math.min(1, (t - t0) / 700))
    el.textContent = f(p === 1 ? a : de + (a - de) * (1 - Math.pow(2, -10 * p)))
    if (p < 1) cuadro = requestAnimationFrame(paso)
  })
  return () => { cancelAnimationFrame(cuadro); el.textContent = f(a) }
}

/** Talón de una compra (`falta`, con `gastoId`) o del total de una moneda (`pagado`). Si es el recién cambiado, cuenta y perfora. */
export function Talon({ variante, saldo, moneda, gastoId }: { variante: 'falta' | 'pagado'; saldo: Saldo; moneda: string; gastoId?: string }) {
  const { recien } = useRecien()
  const fresco = !!recien && recien.moneda === moneda && (variante === 'pagado' || recien.gastoId === gastoId)
  const falta = useRef<HTMLElement>(null)
  const pct = useRef<HTMLElement>(null)
  const pagado = useRef<HTMLElement>(null)
  const agujeros = useRef<HTMLSpanElement>(null)
  const antes = useRef<Saldo | null>(null)

  useLayoutEffect(() => {
    const ant = antes.current
    antes.current = saldo
    if (!ant || !fresco || quieto()) return
    const plata = (v: number) => formatMonto(Math.round(v), moneda)
    const cancelar = [
      contar(falta.current, ant.faltaCents, saldo.faltaCents, plata),
      contar(pct.current, ant.pct, saldo.pct, (v) => `${Math.round(v)}%`),
      contar(pagado.current, ant.pagadoCents, saldo.pagadoCents, plata),
    ]
    ;[...(agujeros.current?.children ?? [])].forEach((h, k) => {
      if (k < ant.decimos || k >= saldo.decimos) return
      ;(h as HTMLElement).style.setProperty('--d', `${(k - ant.decimos) * 90}ms`)
      h.classList.add('punch')
    })
    return () => cancelar.forEach((c) => c())
  }, [saldo.faltaCents, saldo.pagadoCents, saldo.pct, saldo.decimos, fresco]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className={`stub${saldo.completo ? ' done' : ''}${fresco ? ' fresh' : ''}`}>
      {saldo.completo ? (
        <span className="lbl">Pago completo</span>
      ) : (
        <>
          <span className="lbl">{variante === 'falta' ? 'Falta' : 'Pagado'}</span>
          {variante === 'falta'
            ? <b className="amt" ref={falta}>{formatMonto(saldo.faltaCents, moneda)}</b>
            : <b className="amt"><span ref={pct}>{`${saldo.pct}%`}</span>{' '}<span ref={pagado}>{formatMonto(saldo.pagadoCents, moneda)}</span></b>}
        </>
      )}
      <span className="holes" aria-hidden="true" ref={agujeros}>
        {Array.from({ length: 10 }, (_, i) => <i key={i} className={i < saldo.decimos ? 'p' : undefined} />)}
      </span>
      {/* "Falta X de X" sin pagos repite el monto: el "de" va cuando ya se pagó algo */}
      {!saldo.completo && !(variante === 'falta' && saldo.faltaCents === saldo.totalCents) && <span className="sm mute">de {formatMonto(saldo.totalCents, moneda)}</span>}
    </div>
  )
}
