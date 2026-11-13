import { Barra } from '@/components/Barra'
import { crearViaje } from '../acciones'
import { FormularioViaje } from '../FormularioViaje'

export default function NuevoViaje() {
  return (
    <>
      <Barra />
      <main className="wrap">
        <h1 className="title">Creá un viaje</h1>
        <FormularioViaje accion={crearViaje} boton="Creá el viaje" />
      </main>
    </>
  )
}
