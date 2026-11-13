import { describe, expect, it } from 'vitest'
import { revisarArchivo, rutaAdjunto, rutaPortada, sanear } from './archivos'

describe('archivos', () => {
  it('sanear', () => {
    expect(sanear('Voucher Señor José (1).PDF')).toBe('voucher-senor-jose-1.pdf')
  })
  it('rutas', () => {
    expect(rutaAdjunto('v', 'r', 'i', 'A B.pdf')).toBe('v/r/i-a-b.pdf')
    expect(rutaPortada('v', 'i', 'Foto.JPG')).toBe('v/i-foto.jpg')
  })
  it('revisarArchivo', () => {
    expect(revisarArchivo({ size: 11e6, type: 'application/pdf' }, 'adjunto')).toBe('Ese archivo pesa más de 10 MB.')
    expect(revisarArchivo({ size: 1e3, type: 'text/plain' }, 'adjunto')).toBe('Subí un PDF o una imagen.')
    expect(revisarArchivo({ size: 6e6, type: 'image/jpeg' }, 'portada')).toBe('La portada puede pesar hasta 5 MB.')
    expect(revisarArchivo({ size: 1e3, type: 'image/png' }, 'portada')).toBeNull()
  })
})
