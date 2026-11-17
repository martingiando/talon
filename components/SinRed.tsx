'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useLayoutEffect, useSyncExternalStore } from 'react'
import { cuandoSeGuardo, esCopia } from '@/lib/sinConexion'

// pageshow: una página que vuelve del bfcache no oyó los cambios de red mientras estuvo guardada
const EVENTOS = ['online', 'offline', 'pageshow']
const suscribir = (cambio: () => void) => {
  EVENTOS.forEach((e) => window.addEventListener(e, cambio))
  return () => EVENTOS.forEach((e) => window.removeEventListener(e, cambio))
}
const nada = () => () => {}

let refrescoEnEspera = false
/** router.refresh() sin cerrar una hoja abierta: con señal floja el pedido RSC falla a los 4 s (app/sw.ts) y Next recarga la página
 *  entera, con lo escrito. Si hay un <dialog> abierto, el refresh espera a que se cierre el último. */
export function refrescarSinPisar(router: { refresh(): void }): void {
  if (!document.querySelector('dialog[open]')) return router.refresh()
  if (refrescoEnEspera) return
  refrescoEnEspera = true
  const alCerrar = () => {
    if (document.querySelector('dialog[open]')) return
    document.removeEventListener('close', alCerrar, true)
    refrescoEnEspera = false
    router.refresh()
  }
  // close no burbujea: se escucha en la captura
  document.addEventListener('close', alCerrar, true)
}

/** Si el navegador tiene red. En el servidor y al hidratar, true. */
export function useEnLinea(): boolean {
  return useSyncExternalStore(suscribir, () => navigator.onLine, () => true)
}

/** Sin red, o viendo una copia guardada (se armó antes de que se abriera esta página). En el servidor y al hidratar, false. */
export function useSinRed(armadoEn: number): boolean {
  const enLinea = useEnLinea()
  const copia = useSyncExternalStore(nada, () => esCopia(armadoEn, performance.timeOrigin), () => false)
  return !enLinea || copia
}

/** "Sin conexión.": dice que lo que se ve es lo guardado, y con data-sin-red en <html> esconde lo que edita (.solo-red). */
export function AvisoSinRed({ armadoEn, final = 'Para cargar o cambiar algo, necesitás conexión.' }: { armadoEn: number; final?: string }) {
  const sinRed = useSinRed(armadoEn)
  const router = useRouter()
  useEffect(() => {
    if (!esCopia(armadoEn, performance.timeOrigin)) return
    // una copia no se vuelve fresca sola: al volver la red se piden los datos (con su armadoEn nuevo deja de ser copia).
    // Solo con el evento, nunca al montar: con señal débil daría vueltas. En la copia de Hoy se anotan gastos: con la hoja abierta, espera
    const alVolver = () => refrescarSinPisar(router)
    window.addEventListener('online', alVolver)
    return () => window.removeEventListener('online', alVolver)
  }, [armadoEn, router])
  useLayoutEffect(() => {
    const html = document.documentElement
    // al hidratar sinRed todavía es false: sin red, no se saca lo que puso el script del <head> antes de pintar
    html.toggleAttribute('data-sin-red', sinRed || !navigator.onLine)
    return () => html.removeAttribute('data-sin-red')
  }, [sinRed])
  if (!sinRed) return null
  // como el aviso con deshacer, el status va solo mientras se ve: con red, el status de la página es ese aviso
  return (
    <p className="offline" role="status">
      <svg className="ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 2l12 12M5.5 5.6A4 4 0 0 0 4 13h7.5M9 4.2A4 4 0 0 1 12.9 8 2.6 2.6 0 0 1 14 12.6" /></svg>
      <span><b>Sin conexión.</b> Ves lo que se guardó {cuandoSeGuardo(armadoEn)}. {final}</span>
    </p>
  )
}
