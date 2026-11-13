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
  it('no deja escapar con caracteres de control', () => {
    for (const malo of ['/\t/evil.com', '/\n/evil.com', '/\r\n/evil.com', '/%5C/evil.com']) {
      const r = destinoSeguro(malo)
      expect(r.startsWith('/') && !r.startsWith('//')).toBe(true)
      expect(new URL(r, 'http://talon.invalid').origin).toBe('http://talon.invalid')
    }
    expect(destinoSeguro('/\t/evil.com')).toBe('/')
  })
  it('no deja escapar con dot segments', () => {
    for (const malo of ['/a/..//evil.com', '/.//evil.com', '/x/../\\evil.com'])
      expect(destinoSeguro(malo)).toBe('/')
  })
  it('todo destino resuelve al host de la app', () => {
    const malos = [
      null, undefined, '', 'https://evil.com', '//evil.com', '/\\evil.com', 'viajes',
      '/\t/evil.com', '/\n/evil.com', '/\r\n/evil.com', '/%5C/evil.com',
      '/a/..//evil.com', '/.//evil.com', '/x/../\\evil.com',
    ]
    for (const x of malos) expect(new URL(destinoSeguro(x), 'https://app.example').host).toBe('app.example')
  })
})
