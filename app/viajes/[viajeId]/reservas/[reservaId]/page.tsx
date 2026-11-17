import Link from 'next/link'
import { notFound } from 'next/navigation'
import { BorrarAdjunto } from '@/components/BorrarAdjunto'
import { Confirmar } from '@/components/Confirmar'
import { PagosCompra } from '@/components/HojaPago'
import { AvisoSinRed } from '@/components/SinRed'
import { SubirArchivo } from '@/components/SubirArchivo'
import { Talon } from '@/components/Talon'
import { Volver } from '@/components/Volver'
import { paginaAdjunto } from '@/lib/archivos'
import { diaCorto, diaORango as dias, hora, hoyISO, juntas } from '@/lib/fechas'
import { armarPagos, cubierta, textoVence } from '@/lib/pagos/armar'
import { formatMonto } from '@/lib/plata'
import { UUID } from '@/lib/dias/leer'
import { porDiaYTipo } from '@/lib/reservas/agrupar'
import { CAMPOS_TIPO, MEDIOS, TIPOS } from '@/lib/reservas/tipos'
import type { TipoReserva } from '@/lib/supabase/filas'
import { crearClienteServidor, reservaDe, usuarioActual, viajeDe } from '@/lib/supabase/server'
import { tituloViaje } from '@/lib/titulo'
import { borrarAdjunto, borrarReserva, pasarAOpcion, registrarAdjunto } from '../acciones'
import { BotonesEstado } from '../BotonesEstado'

export async function generateMetadata({ params }: { params: Promise<{ viajeId: string; reservaId: string }> }) {
  const { viajeId, reservaId } = await params
  const { data: r } = await reservaDe(viajeId, reservaId)
  return tituloViaje(viajeId, r?.titulo ?? 'Reserva')
}

const mismoDia = (a: string, b: string) => a.slice(0, 10) === b.slice(0, 10)
const mayus = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const minus = (s: string) => s.charAt(0).toLowerCase() + s.slice(1)
/** Cómo se dicen la primera y la última fecha de cada tipo. */
const EXTREMOS: Record<TipoReserva, [string, string]> = {
  transporte: ['Sale', 'Llega'],
  alojamiento: ['Check-in', 'Checkout'],
  paquete: ['Empieza', 'Termina'],
  alquiler_auto: ['Retiro', 'Devolución'],
  parque: ['Válida desde', 'Válida hasta'],
  excursion: ['Empieza', 'Termina'],
  extra: ['Desde', 'Hasta'],
}

/** Los campos propios del tipo, dichos como frase. La dirección va en "Dónde". */
const FRASES: Record<string, (v: string) => string> = {
  escalas: (v) => {
    const n = /^(\d+)(.*)$/.exec(v) // "1 (Miami)" → "1 escala (Miami)"
    return /^directo/i.test(v) ? 'Directo, sin escalas' : n ? `${n[1]} ${n[1] === '1' ? 'escala' : 'escalas'}${n[2]}` : `Escalas: ${v}`
  },
  terminal: (v) => `Terminal ${v}`,
  pasajeros: (v) => (/^\d+$/.test(v) ? `${v} ${v === '1' ? 'pasajero' : 'pasajeros'}` : `Viajan ${v}`),
  contacto: (v) => `Contacto: ${v}`,
  cancelacion_politica: (v) => `Cancelación ${minus(v)}`,
  cancelacion_limite: (v) => `Cancelación gratis hasta el ${/^\d{4}-\d{2}-\d{2}$/.test(v) ? diaCorto(v) : v}`,
  retiro_lugar: (v) => `Se retira en ${v}`,
  devolucion_lugar: (v) => `Se devuelve en ${v}`,
  seguro: (v) => `Seguro ${minus(v)}`,
  deposito: (v) => `Depósito de ${v}`,
  tipo_entrada: (v) => `Entrada ${v}`,
  titulares: (v) => `A nombre de ${v}`,
  punto_encuentro: (v) => `Encuentro en ${v}`,
  duracion: (v) => `Dura ${v}`,
}

