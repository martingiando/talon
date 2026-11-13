import Link from 'next/link'
import { Talon } from '@/components/Talon'
import { TiraVence } from '@/components/TiraVence'
import { fechaCorta, fechaLarga, hoyISO, rangoCorto } from '@/lib/fechas'
import { armarPagos, CATEGORIAS } from '@/lib/pagos/armar'
import { formatMonto } from '@/lib/plata'
import { crearClienteServidor, usuarioActual } from '@/lib/supabase/server'

const ROTULO: Record<string, string> = { USD: 'En dólares', ARS: 'En pesos', EUR: 'En euros' }

export default async function Pagos({ params }: { params: Promise<{ viajeId: string }> }) {
  const { viajeId } = await params
  const supabase = await crearClienteServidor()
  const [user, { data: viaje }, { data: gastos }, { data: reservas }, { data: integrantes }] = await Promise.all([
    usuarioActual(),
    supabase.from('viajes').select('moneda').eq('id', viajeId).maybeSingle(),
    supabase.from('gastos').select('*, pagos(*)').eq('viaje_id', viajeId),
    supabase.from('reservas').select('*').eq('viaje_id', viajeId),
    supabase.from('integrantes').select('*').eq('viaje_id', viajeId),
  ])
  const yo = (integrantes ?? []).find((i) => i.usuario_id === user?.id)?.id ?? ''
  const { totales, compras, vencen, sinCosto } = armarPagos({
    gastos: gastos ?? [], reservas: reservas ?? [], integrantes: integrantes ?? [],
    yo, hoy: hoyISO(), monedaViaje: viaje?.moneda ?? 'USD',
  })
  const nuevo = `/viajes/${viajeId}/pagos/gasto/nuevo`

  return (
    <div style={{ paddingTop: 16 }}>
      {vencen.map((c) => (
        <TiraVence key={c.id} id={c.id} plazo={c.plazo} concepto={c.concepto} faltaCents={c.faltaCents} moneda={c.moneda} />
      ))}
      <div className="sec"><h2>Total cargado</h2>{totales.length === 1 && <span className="lbl">{ROTULO[totales[0].moneda] ?? totales[0].moneda}</span>}</div>
      <div className="top2">
        <div className="side">
          {!totales.length && <p className="mute">Todavía no hay gastos. Cuando reserven algo con precio, aparece acá.</p>}
          {totales.map((t, i) => (
            <section key={t.moneda} className="pass owed" aria-label={`Total en ${t.moneda}`}>
              <div className="main">
                <p className="say">Falta pagar <span className="hero">{formatMonto(t.faltaCents, t.moneda)}</span> de {formatMonto(t.totalCents, t.moneda)}.</p>
                <p className="mute sm">
                  Ya pagaron {formatMonto(t.pagadoCents, t.moneda)}.
                  {i === 0 && sinCosto.length > 0 && ` No incluye ${sinCosto.length === 1 ? 'la reserva que todavía no tiene' : `las ${sinCosto.length} reservas que todavía no tienen`} costo cargado.`}
                </p>
              </div>
              <Talon variante="pagado" saldo={t} moneda={t.moneda} />
            </section>
          ))}
        </div>
        <div className="side">
          {sinCosto.length > 0 && (
            <details className="nocost">
              <summary>Sin costo cargado ({sinCosto.length})</summary>
              <ul>
                {sinCosto.map((r) => (
                  <li key={r.id}>
                    <span><b>{r.titulo}</b>{r.inicio && <span className="mute sm"> · {rangoCorto(r.inicio, r.fin ?? r.inicio)}</span>}</span>
                    <Link className="btn" href={`${nuevo}?reserva=${r.id}`}>Agregá el costo</Link>
                  </li>
                ))}
              </ul>
            </details>
          )}
          <div className="actions"><Link className="btn" href={nuevo}>Agregá un gasto sin reserva</Link></div>
        </div>
      </div>

      {compras.length > 0 && <div className="sec"><h2>Compras</h2><span className="lbl">Por fecha de vencimiento</span></div>}
      <div className="grid2">
        {compras.map((c) => {
          const detalle = [CATEGORIAS[c.categoria], c.reserva?.inicio && rangoCorto(c.reserva.inicio, c.reserva.fin ?? c.reserva.inicio)].filter(Boolean).join(' · ')
          return (
            <article key={c.id} className="pass buy" id={c.id} aria-labelledby={`${c.id}-t`}>
              <div className="main">
                <h3 className="title" id={`${c.id}-t`}><Link href={`/viajes/${viajeId}/pagos/gasto/${c.id}`}>{c.concepto}</Link></h3>
                <span className="mute sm">{detalle}</span>
                <span className={`sm${c.fechaLimite ? '' : ' mute'}`}>{c.fechaLimite ? `Vence el ${fechaLarga(c.fechaLimite)}` : 'Sin fecha límite cargada'}</span>
                {c.reserva && c.reserva.estado !== 'reservada' && (
                  <span className="sm mute">La reserva pasó a {c.reserva.estado === 'opcion' ? 'opción' : 'descartada'}.</span>
                )}
                <ul className="hist" aria-label={`Pagos de ${c.concepto}`}>
                  {!c.pagos.length && <li className="vacio">Todavía no hay pagos.</li>}
                  {c.pagos.map((p) => (
                    <li key={p.id}>
                      <span className="pay">
                        <b>{formatMonto(p.montoCents, p.moneda)}</b>
                        <span className="mute">{fechaCorta(p.fecha)} · {p.quien}</span>
                        {p.moneda !== c.moneda && (
                          <span className="mute">{p.equivalenteCents === null ? 'sin equivalencia: no resta todavía' : `= ${formatMonto(p.equivalenteCents, c.moneda)}`}</span>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
                {c.demasCents > 0 && <span className="sm">Pagado de más: {formatMonto(c.demasCents, c.moneda)}</span>}
              </div>
              <Talon variante="falta" saldo={c} moneda={c.moneda} />
            </article>
          )
        })}
      </div>
    </div>
  )
}
