import type { Metadata } from 'next'
import { Barra } from '@/components/Barra'
import { crearViaje } from '../acciones'
import { FormularioViaje } from '../FormularioViaje'
import { Volver } from '@/components/Volver'

export const metadata: Metadata = { title: 'Creá un viaje' }

export default function NuevoViaje() {
  return (
    <>
      <Barra />
      <main className="wrap">
        <div className="angosto">
          <Volver href="/" texto="Mis viajes" />
          <div className="sec"><h1>Creá un viaje</h1></div>
          <FormularioViaje accion={crearViaje} boton="Creá el viaje" cancelar="/" />
        </div>
      </main>
    </>
  )
}