export default async function Detalle({ params }: { params: Promise<{ viajeId: string; reservaId: string }> }) {
  const { viajeId, reservaId } = await params
  const supabase = await crearClienteServidor()
  // lo que no depende de la fila sale junto con reservaDe: una ida a la base menos
  const [{ data: r, error }, user, { data: gastos, error: e3 }, { data: adjuntos, error: e4 }, { data: integrantes, error: e5 }, { data: viaje, error: e6 }, { data: conPlanes, error: e7 }] = await Promise.all([
    reservaDe(viajeId, reservaId),
    usuarioActual(),
    supabase.from('gastos').select('*, pagos(*)').eq('reserva_id', reservaId),
    supabase.from('adjuntos').select('id, nombre').eq('reserva_id', reservaId).order('creado_en'),
    supabase.from('integrantes').select('*').eq('viaje_id', viajeId),
    viajeDe(viajeId),
    // los planes de Días vinculados a ella o a sus incluidas, que se borran con ella. reservaId viene de la URL y va
    // dentro del texto de .or(): solo si es un UUID (si no lo es, reservaDe falla igual)
    UUID.test(reservaId)
      ? supabase.from('reservas').select('planes(count)').or(`id.eq.${reservaId},incluida_en.eq.${reservaId}`)
      : Promise.resolve({ data: [], error: null }),
  ])
  if (error) throw error
  if (!r) notFound()
  // solo las de un paquete necesitan otra ida
  const [{ data: paquete, error: e1 }, { data: incluidas, error: e2 }] = await Promise.all([
    r.incluida_en
      ? supabase.from('reservas').select('id, titulo').eq('id', r.incluida_en).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    r.tipo === 'paquete'
      ? supabase.from('reservas').select('id, titulo, tipo, inicio, fin').eq('incluida_en', r.id)
      : Promise.resolve({ data: [], error: null }),
  ])
  const fallo = e1 ?? e2 ?? e3 ?? e4 ?? e5 ?? e6 ?? e7
  if (fallo) throw fallo
  const vinculados = (conPlanes ?? []).reduce((n, x) => n + (x.planes[0]?.count ?? 0), 0)

  // la compra se arma igual que en Pagos (monedaViaje solo ordena totales, que acá no se usan)
  const yo = (integrantes ?? []).find((i) => i.usuario_id === user?.id)?.id ?? ''
  const [compra] = armarPagos({ gastos: gastos ?? [], reservas: [r], integrantes: integrantes ?? [], yo, hoy: hoyISO(), monedaViaje: '' }).compras
  const quienes = (integrantes ?? []).map((i) => ({ id: i.id, nombre: i.nombre, soyYo: i.id === yo })).sort((a, b) => Number(b.soyYo) - Number(a.soyYo))

  const base = `/viajes/${viajeId}/reservas`
  const d = r.detalles as Record<string, unknown>
  const texto = (k: string) => (typeof d[k] === 'string' && d[k] ? (d[k] as string) : null)
  const tramos = (Array.isArray(d.tramos) ? d.tramos : []) as Record<string, string | undefined>[]
  const medio = MEDIOS[texto('medio') as keyof typeof MEDIOS]
  const frase = juntas([
    `${TIPOS[r.tipo].etiqueta}${r.tipo === 'transporte' && medio ? ` en ${minus(medio)}` : ''}`,
    r.inicio && dias(r.inicio, r.fin ?? r.inicio),
    r.ciudad,
  ].filter((x): x is string => !!x))

  // Cuándo: fechas y horas dichas como frases
  const horaDe = (ts: string) => { const h = hora(ts); return TIPOS[r.tipo].fechas === 'fecha' || h === '00:00' ? null : h }
  const cuando = (verbo: string, ts: string) => { const h = horaDe(ts); return `${verbo} el ${diaCorto(ts)}${h ? ` a las ${h}` : ''}` }
  const [desde, hasta] = EXTREMOS[r.tipo]
  let lineas: string[] = []
  if (r.inicio && r.fin && !mismoDia(r.inicio, r.fin)) lineas = [cuando(desde, r.inicio), cuando(hasta, r.fin)]
  else if (r.inicio) {
    const [hi, hf] = [horaDe(r.inicio), r.fin && horaDe(r.fin)]
    lineas = [`${mayus(diaCorto(r.inicio))}${hi && hf && hf !== hi ? `, de ${hi} a ${hf}` : hi ? `, a las ${hi}` : ''}`]
  }
  const llegada = (t: Record<string, string | undefined>) =>
    t.llegada && (t.salida && mismoDia(t.salida, t.llegada) && horaDe(t.llegada) ? `llega a las ${horaDe(t.llegada)}` : minus(cuando('Llega', t.llegada)))
  const salida = (t: Record<string, string | undefined>) => t.salida && cuando('Sale', t.salida)

  const direccion = texto('direccion')
  const datos = Object.entries(CAMPOS_TIPO[r.tipo]).filter(([k]) => k !== 'direccion' && texto(k))
    .map(([k, et]) => (FRASES[k] ?? ((v: string) => `${et}: ${v}`))(texto(k)!))
  const hayDatos = !!(r.codigo || r.proveedor || datos.length || r.link)

  const avisoBorrar = [
    incluidas?.length ? `También se eliminan las ${incluidas.length} reservas incluidas.` : null,
    compra?.pagos.length ? 'Su gasto tiene pagos: queda en Pagos como gasto sin reserva.' : null,
    vinculados === 1 ? 'Su plan en Días no se elimina: queda sin vínculo.' : vinculados ? `Sus ${vinculados} planes en Días no se eliminan: quedan sin vínculo.` : null,
  ].filter(Boolean).join(' ')
  // reserva_cambio: al dejar de estar reservada, el gasto sin pagos se borra y el que tiene pagos se queda
  const avisoOpcion = compra && [
    `¿Pasás ${r.titulo} a opción?`,
    compra.pagos.length
      ? `Su gasto tiene ${compra.pagos.length === 1 ? 'un pago' : `${compra.pagos.length} pagos`}: queda en Pagos tal cual, con lo que ya pagaron.`
      : `Su gasto de ${formatMonto(compra.totalCents, compra.moneda)} se elimina de Pagos.${r.precio_cents != null && r.moneda
        ? ` Si la volvés a reservar, el gasto vuelve con el precio de la reserva: ${formatMonto(r.precio_cents, r.moneda)}.`
        : ' Si la volvés a reservar, vas a tener que agregar el costo de nuevo.'}`,
    incluidas?.length ? 'Lo que incluye también pasa a opción.' : null,
  ].filter(Boolean).join(' ')
  const armadoEn = Date.now()

  return (
    <div className="det">
      <AvisoSinRed armadoEn={armadoEn} />
      <Volver href={base} texto="Reservas" />
      <div className="det-cols">
        <div className="det-col">
          <article className="pass det-pase" aria-labelledby="det-t">
            <div className="main">
              <div className="row">
                <h1 className={`det-t${r.estado === 'descartada' ? ' struck' : ''}`} id="det-t">{r.titulo}</h1>
                {r.estado !== 'reservada' && <span className={`tag${r.estado === 'descartada' ? ' desc' : ''}`}>{r.estado === 'opcion' ? 'Opción' : 'Descartada'}</span>}
              </div>
              <p className="mute det-frase">{frase}</p>
              {compra ? (
                <>
                  {/* un solo enlace al gasto: "Agregá la fecha límite" si falta, si no "Editá el gasto" */}
                  <p className="sm">
                    {compra.fechaLimite && textoVence(compra, Number(viaje?.inicio.slice(0, 4)))}
                    <span className="solo-red">
                      {compra.fechaLimite && ' · '}
                      <Link className="tap" href={`/viajes/${viajeId}/pagos/gasto/${compra.id}`}>
                        {!compra.fechaLimite && !compra.completo && !cubierta(compra) ? 'Agregá la fecha límite' : 'Editá el gasto'}
                      </Link>
                    </span>
                  </p>
                  {r.estado !== 'reservada' && <p className="sm mute">La reserva pasó a {r.estado === 'opcion' ? 'opción' : 'descartada'}, pero el gasto sigue en Pagos porque tiene pagos.</p>}
                  <div className="solo-red contents"><PagosCompra compra={compra} integrantes={quienes} /></div>
                </>
              ) : paquete ? (
                <p>Incluida en <Link className="tap" href={`${base}/${paquete.id}`}>{paquete.titulo}</Link>. Sigue el estado del paquete.</p>
              ) : r.sin_precio ? (
                <p className="mute">Todavía sin precio</p>
              ) : r.estado === 'reservada' ? (
                <p className="mute">Sin costo cargado<span className="solo-red">{' · '}<Link className="tap" href={`/viajes/${viajeId}/pagos/gasto/nuevo?reserva=${r.id}`}>Agregá el costo</Link></span></p>
              ) : r.precio_cents != null && r.moneda ? (
                <p>Cuesta <b>{formatMonto(r.precio_cents, r.moneda)}</b>.{r.estado === 'opcion' && <span className="mute"> Cuando la marques como reservada, pasa a Pagos.</span>}</p>
              ) : null}
            </div>
            {compra && <Talon variante="falta" saldo={compra} moneda={compra.moneda} gastoId={compra.id} />}
          </article>

          {(tramos.length > 0 || lineas.length > 0) && (
            <Bloque titulo="Cuándo">
              {tramos.length > 0 ? (
                <ul className="det-lista sep">
                  {tramos.map((t, i) => (
                    <li key={i} className="tramo">
                      <b>{t.origen} → {t.destino}</b>
                      {t.numero && <span className="sm mute">{t.numero}</span>}
                      {(t.salida || t.llegada) && <span className="sm">{mayus([salida(t), llegada(t)].filter(Boolean).join(' y '))}</span>}
                    </li>
                  ))}
                </ul>
              ) : (
                <ul className="det-lista">{lineas.map((l) => <li key={l}>{l}</li>)}</ul>
              )}
            </Bloque>
          )}

          {/* la ciudad sola ya está en la frase de arriba: el bloque aparece cuando hay una dirección */}
          {direccion && (
            <Bloque titulo="Dónde">
              {r.ciudad && <p className="b">{r.ciudad}</p>}
              <p>{direccion}</p>
            </Bloque>
          )}

          {(r.tipo === 'paquete' || r.incluye.length > 0) && (
            <Bloque titulo="Qué incluye">
              {(incluidas ?? []).length > 0 && (
                <ul className="det-lista sep">
                  {[...(incluidas ?? [])].sort(porDiaYTipo).map((i) => (
                    <li key={i.id} className="parte">
                      <Link href={`${base}/${i.id}`}>{i.titulo}</Link>
                      {i.inicio && <span className="sm mute">{dias(i.inicio, i.fin ?? i.inicio)}</span>}
                    </li>
                  ))}
                </ul>
              )}
              {r.incluye.length > 0 && <ul className="det-lista libre">{r.incluye.map((x) => <li key={x}>{x}</li>)}</ul>}
              {r.tipo === 'paquete' && <p className="sm solo-red"><Link className="tap" href={`${base}/nueva?incluida_en=${r.id}`}>Agregá algo incluido</Link></p>}
            </Bloque>
          )}
        </div>

        <div className="det-col">
          {/* las acciones arriba de la columna: en la compu, al lado del título; en el celu, después de Qué incluye */}
          <div className="det-acciones solo-red">
            <div className="actions">
              <Link className="btn solid" href={`${base}/${r.id}/editar`}>Editá la reserva</Link>
              {r.incluida_en ? null : avisoOpcion && r.estado === 'reservada' ? (
                <Confirmar clase="linkbtn" titulo="Pasala a opción" confirmar="Pasala a opción" texto={avisoOpcion} accion={pasarAOpcion.bind(null, viajeId, r.id)} />
              ) : (
                <BotonesEstado viajeId={viajeId} reservaId={r.id} botones={r.estado === 'opcion'
                  ? [{ estado: 'reservada', texto: 'Ya la reservé' }, { estado: 'descartada', texto: 'Descartá' }]
                  : [r.estado === 'reservada' ? { estado: 'opcion', texto: 'Pasala a opción', link: true } : { estado: 'opcion', texto: 'Volver a opción' }]}
                  cobro={r.estado === 'opcion' && !compra && r.precio_cents != null && r.moneda ? { tipo: r.tipo, integrantes: quienes, hoy: hoyISO(), titulo: r.titulo, monto: formatMonto(r.precio_cents, r.moneda) } : undefined} />
              )}
            </div>
            <Confirmar clase="linkbtn" titulo="Eliminá la reserva" confirmar="Eliminá" accion={borrarReserva.bind(null, viajeId, r.id)}
              texto={`¿Eliminás ${r.titulo}? ${avisoBorrar}`.trim()} />
          </div>

          {hayDatos && (
            <Bloque titulo="Datos">
              <ul className="det-lista">
                {r.codigo && <li>Código <span className="code">{r.codigo}</span></li>}
                {r.proveedor && <li>Con {r.proveedor}</li>}
                {datos.map((x) => <li key={x}>{x}</li>)}
                {r.link && (
                  <li><a className="tap" href={r.link} target="_blank" rel="noreferrer">
                    Ver en la web <span aria-hidden="true">↗</span><span className="vh"> (se abre en otra pestaña)</span>
                  </a></li>
                )}
              </ul>
            </Bloque>
          )}

          <Bloque titulo="Vouchers">
            {!adjuntos?.length && <p className="sm mute">Todavía no hay vouchers.</p>}
            {(adjuntos ?? []).length > 0 && (
              <ul className="det-lista sep">
                {(adjuntos ?? []).map((a) => (
                  <li key={a.id} className="adjunto">
                    <Link href={paginaAdjunto(viajeId, a.id)}>{a.nombre}</Link>
                    <div className="solo-red contents"><BorrarAdjunto nombre={a.nombre} accion={borrarAdjunto.bind(null, viajeId, a.id)} /></div>
                  </li>
                ))}
              </ul>
            )}
            <div className="solo-red contents">
              <SubirArchivo tipo="adjunto" viajeId={viajeId} reservaId={r.id} etiqueta="Subí un voucher o QR"
                accept="application/pdf,image/png,image/jpeg,image/webp,image/heic" alSubir={registrarAdjunto.bind(null, viajeId, r.id)} />
            </div>
          </Bloque>

          {r.notas && <Bloque titulo="Notas"><p className="det-notas">{r.notas}</p></Bloque>}
        </div>
      </div>
    </div>
  )
}

/** Un bloque del detalle: su título de sección y una sola cartulina. */
function Bloque({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section>
      <div className="sec"><h2>{titulo}</h2></div>
      <div className="pass det-b"><div className="main">{children}</div></div>
    </section>
  )
}
