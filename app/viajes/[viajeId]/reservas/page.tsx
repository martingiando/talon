import { Fragment } from 'react'
import Link from 'next/link'
import { tituloViaje } from '@/lib/titulo'
import { Talon } from '@/components/Talon'
import { diaORango, hoyISO, hora, juntas } from '@/lib/fechas'
import { formatMonto, saldoDeGasto } from '@/lib/plata'
import { agruparReservas, filasComparacion, type ReservaLista } from '@/lib/reservas/agrupar'
import { nombreCorto, TIPOS } from '@/lib/reservas/tipos'
import { crearClienteServidor, usuarioActual } from '@/lib/supabase/server'
import { BotonesEstado } from './BotonesEstado'

export async function generateMetadata({ params }: { params: Promise<{ viajeId: string }> }) {
  return tituloViaje((await params).viajeId, 'Reservas')
}

export default async function Reservas({ params }: { params: Promise<{ viajeId: string }> }) {
  const { viajeId } = await params
  const supabase = await crearClienteServidor()
  const [user, { data: reservas, error: e1 }, { data: gastos, error: e2 }, { data: ints, error: e3 }] = await Promise.all([
    usuarioActual(),
    supabase.from('reservas').select('*').eq('viaje_id', viajeId),
    supabase.from('gastos').select('*, pagos(*)').eq('viaje_id', viajeId),
    supabase.from('integrantes').select('*').eq('viaje_id', viajeId),
  ])
  if (e1 ?? e2 ?? e3) throw e1 ?? e2 ?? e3
  const { porDecidir, secciones } = agruparReservas(reservas ?? [], gastos ?? [])
  const base = `/viajes/${viajeId}/reservas`
  const hoy = hoyISO()
  const quienes = (ints ?? []).map((i) => ({ id: i.id, nombre: i.nombre, soyYo: i.usuario_id === user?.id })).sort((a, b) => Number(b.soyYo) - Number(a.soyYo))
  // una opción con precio pregunta cómo se paga al reservarla; sin precio reserva de una
  const cobro = (r: ReservaLista) => (r.precio_cents != null && r.moneda && !r.incluida_en && !r.gasto ? { tipo: r.tipo, integrantes: quienes, hoy, titulo: r.titulo, monto: formatMonto(r.precio_cents, r.moneda) } : undefined)
  const frase = (r: ReservaLista) => juntas([
    nombreCorto(r),
    r.inicio && diaORango(r.inicio, r.fin ?? r.inicio),
    r.inicio && r.inicio.length > 10 && hora(r.inicio) !== '00:00' && hora(r.inicio),
    r.ciudad,
  ].filter((x): x is string => !!x))
  const grupos = porDecidir.filter((g) => g.opciones.length > 1)
  const sueltas = porDecidir.filter((g) => g.opciones.length === 1)

  return (
    <div style={{ paddingTop: 16 }}>
      <h1 className="vh">Reservas</h1>
      <div className="actions"><Link className="btn solid" href={`${base}/nueva`}>Agregá una reserva</Link></div>
      {!reservas?.length && <p className="mute" style={{ paddingTop: 16 }}>Todavía no cargaron reservas.</p>}

      {grupos.length > 0 && (
        <div className="sec"><h2>Por decidir</h2><span className="lbl">{grupos.length === 1 ? '1 grupo' : `${grupos.length} grupos`}</span></div>
      )}
      {[...grupos, ...sueltas].map((g, k) => {
        const o = g.opciones
        const nueva = `${base}/nueva?tipo=${g.tipo}&estado=opcion${g.nombre ? `&grupo=${encodeURIComponent(g.nombre)}` : ''}`
        const id = `g-${o[0].id}`
        if (o.length === 1)
          return (
            <Fragment key={id}>
              {k === grupos.length && <div className="sec"><h2>Opciones sueltas</h2><span className="lbl">{sueltas.length}</span></div>}
            <section className="pass res" aria-labelledby={id}>
              <div className="main">
                <h3 className="title" id={id}><Link href={`${base}/${o[0].id}`}>{o[0].titulo}</Link></h3>
                <span className="mute sm">{frase(o[0])}</span>
                <BotonesEstado viajeId={viajeId} reservaId={o[0].id} botones={[{ estado: 'reservada', texto: 'Ya la reservé', solido: true }]} cobro={cobro(o[0])} />
                <Link className="tap sm" href={nueva}>Agregá otra opción</Link>
              </div>
            </section>
            </Fragment>
          )
        return (
          <section key={id} className="pass cmp" aria-labelledby={id}>
            <div className="main">
              <h3 className="title" id={id}>{g.nombre ?? TIPOS[g.tipo].etiqueta}</h3>
              <span className="mute sm" style={{ marginTop: -8 }}>{o.length} opciones</span>
              <table>
                <thead><tr>{o.map((x) => (
                  <th key={x.id} scope="col"><Link href={`${base}/${x.id}`}>{x.titulo}</Link>
                    {x.link && <a href={x.link} target="_blank" rel="noreferrer">Ver en la web</a>}</th>
                ))}</tr></thead>
                <tbody>
                  {filasComparacion(g.tipo, o).map((f) => (
                    <FilaComparacion key={f.rotulo} f={f} n={o.length} />
                  ))}
                </tbody>
                <tfoot><tr>{o.map((x) => (
                  <td key={x.id}><BotonesEstado viajeId={viajeId} reservaId={x.id}
                    botones={[{ estado: 'reservada', texto: 'Ya la reservé', label: `Ya la reservé: ${x.titulo}` }]} cobro={cobro(x)} /></td>
                ))}</tr></tfoot>
              </table>
              <p className="sm mute">Cuando marcás una como reservada, las otras pasan a descartadas. Podés volver atrás.</p>
              <Link className="tap sm" href={nueva}>Agregá otra opción</Link>
            </div>
          </section>
        )
      })}

      <div className="two">
      {secciones.map((s) => (
        <div key={s.tipo}>
          <div className="sec"><h2>{s.titulo}</h2><span className="lbl">{s.reservas.length}</span></div>
          {s.reservas.map((r) => (
            <article key={r.id} className="pass res" aria-labelledby={`r-${r.id}`}>
              <div className="main">
                <h3 className="title" id={`r-${r.id}`}><Link href={`${base}/${r.id}`}>{r.titulo}</Link></h3>
                <span className="mute sm">{frase(r)}</span>
                {r.codigo && <span className="sm mute">Código <span className="code">{r.codigo}</span></span>}
                {!r.gasto && (r.sin_precio
                  ? <span className="sm mute">Todavía sin precio</span>
                  : r.estado === 'reservada'
                  ? <span className="sm mute">Sin costo cargado{' · '}<Link className="tap" href={`/viajes/${viajeId}/pagos/gasto/nuevo?reserva=${r.id}`}>Agregá el costo</Link></span>
                  : <span className="sm mute">Sin costo cargado</span>)}
              </div>
              {r.gasto?.total_cents != null && <Talon variante="falta" saldo={saldoDeGasto({ ...r.gasto, total_cents: r.gasto.total_cents }, hoy)} moneda={r.gasto.moneda} />}
              {r.tipo === 'paquete' && r.incluidas.length > 0 && (
                <ul className="inc">
                  {r.incluidas.map((i) => <li key={i.id}><Link href={`${base}/${i.id}`}>{i.titulo}</Link><span className="lbl">{TIPOS[i.tipo].etiqueta.toLowerCase()}</span></li>)}
                </ul>
              )}
            </article>
          ))}
          {s.descartadas.length > 0 && (
            <details className="past">
              <summary>Otras opciones de {[...new Set(s.descartadas.map((d) => d.grupo))].length === 1 && s.descartadas[0].grupo ? s.descartadas[0].grupo : s.titulo.toLowerCase()}</summary>
              {s.descartadas.map((d) => (
                <article key={d.id} className="pass res"><div className="main">
                  <div className="row"><h3 className="title struck"><Link href={`${base}/${d.id}`}>{d.titulo}</Link></h3><span className="tag desc">Descartada</span></div>
                  <BotonesEstado viajeId={viajeId} reservaId={d.id} botones={[{ estado: 'opcion', texto: 'Volver a opción', }]} />
                </div></article>
              ))}
            </details>
          )}
        </div>
      ))}
      </div>
    </div>
  )
}

function FilaComparacion({ f, n }: { f: { rotulo: string; valores: string[]; mejor?: number }; n: number }) {
  return (
    <>
      <tr className="cap"><th colSpan={n} scope="colgroup" className="lbl">{f.rotulo}</th></tr>
      <tr>{f.valores.map((v, i) => (
        <td key={i}>{f.rotulo === 'Precio total' ? <b>{v}</b> : v}{f.mejor === i && <span className="best">la más barata</span>}</td>
      ))}</tr>
    </>
  )
}
