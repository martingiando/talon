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
        <Volver href="/" texto="Mis viajes" />
        <h1 className="title titulo-form">Creá un viaje</h1>
        <FormularioViaje accion={crearViaje} boton="Creá el viaje" cancelar="/" />
      </main>
    </>
  )
}
