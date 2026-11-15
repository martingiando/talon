import type { Metadata } from 'next'
import { Barra } from '@/components/Barra'
import { LoGuardado } from './LoGuardado'

export const metadata: Metadata = { title: 'Sin conexión' }

// La contesta el service worker cuando una página no guardada se abre sin conexión
export default function SinConexion() {
  return (
    <>
      <Barra />
      <main className="wrap">
        <div className="pass"><div className="main">
          <h1 className="title">Esto necesita conexión</h1>
          <p className="mute">Esta página no está guardada en este dispositivo.</p>
          <LoGuardado />
        </div></div>
      </main>
    </>
  )
}
