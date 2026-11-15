import type { CSSProperties } from 'react'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { Talon } from '@/components/Talon'
import { TiraVence } from '@/components/TiraVence'
import { coloresDeCiudad } from '@/lib/ciudades'
import { ahoraLocal, diaCorto, diaORango, diasEntre, fechaNatural, hoyISO, juntas, rango } from '@/lib/fechas'
import { armarDias } from '@/lib/dias/armar'
import { diasLibres, diasSueltos, proximo } from '@/lib/dias/resumen'
import { formatMonto, montoJunto } from '@/lib/plata'
import { nombreCorto } from '@/lib/reservas/tipos'
import { armarResumen, enLista, type Tramo } from '@/lib/resumen'
import { crearClienteServidor, usuarioActual, viajeDe } from '@/lib/supabase/server'
import { tituloViaje } from '@/lib/titulo'

export async function generateMetadata({ params }: { params: Promise<{ viajeId: string }> }) {
  return tituloViaje((await params).viajeId, 'Resumen')
}

export default async function Resumen({ params }: { params: Promise<{ viajeId: string }> }) {
  const { viajeId } = await params
  const supabase = await crearClienteServidor()
  const [user, { data: viaje, error: e1 }, { data: gastos, error: e2 }, { data: reservas, error: e3 }, { data: integrantes, error: e4 }, { data: planes, error: e5 }] = await Promise.all([
    usuarioActual(),
    viajeDe(viajeId),
    supabase.from('gastos').select('*, pagos(*)').eq('viaje_id', viajeId),
    supabase.from('reservas').select('*').eq('viaje_id', viajeId),
    supabase.from('integrantes').select('*').eq('viaje_id', viajeId),
    supabase.from('planes').select('*').eq('viaje_id', viajeId),
  ])
  const fallo = e1 ?? e2 ?? e3 ?? e4 ?? e5
  if (fallo) throw fallo
  if (!viaje) notFound()
  const hoy = hoyISO()
  const yo = (integrantes ?? []).find((i) => i.usuario_id === user?.id)?.id ?? ''
  const r = armarResumen({ viaje, reservas: reservas ?? [], gastos: gastos ?? [], integrantes: integrantes ?? [], yo, hoy })
  const base = `/viajes/${viajeId}`
  const { dias, fuera } = armarDias({ viaje, reservas: reservas ?? [], planes: planes ?? [] })
  const prox = proximo(dias, fuera, ahoraLocal())
  const libres = diasLibres(dias)

  const colores = coloresDeCiudad(r.recorrido.map((t) => t.ciudad))
  const noches = (t: Tramo, k: number) =>
    `${t.noches}${k === 0 ? (t.noches === 1 ? ' noche' : ' noches') : ''} ${t.ciudad ? `en ${t.ciudad}` : 'sin alojamiento'}`

  const porPagar = r.totales.some((t) => !t.completo)
  const solo = integrantes?.length === 1
  const proxVence = r.proximoVence
  const enTira = proxVence && r.vencen.some((c) => c.id === proxVence.id)
  // noches seguidas van juntas: "15 al 17 de sep"
  const corridas = r.nochesSinAlojamiento.reduce<string[][]>((acc, n) => {
    const u = acc.at(-1)
    if (u && diasEntre(u.at(-1)!, n) === 1) u.push(n)
    else acc.push([n])
    return acc
  }, [])

  return (
    <div className="resumen">
      <h1 className="vh">Resumen</h1>
      <section className="pass banded trip-line" aria-label="El viaje">
        <div className="main">
          <div className="top">
            <span className="title">{rango(viaje.inicio, viaje.fin)}</span>
            {r.faltanDias && <span className="count">{r.faltanDias}</span>}
          </div>
          <span className="mute">
            {solo
              ? <>{r.viajan} · <Link className="tap" href={`${base}/integrantes`}>Invitá a quien viaja con vos</Link></>
              : <Link className="tap" href={`${base}/integrantes`}>{r.viajan}</Link>}
          </span>
          {prox && (
            <Link className="tap mute" href={`${base}/dias#d-${prox.fecha}`}>
              Lo próximo: {diaCorto(prox.fecha)}{prox.hora && `, ${prox.hora}`} · {prox.texto}
            </Link>
          )}
          {r.recorrido.some((t) => t.ciudad) ? (
            <div className="route" role="img" aria-label={`Recorrido: ${enLista(r.recorrido.map(noches))}`}>
              {r.recorrido.map((t, k) => (
                <span key={k} className={t.ciudad ? undefined : 'sin'}
                  style={{ '--n': t.noches, ...(t.ciudad && { '--c': colores.get(t.ciudad) }) } as CSSProperties}>
                  {t.ciudad ?? 'Sin alojamiento'}
                </span>
              ))}
            </div>
          ) : r.recorrido.length > 0 && (
            <span className="mute sm">El recorrido por ciudad se arma con los alojamientos que carguen.</span>
          )}
        </div>
      </section>

      <div className="cols">
        <div>
          <div className="sec"><h2>Plata</h2>{r.totales.length > 0 && <Link href={`${base}/pagos`}>Ver todos los pagos</Link>}</div>
          <div className="side">
            {r.vencen.map((c) => (
              <TiraVence key={c.id} href={`${base}/pagos#${c.id}`} plazo={c.plazo} concepto={c.concepto} faltaCents={c.faltaCents} moneda={c.moneda} />
            ))}
            {!r.totales.length && <p className="mute vacio">Todavía no cargaron gastos. Cuando reserven algo con precio, aparece acá.</p>}
            {r.totales.map((t, i) => (
              <section key={t.moneda} className="pass owed" aria-label={`Lo que falta pagar en ${t.moneda}`}>
                <div className="main">
                  {t.completo
                    ? <p className="say">{solo ? 'Ya pagaste' : 'Ya pagaron'} los <span className="hero">{formatMonto(t.totalCents, t.moneda)}</span> cargados.</p>
                    : <p className="say">{solo ? 'Te falta' : 'Les falta'} pagar <span className="hero">{formatMonto(t.faltaCents, t.moneda)}</span> de {formatMonto(t.totalCents, t.moneda)} cargados.</p>}
                  {i === 0 && porPagar && !enTira && (proxVence || !r.cobros.length) && (
                    <p className="next-due mute">
                      {proxVence
                        ? <>Lo próximo que vence: <b>{proxVence.concepto}</b>, el {fechaNatural(proxVence.fechaLimite!, Number(viaje.inicio.slice(0, 4)))}. Faltan {formatMonto(proxVence.faltaCents, proxVence.moneda)}.</>
                        : 'Ninguna compra por pagar tiene fecha límite cargada.'}
                    </p>
                  )}
                  {i === 0 && r.cobros[0] && (
                    <p className="next-due mute">Próximo cobro automático: {r.cobros[0].concepto}, {montoJunto(r.cobros[0].montoCents, r.cobros[0].moneda)} el {diaCorto(r.cobros[0].fecha)}.</p>
                  )}
                  {i === 0 && r.sinPrecio > 0 && (
                    <p className="next-due mute">No incluye {r.sinPrecio === 1 ? 'la reserva que todavía no tiene' : `${r.sinPrecio} reservas que todavía no tienen`} precio.</p>
                  )}
                  {i === 0 && porPagar && <Link className="btn solid wide" href={`${base}/pagos${r.pagar ? `?pagar=${r.pagar}` : ''}`}>Cargá un pago</Link>}
                </div>
                <Talon variante="pagado" saldo={t} moneda={t.moneda} />
              </section>
            ))}
          </div>
        </div>

        <div>
          {r.porDecidir.length > 0 && (
            <>
              <div className="sec"><h2>Por decidir</h2></div>
              {r.porDecidir.map((g) => {
                const o = g.opciones[0]
                return (
                  <Link key={o.id} className="pass" href={`${base}/reservas#g-${o.id}`}>
                    <div className="main">
                      <span className="row">
                        <span className="title">{g.nombre ?? o.titulo}</span>
                        <span className="sm mute">{g.opciones.length === 1 ? '1 opción' : `${g.opciones.length} opciones`}</span>
                      </span>
                      <span className="mute sm">{juntas([nombreCorto(o), o.ciudad, o.inicio && diaORango(o.inicio, o.fin ?? o.inicio)].filter((x): x is string => !!x))}</span>
                    </div>
                    <svg className="go" viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3l5 5-5 5" /></svg>
                  </Link>
                )
              })}
            </>
          )}

          {(reservas?.length && r.recorrido.length) || libres.length ? (
            <>
              <div className="sec"><h2>Huecos</h2></div>
              {!(reservas?.length && r.recorrido.length) ? null : corridas.length ? (
                <Link className="free falta" href={`${base}/reservas/nueva?tipo=alojamiento`}>
                  <span>Noches sin alojamiento: <b>{juntas(corridas.map((c) => diaORango(c[0], c.at(-1)!)))}</b></span>
                  <span className="mute">Agregá un alojamiento</span>
                </Link>
              ) : (
                <p className="ok"><svg className="ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3 3 7-7" /></svg>Todas las noches tienen alojamiento.</p>
              )}
              {libres.map((g) => (
                <Link key={g.fechas[0]} className="free" href={`${base}/dias#d-${g.fechas[0]}`}>
                  <span><b>{diasSueltos(g.fechas)}</b>{g.ciudad && ` · ${g.ciudad}`}</span>
                  <span className="mute">{g.fechas.length === 1 ? '1 día libre' : `${g.fechas.length} días libres`}</span>
                </Link>
              ))}
            </>
          ) : null}

          <div className="sec"><h2>Agregar</h2></div>
          <div className="side">
            {!reservas?.length && <p className="mute vacio">Todavía no cargaron reservas. Agregá la primera.</p>}
            <div className="actions">
              <Link className={reservas?.length ? 'btn' : 'btn solid'} href={`${base}/reservas/nueva`}>Agregá una reserva</Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
