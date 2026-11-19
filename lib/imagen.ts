/**
 * La portada ocupa 120 px de alto y se baja en cada visita: se sube con 1600 px de ancho como mucho, en JPEG al 82%.
 * Los vouchers con foto también: con 1600 px un QR o un texto se siguen leyendo, y el plan gratuito tiene 1 GB.
 * Si el navegador no la puede leer, o queda más pesada (un PNG chico), sube la original.
 */
export async function achicar(file: File): Promise<File> {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode() // <img> respeta la orientación EXIF de las fotos del celular
    const escala = Math.min(1, 1600 / img.naturalWidth)
    const lienzo = document.createElement('canvas')
    lienzo.width = Math.round(img.naturalWidth * escala)
    lienzo.height = Math.round(img.naturalHeight * escala)
    const ctx = lienzo.getContext('2d')
    if (!ctx) return file
    ctx.fillStyle = '#fff' // JPEG no tiene transparencia: lo transparente de un PNG queda blanco y no negro
    ctx.fillRect(0, 0, lienzo.width, lienzo.height)
    ctx.drawImage(img, 0, 0, lienzo.width, lienzo.height)
    const blob = await new Promise<Blob | null>((listo) => lienzo.toBlob(listo, 'image/jpeg', 0.82))
    if (!blob || blob.size >= file.size) return file
    return new File([blob], file.name.replace(/\.[^.]*$/, '') + '.jpg', { type: 'image/jpeg' })
  } catch {
    return file
  } finally {
    URL.revokeObjectURL(url)
  }
}
