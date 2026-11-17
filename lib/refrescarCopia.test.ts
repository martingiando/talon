import { afterEach, describe, expect, it, vi } from 'vitest'
import { guardarViaje, refrescarCopia } from '@/components/Guardado'

// La caché del teléfono y la red, de mentira: lo justo para guardar() y refrescarCopia().
function cacheDeMentira() {
  const datos = new Map<string, string>()
  const ruta = (u: string | { url: string }) => new URL(typeof u === 'string' ? u : u.url, 'http://x').pathname
  const cache = {
    match: async (u: string) => (datos.has(ruta(u)) ? new Response(datos.get(ruta(u))) : undefined),
    put: async (u: string, r: Response) => { datos.set(ruta(u), await r.text()) },
    keys: async () => [...datos.keys()].map((p) => ({ url: `http://x${p}` })),
    delete: async (u: { url: string }) => datos.delete(ruta(u)),
  }
  return { datos, caches: { open: async () => cache, delete: async () => true } }
}

afterEach(() => vi.unstubAllGlobals())

describe('refrescarCopia', () => {
  it('espera el guardado del viaje en marcha: una copia vieja no pisa a la nueva', async () => {
    const url = '/viajes/v/valija'
    const { datos, caches } = cacheDeMentira()
    datos.set(url, 'la de antes')
    let soltarVieja: (r: Response) => void = () => {}
    let pedidosValija = 0
    vi.stubGlobal('caches', caches)
    vi.stubGlobal('navigator', { onLine: true })
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {}, removeItem: () => {} })
    vi.stubGlobal('window', new EventTarget())
    vi.stubGlobal('fetch', async (u: string) => {
      if (u.startsWith('/api/guardar')) return Response.json({ usuarioId: 'u', viajeId: 'v', urls: [url] })
      // el guardado del viaje la pidió antes del tilde y la respuesta llega tarde; la de refrescarCopia ya trae el tilde
      return ++pedidosValija === 1 ? new Promise<Response>((r) => { soltarVieja = r }) : new Response('con el tilde')
    })

    const guardado = guardarViaje()
    await vi.waitFor(() => expect(pedidosValija).toBe(1))
    const refresco = refrescarCopia(url)
    await new Promise((r) => setTimeout(r, 0))
    soltarVieja(new Response('sin el tilde'))
    await Promise.all([guardado, refresco])

    expect(datos.get(url)).toBe('con el tilde')
  })
})
