/// <reference no-default-lib="true" />
/// <reference lib="esnext" />
/// <reference lib="webworker" />
import type { PrecacheEntry, SerwistGlobalConfig, SerwistPlugin } from 'serwist'
import { CacheFirst, NetworkFirst, Serwist } from 'serwist'
import { CACHE_VIAJE, guardable } from '../lib/sinConexion'

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined
  }
}
declare const self: ServiceWorkerGlobalScope

// Lo guarda la ventana (components/Guardado.tsx). Acá solo se actualiza lo que ya estaba guardado.
// guardable y no solo ok: una sesión vencida que redirige a /login no pisa la copia buena.
const soloLoGuardado: SerwistPlugin = {
  cacheWillUpdate: async ({ request, response }) =>
    guardable(response) && (await (await caches.open(CACHE_VIAJE)).match(request, { ignoreVary: true })) ? response : null,
}

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching: [
    {
      matcher: ({ request, sameOrigin }) => sameOrigin && request.mode === 'navigate',
      handler: new NetworkFirst({ cacheName: CACHE_VIAJE, networkTimeoutSeconds: 4, matchOptions: { ignoreVary: true }, plugins: [soloLoGuardado] }),
    },
    {
      matcher: ({ url, sameOrigin }) => sameOrigin && /^\/viajes\/[^/]+\/adjuntos\/[^/]+\/archivo$/.test(url.pathname),
      handler: new CacheFirst({ cacheName: CACHE_VIAJE, matchOptions: { ignoreVary: true }, plugins: [soloLoGuardado] }),
    },
    // Nada más, sin defaultCache: los pedidos RSC van a la red y sin conexión fallan como error de red,
    // así Next pasa a la navegación común y la contesta la primera regla.
  ],
  fallbacks: { entries: [{ url: '/sin-conexion', matcher: ({ request }) => request.destination === 'document' }] },
})

serwist.addEventListeners()
