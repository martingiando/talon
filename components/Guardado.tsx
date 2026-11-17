'use client'

import { usePathname } from 'next/navigation'
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { hoyDispositivo } from '@/lib/fechas'
import { CACHE_VIAJE, CLAVE_REGISTRO, EVENTO_GUARDADO, guardable, type ListaGuardar, type Registro } from '@/lib/sinConexion'

const DIEZ_MINUTOS = 10 * 60_000

const crudo = (): string | null => {
  try { return localStorage.getItem(CLAVE_REGISTRO) } catch { return null }
}
const leer = (raw: string | null): Registro | null => {
  try { return raw ? JSON.parse(raw) : null } catch { return null }
}
const avisar = () => window.dispatchEvent(new Event(EVENTO_GUARDADO))

let enMarcha: Promise<void> | null = null
// shortcut: una navegación dura reinicia el freno de intentos; si molesta, pasarlo a sessionStorage
let ultimoIntento = -Infinity

async function guardar(): Promise<void> {
  if (typeof caches === 'undefined' || !navigator.onLine) return
  void navigator.storage?.persist?.()?.catch(() => {}) // que el navegador no la borre cuando le falta lugar
  const inicio = Date.now() // solo una copia que empezó después de subir un gasto lo trae
  const res = await fetch(`/api/guardar?hoy=${hoyDispositivo()}`)
  // sesión vencida: /login (redirigido) o 401. No se toca nada de lo guardado
  if (!guardable(res) || !res.headers.get('content-type')?.includes('application/json')) return
  const lista: ListaGuardar = await res.json()

  const previo = leer(crudo())
  if (previo && previo.usuarioId !== lista.usuarioId) await caches.delete(CACHE_VIAJE) // lo de otra cuenta, entero
  const cache = await caches.open(CACHE_VIAJE)
  const urls = new Set(lista.urls)
  for (const req of await cache.keys()) if (!urls.has(new URL(req.url).pathname)) await cache.delete(req)
  let completo = true // todas las páginas de esta vuelta: si no, el pie diría "Guardado" sin estarlo
  const bajar = async (url: string) => {
    const archivo = url.endsWith('/archivo') // un archivo que falla lo dice su adjunto, no el pie
    try {
      if (archivo && (await cache.match(url, { ignoreVary: true }))) return // un archivo no cambia
      const r = await fetch(url)
      if (guardable(r)) await cache.put(url, r)
      else if (!archivo) completo = false
    } catch {
      // ese no bajó: queda lo que había y siguen los demás
      if (!archivo) completo = false
    }
  }
  // de a 3 a la vez: de a uno, cada pedido esperaba la ida y vuelta del anterior
  const cola = [...lista.urls]
  const hilo = async () => { while (cola.length) await bajar(cola.shift()!) }
  await Promise.all([hilo(), hilo(), hilo()])
  if (completo) {
    const registro: Registro = { usuarioId: lista.usuarioId, viajeId: lista.viajeId, en: inicio }
    localStorage.setItem(CLAVE_REGISTRO, JSON.stringify(registro))
  }
  avisar()
}

/** Guarda en el teléfono el viaje en curso (o el próximo). Si ya hay un guardado en marcha, espera ese. */
export function guardarViaje(): Promise<void> {
  enMarcha ??= guardar().catch(() => {}).finally(() => { enMarcha = null })
  return enMarcha
}

let alDia: Promise<void> = Promise.resolve()
/** Vuelve a bajar la copia de una página que ya está guardada, para que sin señal se vea el último cambio y no el del
 *  último guardado del viaje (hasta 10 minutos antes). En fila: una copia vieja no pisa a una nueva. */
export function refrescarCopia(url: string): Promise<void> {
  alDia = alDia.then(async () => {
    try {
      await enMarcha // si el guardado del viaje ya pidió esta página, su copia es anterior al cambio: que termine primero
      if (typeof caches === 'undefined') return
      const cache = await caches.open(CACHE_VIAJE)
      if (!(await cache.match(url, { ignoreVary: true }))) return // solo lo que ya se guardó
      const r = await fetch(url)
      if (guardable(r)) await cache.put(url, r)
    } catch {} // sin red queda la que había
  })
  return alDia
}

/** Borra la caché talon-viaje y el registro, y avisa con EVENTO_GUARDADO. */
export async function borrarGuardado(): Promise<void> {
  await enMarcha // que un guardado a medias no vuelva a llenar la caché después de borrarla
  try { if (typeof caches !== 'undefined') await caches.delete(CACHE_VIAJE) } catch {}
  try { localStorage.removeItem(CLAVE_REGISTRO) } catch {}
  avisar()
}

const suscribir = (cambio: () => void) => {
  window.addEventListener(EVENTO_GUARDADO, cambio)
  return () => window.removeEventListener(EVENTO_GUARDADO, cambio)
}

/** Qué viaje se guardó y cuándo. undefined mientras hidrata. */
export function useRegistro(): Registro | null | undefined {
  // el texto crudo y no el objeto: useSyncExternalStore compara con ===
  const raw = useSyncExternalStore(suscribir, crudo, () => undefined)
  return useMemo(() => (raw === undefined ? undefined : leer(raw)), [raw])
}

/** Cuáles de estas URLs están en talon-viaje. null mientras mira. */
export function useGuardados(urls: string[]): Set<string> | null {
  const [guardados, setGuardados] = useState<Set<string> | null>(null)
  const clave = urls.join('\n')
  useEffect(() => {
    let vigente = true
    const mirar = async () => {
      const lista = clave ? clave.split('\n') : []
      let si: string[] = []
      try {
        if (typeof caches !== 'undefined') {
          const cache = await caches.open(CACHE_VIAJE)
          si = (await Promise.all(lista.map(async (u) => ((await cache.match(u, { ignoreVary: true })) ? u : '')))).filter(Boolean)
        }
      } catch {}
      if (vigente) setGuardados(new Set(si))
    }
    void mirar()
    window.addEventListener(EVENTO_GUARDADO, mirar)
    return () => {
      vigente = false
      window.removeEventListener(EVENTO_GUARDADO, mirar)
    }
  }, [clave])
  return guardados
}

/** Guarda el viaje al abrir cada página y al volver la conexión, como mucho cada 10 minutos. Va en el layout raíz. */
export function Guardado(): null {
  const pathname = usePathname()
  useEffect(() => {
    if (process.env.NODE_ENV === 'development') return
    const correr = () => {
      const reg = leer(crudo())
      const edad = reg ? Date.now() - reg.en : Infinity
      // edad < 0: el reloj del teléfono volvió para atrás
      if (navigator.onLine && (edad >= DIEZ_MINUTOS || edad < 0) && Date.now() - ultimoIntento >= DIEZ_MINUTOS) {
        ultimoIntento = Date.now()
        void guardarViaje()
      }
    }
    // service worker nuevo: las copias apuntan a archivos que ya no están, se guarda de nuevo sin frenos
    const nuevoSW = () => void guardarViaje() // sin sesión no guarda nada: /api/guardar no es guardable
    correr()
    window.addEventListener('online', correr)
    navigator.serviceWorker?.addEventListener('controllerchange', nuevoSW)
    return () => {
      window.removeEventListener('online', correr)
      navigator.serviceWorker?.removeEventListener('controllerchange', nuevoSW)
    }
  }, [pathname])
  return null
}
