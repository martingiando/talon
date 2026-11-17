import { notFound } from 'next/navigation'
import { AvisoSinRed } from '@/components/SinRed'
import { crearClienteServidor, usuarioActual } from '@/lib/supabase/server'
import { tituloViaje } from '@/lib/titulo'
import { Valija } from './Valija'

export async function generateMetadata({ params }: { params: Promise<{ viajeId: string }> }) {
  return tituloViaje((await params).viajeId, 'Valija')
}

export default async function PaginaValija({ params }: { params: Promise<{ viajeId: string }> }) {
  const { viajeId } = await params
  const supabase = await crearClienteServidor()
  const usuario = await usuarioActual()
  if (!usuario) notFound()
  const [{ data: yo, error: e1 }, { data: items, error: e2 }] = await Promise.all([
    supabase.from('integrantes').select('id').eq('viaje_id', viajeId).eq('usuario_id', usuario.id).maybeSingle(),
    // la RLS ya deja solo lo mío
    supabase.from('valija').select('*').eq('viaje_id', viajeId).order('creado_en').order('id'),
  ])
  const fallo = e1 ?? e2
  if (fallo) throw fallo
  if (!yo) notFound()
  const armadoEn = Date.now()
  return (
    <>
      <AvisoSinRed armadoEn={armadoEn} />
      <Valija viajeId={viajeId} yo={yo.id} items={items ?? []} armadoEn={armadoEn} />
    </>
  )
}
