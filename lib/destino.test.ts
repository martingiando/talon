import { describe, expect, it } from 'vitest'
import { destinoSeguro } from './destino'

describe('destinoSeguro', () => {
  it('deja pasar rutas internas', () => {
    expect(destinoSeguro('/viajes/abc?x=1')).toBe('/viajes/abc?x=1')
  })
  it('manda a / todo lo que no sea una ruta interna', () => {
    for (const malo of [null, undefined, '', 'https://evil.com', '//evil.com', '/\\evil.com', 'viajes'])
      expect(destinoSeguro(malo)).toBe('/')
  })
})
