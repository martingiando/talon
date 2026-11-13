import { describe, expect, it } from 'vitest'
import { urlBase } from './sitio'

const h = (o: Record<string, string>) => ({ get: (n: string) => o[n] ?? null })

describe('urlBase', () => {
  it('prefiere SITE_URL y le saca la barra final', () => expect(urlBase(h({ origin: 'http://x' }), 'https://talon.app/')).toBe('https://talon.app'))
  it('sin SITE_URL usa origin', () => expect(urlBase(h({ origin: 'http://192.168.1.5:3000' }), '')).toBe('http://192.168.1.5:3000'))
  it('sin origin usa proto y host', () => expect(urlBase(h({ host: 'a.b', 'x-forwarded-proto': 'https' }), '')).toBe('https://a.b'))
  it('sin nada no devuelve null', () => expect(urlBase(h({}), '')).toBe('http://localhost:3000'))
})
