import Link from 'next/link'
import { Barra } from '@/components/Barra'

export default function NoEncontrado() {
  return (
    <>
      <Barra />
      <main className="wrap">
        <div className="pass"><div className="main">
          <h1 className="title">No encontramos esto.</h1>
          <p className="mute">Puede que lo hayan eliminado o que el link esté mal.</p>
          <Link className="btn solid" href="/">Volvé a Mis viajes</Link>
        </div></div>
      </main>
    </>
  )
}
