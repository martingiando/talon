import { esDia } from '@/lib/dias/leer'
import { urlsAGuardar, viajeAGuardar, type ListaGuardar } from '@/lib/sinConexion'
import { crearClienteServidor, usuarioActual } from '@/lib/supabase/server'

const SIN_CACHE = { 'Cache-Control': 'no-store' }

export async function GET(request: Request) {
  const hoy = new URL(request.url).searchParams.get('hoy') ?? ''
  if (!esDia(hoy)) return new Response('Día inválido', { status: 400, headers: SIN_CACHE })
  const usuario = await usuarioActual()
  if (!usuario) return new Response('No autorizado', { status: 401, headers: SIN_CACHE })

  const supabase = await crearClienteServidor()
  // Desde integrantes, como Mis viajes: sin filtro, la regla de seguridad revisa cada viaje de la base.
  const { data: filas, error } = await supabase.from('integrantes').select('viajes(id, inicio, fin)').eq('usuario_id', usuario.id)
  if (error) return new Response('Error', { status: 500, headers: SIN_CACHE })
  const viajeId = viajeAGuardar(filas.map((f) => f.viajes), hoy)

  let reservas: { id: string; estado: string }[] = []
  let adjuntos: { id: string; reserva_id: string }[] = []
  if (viajeId) {
    const [r, a] = await Promise.all([
      supabase.from('reservas').select('id, estado').eq('viaje_id', viajeId),
      supabase.from('adjuntos').select('id, reserva_id').eq('viaje_id', viajeId),
    ])
    if (r.error || a.error) return new Response('Error', { status: 500, headers: SIN_CACHE })
    reservas = r.data
    adjuntos = a.data
  }
  const lista: ListaGuardar = { usuarioId: usuario.id, viajeId, urls: urlsAGuardar(viajeId, reservas, adjuntos) }
  return Response.json(lista, { headers: SIN_CACHE })
}
