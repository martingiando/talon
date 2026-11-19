import type { Metadata } from 'next'
import { CabezaPase } from '@/components/CabezaPase'
import { hoyISO } from '@/lib/fechas'
import { alIrme } from '@/lib/integrantes'
import { misViajesConIntegrantes, usuarioActual } from '@/lib/supabase/server'
import { BorrarCuenta } from './BorrarCuenta'

export const metadata: Metadata = { title: 'Borrar tu cuenta' }

export default async function Borrar() {
  const usuario = await usuarioActual()
  const hoy = hoyISO()
  const viajes = (await misViajesConIntegrantes()).map((v) => ({
    id: v.viaje.id,
    nombre: v.viaje.nombre,
    al: alIrme(v.viaje, v.integrantes, v.yo, hoy),
  }))
  return (
    <main className="entrada">
      <div className="pase-entrada">
        <CabezaPase titulo="Borrar tu cuenta" bajada="Se borra en el momento y no se puede deshacer." />
        <BorrarCuenta viajes={viajes} usuarioId={usuario?.id ?? ''} />
      </div>
    </main>
  )
}
