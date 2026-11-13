import Link from 'next/link'
import { notFound } from 'next/navigation'
import { hora, rangoCorto } from '@/lib/fechas'
import { formatMonto } from '@/lib/plata'
import { CAMPOS_TIPO, MEDIOS, TIPOS } from '@/lib/reservas/tipos'
import { Volver } from '@/components/Volver'
import { tituloViaje } from '@/lib/titulo'
import { Confirmar } from '@/components/Confirmar'
import { crearClienteServidor } from '@/lib/supabase/server'
import { BorrarAdjunto } from '@/components/BorrarAdjunto'
import { SubirArchivo } from '@/components/SubirArchivo'
import { borrarAdjunto, borrarReserva, registrarAdjunto } from '../acciones'
import { BotonesEstado } from '../BotonesEstado'

export async function generateMetadata({ params }: { params: Promise<{ viajeId: string; reservaId: string }> }) {
  const { viajeId, reservaId } = await params
  const supabase = await crearClienteServidor()
  const { data: r } = await supabase.from('reservas').select('titulo').eq('id', reservaId).eq('viaje_id', viajeId).maybeSingle()
  return tituloViaje(viajeId, r?.titulo ?? 'Reserva')
}

export default async function Detalle({ params }: { params: Promise<{ viajeId: string; reservaId: string }> }) {
  const { viajeId, reservaId } = await params
  const supabase = await crearClienteServidor()
  const { data: r, error } = await supabase.from('reservas').select('*').eq('id', reservaId).eq('viaje_id', viajeId).maybeSingle()
  if (error) throw error
  if (!r) notFound()
  const [{ data: paquete, error: e1 }, { data: incluidas, error: e2 }, { data: gasto, error: e3 }, { data: adjuntos, error: e4 }] = await Promise.all([
    r.incluida_en
      ? supabase.from('reservas').select('id, titulo').eq('id', r.incluida_en).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    r.tipo === 'paquete'
      ? supabase.from('reservas').select('id, titulo, tipo').eq('incluida_en', r.id).order('inicio')
      : Promise.resolve({ data: [], error: null }),
    supabase.from('gastos').select('id, total_cents, moneda, pagos(id)').eq('reserva_id', r.id).maybeSingle(),
    supabase.from('adjuntos').select('id, ruta, nombre').eq('reserva_id', r.id).order('creado_en'),
  ])
  if (e1 ?? e2 ?? e3 ?? e4) throw e1 ?? e2 ?? e3 ?? e4
  const { data: firmadas } = adjuntos?.length ? await supabase.storage.from('adjuntos').createSignedUrls(adjuntos.map((a) => a.ruta), 3600) : { data: [] }
  const urls = new Map((firmadas ?? []).map((f) => [f.path, f.signedUrl]))
  const botones = r.incluida_en ? [] : r.estado === 'opcion'
    ? [{ estado: 'reservada' as const, texto: 'Reservá', solido: true }, { estado: 'descartada' as const, texto: 'Descartá' }]
    : [{ estado: 'opcion' as const, texto: r.estado === 'reservada' ? 'Pasala a opción' : 'Volver a opción' }]
  const aviso = [
    incluidas?.length ? `También se borran las ${incluidas.length} reservas incluidas.` : null,
    gasto?.pagos.length ? 'Su gasto tiene pagos: queda en Pagos como gasto sin reserva.' : null,
  ].filter(Boolean).join(' ')

  const d = r.detalles as Record<string, unknown>
  const tramos = (Array.isArray(d.tramos) ? d.tramos : []) as Record<string, string>[]
  const base = `/viajes/${viajeId}/reservas`
  const fechas = r.inicio && r.fin
    ? `${rangoCorto(r.inicio, r.fin)}${hora(r.inicio) && hora(r.inicio) !== '00:00' ? ` · ${hora(r.inicio)}` : ''}`
    : r.inicio ? rangoCorto(r.inicio, r.inicio) : null
  const frase = [TIPOS[r.tipo].etiqueta, typeof d.medio === 'string' ? MEDIOS[d.medio as keyof typeof MEDIOS] : null, fechas, r.ciudad].filter(Boolean).join(' · ')
  return (
    <div className="det" style={{ display: 'grid', gap: 12, paddingTop: 16 }}>
      <Volver href={base} texto="Reservas" />
      <Link className="btn" href={`${base}/${r.id}/editar`}>Editá la reserva</Link>
      <h1 className="title">{r.titulo}</h1>
      <p className="mute">{frase}</p>
      {r.codigo && <p>Código <span className="code">{r.codigo}</span></p>}
      {paquete && <p>Incluida en <Link className="tap" href={`${base}/${paquete.id}`}>{paquete.titulo}</Link>. Sigue el estado del paquete.</p>}
      {gasto
        ? <p><b>{formatMonto(gasto.total_cents, gasto.moneda)}</b> · <Link className="tap" href={`/viajes/${viajeId}/pagos/gasto/${gasto.id}`}>Ver el gasto en Pagos</Link></p>
        : r.precio_cents != null && r.moneda && <p><b>{formatMonto(r.precio_cents, r.moneda)}</b></p>}
      {r.proveedor && <p>Proveedor: {r.proveedor}</p>}
      {tramos.map((t, i) => (
        <p key={i} className="sm">{t.origen} → {t.destino}{t.salida && ` · sale ${t.salida.slice(11, 16)}`}{t.llegada && ` · llega ${t.llegada.slice(11, 16)}`}{t.numero && ` · ${t.numero}`}</p>
      ))}
      {Object.entries(CAMPOS_TIPO[r.tipo]).filter(([k]) => d[k]).map(([k, et]) => <p key={k}>{et}: {String(d[k])}</p>)}
      {r.incluye.length > 0 && <ul>{r.incluye.map((x) => <li key={x}>{x}</li>)}</ul>}
      {r.link && <a href={r.link} target="_blank" rel="noreferrer">{r.link}</a>}
      {r.notas && <p>{r.notas}</p>}
      <div className="sec" style={{ padding: 0 }}><h2>Adjuntos</h2></div>
      {(adjuntos ?? []).map((a) => (
        <div key={a.id} className="adjunto">
          <a href={urls.get(a.ruta) ?? undefined} target="_blank" rel="noreferrer">{a.nombre}</a>
          <BorrarAdjunto nombre={a.nombre} accion={borrarAdjunto.bind(null, viajeId, a.id)} />
        </div>
      ))}
      <SubirArchivo tipo="adjunto" viajeId={viajeId} reservaId={r.id} etiqueta="Subí un voucher o QR"
        accept="application/pdf,image/png,image/jpeg,image/webp,image/heic" alSubir={registrarAdjunto.bind(null, viajeId, r.id)} />
      {botones.length > 0 && <BotonesEstado viajeId={viajeId} reservaId={r.id} botones={botones} />}
      {r.tipo === 'paquete' && (
        <>
          <div className="sec" style={{ padding: 0 }}><h2>Incluye</h2></div>
          {(incluidas ?? []).map((i) => <Link key={i.id} href={`${base}/${i.id}`}>{i.titulo}</Link>)}
          <Link className="todo" href={`${base}/nueva?incluida_en=${r.id}`}>Agregá algo incluido</Link>
        </>
      )}
      <Confirmar titulo="Borrá la reserva" confirmar="Borrá" accion={borrarReserva.bind(null, viajeId, r.id)}
        texto={`¿Borrás ${r.titulo}? ${aviso}`.trim()} />
    </div>
  )
}
