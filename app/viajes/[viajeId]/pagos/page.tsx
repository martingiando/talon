import Link from 'next/link'
import { GastosViaje } from './GastosViaje'
import { PagosCompra } from '@/components/HojaPago'
import { tituloViaje } from '@/lib/titulo'
import { Talon } from '@/components/Talon'
import { TiraVence } from '@/components/TiraVence'
import { diaCorto, hoyISO, rangoCorto } from '@/lib/fechas'
import { armarGastosViaje } from '@/lib/gastosViaje'
import { armarPagos, CATEGORIAS, cubierta, notaSinPrecio, textoVence } from '@/lib/pagos/armar'
import { formatMonto, montoJunto } from '@/lib/plata'
import { crearClienteServidor, usuarioActual } from '@/lib/supabase/server'

const ROTULO: Record<string, string> = { USD: 'En dólares', ARS: 'En pesos', EUR: 'En euros' }

export async function generateMetadata({ params }: { params: Promise<{ viajeId: string }> }) {
  return tituloViaje((await params).viajeId, 'Pagos')
}

export default async function Pagos({ params, searchParams }: {
  params: Promise<{ viajeId: string }>
  searchParams: Promise<{ pagar?: string }> // la compra cuya hoja se abre al llegar ("Cargá un pago" del Resumen)
}) {
  const { viajeId } = await params
  const { pagar } = await searchParams
  const supabase = await crearClienteServidor()
  const [user, { data: viaje, error: e1 }, { data: gastos, error: e2 }, { data: reservas, error: e3 }, { data: integrantes, error: e4 }, { data: gastosViaje, error: e5 }] = await Promise.all([
    usuarioActual(),
    supabase.from('viajes').select('moneda, inicio, fin').eq('id', viajeId).maybeSingle(),
    supabase.from('gastos').select('*, pagos(*)').eq('viaje_id', viajeId),
    supabase.from('reservas').select('*').eq('viaje_id', viajeId),
    supabase.from('integrantes').select('*').eq('viaje_id', viajeId),
    supabase.from('gastos_viaje').select('*').eq('viaje_id', viajeId),
  ])
  const fallo = e1 ?? e2 ?? e3 ?? e4 ?? e5
  if (fallo) throw fallo
  const yo = (integrantes ?? []).find((i) => i.usuario_id === user?.id)?.id ?? ''
  const { totales, compras, vencen, sinCosto, sinPrecio, cobros } = armarPagos({
    gastos: gastos ?? [], reservas: reservas ?? [], integrantes: integrantes ?? [],
    yo, hoy: hoyISO(), monedaViaje: viaje?.moneda ?? 'USD',
  })
  const nuevo = `/viajes/${viajeId}/pagos/gasto/nuevo`
  const quienes = (integrantes ?? []).map((i) => ({ id: i.id, nombre: i.nombre, soyYo: i.id === yo })).sort((a, b) => Number(b.soyYo) - Number(a.soyYo))

  return (
    <div style={{ paddingTop: 16 }}>
      <h1 className="vh">Pagos</h1>
      {vencen.map((c) => (
        <TiraVence key={c.id} href={`#${c.id}`} plazo={c.plazo} concepto={c.concepto} faltaCents={c.faltaCents} moneda={c.moneda} />
      ))}
      <div className="sec"><h2>Total cargado</h2></div>
      <div className="top2">
        <div className="side">
          {!totales.length && <p className="mute">Todavía no hay gastos. Cuando reserven algo con precio, aparece acá.</p>}
          {totales.map((t, i) => (
            <section key={t.moneda} className="pass owed" aria-label={`Total en ${t.moneda}`}>
              <div className="main">
                <span className="lbl">{ROTULO[t.moneda] ?? t.moneda}</span>
                <p className="say">Falta pagar <span className="hero">{formatMonto(t.faltaCents, t.moneda)}</span> de {formatMonto(t.totalCents, t.moneda)}.</p>
                <p className="mute sm">
                  {integrantes?.length === 1 ? 'Ya pagaste' : 'Ya pagaron'} {formatMonto(t.pagadoCents, t.moneda)}.
                  {i === 0 && sinCosto.length > 0 && ` No incluye ${sinCosto.length === 1 ? 'la reserva que todavía no tiene' : `las ${sinCosto.length} reservas que todavía no tienen`} costo cargado.`}
                  {i === 0 && sinPrecio.length > 0 && ` ${notaSinPrecio(sinPrecio)}`}
                </p>
                {/* como en el Resumen: la frase va con el total, no suelta arriba de la página */}
                {i === 0 && cobros[0] && <p className="next-due mute">Próximo cobro automático: {cobros[0].concepto}, {montoJunto(cobros[0].montoCents, cobros[0].moneda)} el {diaCorto(cobros[0].fecha)}.</p>}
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
          {sinPrecio.length > 0 && (
            <details className="nocost">
              <summary>Todavía sin precio ({sinPrecio.length})</summary>
              <ul>
                {sinPrecio.map((s) => (
                  <li key={s.id}>
                    <span><b>{s.titulo}</b>
                      {s.tipo === 'reserva'
                        ? s.inicio && <span className="mute sm"> · {rangoCorto(s.inicio, s.fin ?? s.inicio)}</span>
                        : s.fechaLimite && <span className="mute sm"> · vence el {diaCorto(s.fechaLimite)}</span>}
                    </span>
                    <Link className="tap" href={s.tipo === 'reserva' ? `/viajes/${viajeId}/reservas/${s.id}/editar` : `/viajes/${viajeId}/pagos/gasto/${s.id}`}>Agregá el precio</Link>
                  </li>
                ))}
              </ul>
            </details>
          )}
          <div className="actions"><Link className="btn" href={nuevo}>Agregá algo por pagar</Link></div>
        </div>
      </div>

      {/* en la compu, las compras a la izquierda y los gastos del viaje a la derecha, cada uno en una columna */}
      <div className="pagos-cuerpo">
        {compras.length > 0 && <div>
          <div className="sec"><h2>Compras</h2><span className="lbl">Por fecha de vencimiento</span></div>
          <div className="grid2">
            {compras.map((c) => {
              const detalle = [CATEGORIAS[c.categoria], c.reserva?.inicio && rangoCorto(c.reserva.inicio, c.reserva.fin ?? c.reserva.inicio)].filter(Boolean).join(' · ')
              return (
                <article key={c.id} className="pass buy" id={c.id} aria-labelledby={`${c.id}-t`}>
                  <div className="main">
                    <h3 className="title" id={`${c.id}-t`}><Link href={`/viajes/${viajeId}/pagos/gasto/${c.id}`}>{c.concepto}</Link></h3>
                    <span className="mute sm">{detalle}</span>
                    <span className={`sm${c.fechaLimite ? '' : ' mute'}`}>{c.fechaLimite ? textoVence(c, Number(viaje?.inicio.slice(0, 4))) : !c.completo && !cubierta(c) && <Link className="tap" href={`/viajes/${viajeId}/pagos/gasto/${c.id}`}>Agregá la fecha límite</Link>}</span>
                    {c.reserva && c.reserva.estado !== 'reservada' && (
                      <span className="sm mute">La reserva pasó a {c.reserva.estado === 'opcion' ? 'opción' : 'descartada'}.</span>
                    )}
                    <PagosCompra compra={c} integrantes={quienes} abrir={pagar === c.id} />
                  </div>
                  <Talon variante="falta" saldo={c} moneda={c.moneda} gastoId={c.id} />
                </article>
              )
            })}
          </div>
        </div>}

        {viaje && <div><GastosViaje filas={gastosViaje ?? []} vista={armarGastosViaje(gastosViaje ?? [], integrantes ?? [], yo, viaje.moneda)}
          integrantes={quienes} moneda={viaje.moneda} viaje={{ inicio: viaje.inicio, fin: viaje.fin }} antes={hoyISO() < viaje.inicio} /></div>}
      </div>
    </div>
  )
}
