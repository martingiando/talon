export const TIPOS_ADJUNTO = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp', 'image/heic']
const TIPOS_PORTADA = ['image/png', 'image/jpeg', 'image/webp']

export const sanear = (nombre: string): string =>
  nombre.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[^a-z0-9.]+/g, '-').replace(/-*\.-*/g, '.').replace(/^-+|-+$/g, '')

export const rutaAdjunto = (viajeId: string, reservaId: string, id: string, archivo: string) =>
  `${viajeId}/${reservaId}/${id}-${sanear(archivo)}`

export const rutaPortada = (viajeId: string, id: string, archivo: string) =>
  `${viajeId}/${id}-${sanear(archivo)}`

export function revisarArchivo(f: { size: number; type: string }, tipo: 'adjunto' | 'portada'): string | null {
  if (!(tipo === 'adjunto' ? TIPOS_ADJUNTO : TIPOS_PORTADA).includes(f.type))
    return tipo === 'adjunto' ? 'Subí un PDF o una imagen.' : 'Subí una imagen PNG, JPG o WebP.'
  if (f.size > (tipo === 'adjunto' ? 10 : 5) * 1024 * 1024)
    return tipo === 'adjunto' ? 'Ese archivo pesa más de 10 MB.' : 'La portada puede pesar hasta 5 MB.'
  return null
}

export const paginaAdjunto = (viajeId: string, adjuntoId: string) => `/viajes/${viajeId}/adjuntos/${adjuntoId}`
export const archivoDe = (viajeId: string, adjuntoId: string) => `${paginaAdjunto(viajeId, adjuntoId)}/archivo`
