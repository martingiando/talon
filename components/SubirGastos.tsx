'use client'

import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { EVENTO_COLA, leerPendientes, subirPendientes } from '@/lib/colaGastos'
import type { Pendiente } from '@/lib/gastosViaje'
import { guardarViaje } from '@/components/Guardado'
import { refrescarSinPisar } from '@/components/SinRed'

/** Los gastos anotados en el teléfono de este viaje y usuario. null mientras lee. */
export function usePendientes(viajeId: string, usuarioId: string): Pendiente[] | null {
  const [lista, setLista] = useState<Pendiente[] | null>(null)
  useEffect(() => {
    let vigente = true
    const leer = () => leerPendientes().then((ps) => vigente && setLista(ps.filter((p) => p.viajeId === viajeId && p.usuarioId === usuarioId)), () => vigente && setLista([]))
    void leer()
    window.addEventListener(EVENTO_COLA, leer)
    return () => { vigente = false; window.removeEventListener(EVENTO_COLA, leer) }
  }, [viajeId, usuarioId])
  return lista
}

/** Sube los gastos de la cola cuando hay red: al abrir cada página, al volver la conexión y al volver a la app. Va en el layout raíz. */
export function SubirGastos(): null {
  const pathname = usePathname()
  const router = useRouter()
  useEffect(() => {
    const correr = async () => {
      if (!navigator.onLine) return
      try {
        const { crearClienteNavegador } = await import('@/lib/supabase/client')
        const { data } = await crearClienteNavegador().auth.getSession()
        if (!data.session) return
        if (await subirPendientes(data.session.user.id)) {
          refrescarSinPisar(router) // mientras espera, la fila ya se ve subida por su subidoEn
          void guardarViaje() // que la copia de Hoy ya traiga el gasto
        }
      } catch {}
    }
    const alVolver = () => { if (document.visibilityState === 'visible') void correr() }
    void correr()
    window.addEventListener('online', correr)
    window.addEventListener(EVENTO_COLA, correr)
    document.addEventListener('visibilitychange', alVolver)
    return () => {
      window.removeEventListener('online', correr)
      window.removeEventListener(EVENTO_COLA, correr)
      document.removeEventListener('visibilitychange', alVolver)
    }
  }, [pathname, router])
  return null
}
