import { TIPOS_ADJUNTO } from '@/lib/archivos'
import { UUID } from '@/lib/dias/leer'
import { crearClienteServidor } from '@/lib/supabase/server'

export async function GET(req: Request, { params }: { params: Promise<{ viajeId: string; adjuntoId: string }> }) {
  const { viajeId, adjuntoId } = await params
  const noEsta = () => new Response('No encontrado', { status: 404 })
  if (!UUID.test(viajeId) || !UUID.test(adjuntoId)) return noEsta()
  const supabase = await crearClienteServidor()
  // RLS deja ver solo los adjuntos de los viajes del usuario
  const { data: a } = await supabase.from('adjuntos').select('ruta, nombre, tipo_mime').eq('id', adjuntoId).eq('viaje_id', viajeId).maybeSingle()
  if (!a) return noEsta()
  // el archivo de un adjunto no cambia nunca (otro archivo es otro id): si el navegador ya lo tiene, no se baja de Storage
  const etag = `"${adjuntoId}"`
  const cache = { 'Cache-Control': 'private, no-cache', ETag: etag }
  if (req.headers.get('If-None-Match')?.includes(etag)) return new Response(null, { status: 304, headers: cache })
  const { data: archivo } = await supabase.storage.from('adjuntos').download(a.ruta)
  if (!archivo) return noEsta()
  return new Response(archivo, {
    headers: {
      // el tipo lo declaró el cliente al subir: solo se sirve uno conocido
      'Content-Type': TIPOS_ADJUNTO.includes(a.tipo_mime) ? a.tipo_mime : 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff',
      'Content-Disposition': `inline; filename*=UTF-8''${encodeURIComponent(a.nombre)}`,
      ...cache,
    },
  })
}
