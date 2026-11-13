import { crearClienteServidor } from '@/lib/supabase/server'

export async function GET(request: Request) {
  const secreto = process.env.CRON_SECRET
  if (!secreto || request.headers.get('authorization') !== `Bearer ${secreto}`) {
    return new Response('No autorizado', { status: 401 })
  }
  const supabase = await crearClienteServidor()
  const { error } = await supabase.rpc('ping')
  if (error) return Response.json({ ok: false }, { status: 500 })
  return Response.json({ ok: true })
}
