'use client'

import { Suspense, use, type ComponentProps } from 'react'
import type * as Fecha from './Fecha'
import type * as Hora from './Hora'

// Fecha y hora para lo que se monta al abrir una hoja: el chunk de fechas de React Aria (105 KB gzip) se baja después
// de cargar la página y no con ella. No va next/dynamic: pide el import recién al primer render y suspende aunque el
// chunk ya esté, y React 19 tarda 300 ms en mostrar lo suspendido (la hoja abría en 500 ms en vez de 200).
type Modulo<T> = Promise<T> & { status?: 'fulfilled'; value?: T }
function diferido<T>(importar: () => Promise<T>) {
  let p: Modulo<T> | undefined
  // con status y value puestos, use() lo lee sin suspender: es el protocolo de thenables de React
  return () => (p ??= importar().then((m) => { p!.status = 'fulfilled'; p!.value = m; return m }))
}
const fecha = diferido(() => import('./Fecha'))
const hora = diferido(() => import('./Hora'))

// mientras llega, una caja del alto del campo: la hoja no salta
const Cargando = () => <div className="field" style={{ minHeight: 70 }} aria-hidden />
const ConFecha = (p: ComponentProps<typeof Fecha.CampoFecha>) => { const M = use(fecha()); return <M.CampoFecha {...p} /> }
const ConHora = (p: ComponentProps<typeof Hora.CampoHora>) => { const M = use(hora()); return <M.CampoHora {...p} /> }
export const CampoFecha = (p: ComponentProps<typeof Fecha.CampoFecha>) => <Suspense fallback={<Cargando />}><ConFecha {...p} /></Suspense>
export const CampoHora = (p: ComponentProps<typeof Hora.CampoHora>) => <Suspense fallback={<Cargando />}><ConHora {...p} /></Suspense>

// Se precarga con la página ya cargada: queda fuera del camino crítico y llega antes del primer toque.
// iOS Safari no tiene requestIdleCallback.
if (typeof window !== 'undefined') {
  const precargar = () => (window.requestIdleCallback ?? setTimeout)(() => { fecha(); hora() })
  if (document.readyState === 'complete') precargar()
  else window.addEventListener('load', precargar, { once: true })
}
