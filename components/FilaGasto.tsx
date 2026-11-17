import { diaCorto } from '@/lib/fechas'
import type { GastoVista } from '@/lib/gastosViaje'
import { montoJunto } from '@/lib/plata'

/** Un gasto del viaje en la lista: "Top Golf · USD 120,00 · Vos", con lo que falta si todavía no está en la base. */
export function FilaGasto({ g, onAbrir, puedeAbrir }: {
  g: { concepto: string; montoCents: number; moneda: string; quien: string; estado: GastoVista['estado']; error: string | null; ticket: boolean; dia?: string }
  onAbrir: (ev: React.MouseEvent<HTMLElement>) => void; puedeAbrir: boolean
}) {
  const contenido = (
    <>
      {g.dia && <>{diaCorto(g.dia)} · </>}<b>{g.concepto}</b> · {montoJunto(g.montoCents, g.moneda)} · {g.quien}
      {g.ticket && (
        <svg className="ico tk" viewBox="0 0 16 16" role="img" aria-label="con foto del ticket"><path d="M4 1.5h8v13l-2-1.2-2 1.2-2-1.2-2 1.2z" /><path d="M6 5h4M6 8h4" /></svg>
      )}
      {g.estado === 'pendiente' && <span className="sin">Se sube cuando abras Talón con señal</span>}
      {g.estado === 'error' && <span className="sin">No se pudo subir: {g.error}</span>}
    </>
  )
  return (
    <li className={g.estado === 'subido' ? undefined : `prog${g.estado === 'error' ? ' falla' : ''}`}>
      {puedeAbrir ? <button type="button" className="pay" onClick={onAbrir}>{contenido}</button> : <span className="pay">{contenido}</span>}
    </li>
  )
}
