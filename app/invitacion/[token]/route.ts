import { NextResponse } from 'next/server'
import { crearClienteServidor } from '@/lib/supabase/server'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function GET(request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const invalida = NextResponse.redirect(new URL('/?invitacion=invalida', request.url))
  if (!UUID.test(token)) return invalida
  const supabase = await crearClienteServidor()
  const { data: viajeId, error } = await supabase.rpc('unirse_a_viaje', { p_token: token })
  if (error || !viajeId) return invalida
  return NextResponse.redirect(new URL(`/viajes/${viajeId}`, request.url))
}
