import Link from 'next/link'
import { notFound } from 'next/navigation'
import { hora, rangoCorto } from '@/lib/fechas'
import { formatMonto } from '@/lib/plata'
import { CAMPOS_TIPO, MEDIOS, TIPOS } from '@/lib/reservas/tipos'
import { crearClienteServidor } from '@/lib/supabase/server'

export default async function Detalle({ params }: { params: Promise<{ viajeId: string; reservaId: string }> }) {
  const { viajeId, reservaId } = await params
  const supabase = await crearClienteServidor()
  const { data: r } = await supabase.from('reservas').select('*').eq('id', reservaId).eq('viaje_id', viajeId).maybeSingle()
  if (!r) notFound()
  const [{ data: paquete }, { data: incluidas }] = await Promise.all([
    r.incluida_en
      ? supabase.from('reservas').select('id, titulo').eq('id', r.incluida_en).maybeSingle()
      : Promise.resolve({ data: null }),
    r.tipo === 'paquete'
      ? supabase.from('reservas').select('id, titulo, tipo').eq('incluida_en', r.id).order('inicio')
      : Promise.resolve({ data: [] }),
  ])
  const d = r.detalles as Record<string, unknown>
  const tramos = (Array.isArray(d.tramos) ? d.tramos : []) as Record<string, string>[]
  const base = `/viajes/${viajeId}/reservas`
  const fechas = r.inicio && r.fin
    ? `${rangoCorto(r.inicio, r.fin)}${hora(r.inicio) && hora(r.inicio) !== '00:00' ? ` · ${hora(r.inicio)}` : ''}`
    : r.inicio ? rangoCorto(r.inicio, r.inicio) : null
  const frase = [TIPOS[r.tipo].etiqueta, typeof d.medio === 'string' ? MEDIOS[d.medio as keyof typeof MEDIOS] : null, fechas, r.ciudad].filter(Boolean).join(' · ')
  return (
    <div style={{ display: 'grid', gap: 12, paddingTop: 16 }}>
      <Link className="btn" href={`${base}/${r.id}/editar`}>Editá la reserva</Link>
      <h2 className="title">{r.titulo}</h2>
      <p className="mute">{frase}</p>
      {r.codigo && <p>Código <span className="code">{r.codigo}</span></p>}
      {paquete && <p>Incluida en <Link href={`${base}/${paquete.id}`}>{paquete.titulo}</Link>. Sigue el estado del paquete.</p>}
      {r.precio_cents != null && r.moneda && <p><b>{formatMonto(r.precio_cents, r.moneda)}</b></p>}
      {r.proveedor && <p>Proveedor: {r.proveedor}</p>}
      {tramos.map((t, i) => (
        <p key={i} className="sm">{t.origen} → {t.destino}{t.salida && ` · sale ${t.salida.slice(11, 16)}`}{t.llegada && ` · llega ${t.llegada.slice(11, 16)}`}{t.numero && ` · ${t.numero}`}</p>
      ))}
      {Object.entries(CAMPOS_TIPO[r.tipo]).filter(([k]) => d[k]).map(([k, et]) => <p key={k}>{et}: {String(d[k])}</p>)}
      {r.incluye.length > 0 && <ul>{r.incluye.map((x) => <li key={x}>{x}</li>)}</ul>}
      {r.link && <a href={r.link} target="_blank" rel="noreferrer">{r.link}</a>}
      {r.notas && <p>{r.notas}</p>}
      {r.tipo === 'paquete' && (
        <>
          <div className="sec" style={{ padding: 0 }}><h2>Incluye</h2></div>
          {(incluidas ?? []).map((i) => <Link key={i.id} href={`${base}/${i.id}`}>{i.titulo}</Link>)}
          <Link className="todo" href={`${base}/nueva?incluida_en=${r.id}`}>Agregá algo incluido</Link>
        </>
      )}
    </div>
  )
}
