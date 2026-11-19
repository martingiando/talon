import type { Metadata } from 'next'
import Link from 'next/link'
import { CabezaPase } from '@/components/CabezaPase'
import { destinoTrasNombre } from '@/lib/nombre'
import { usuarioActual } from '@/lib/supabase/server'
import { FormularioNombreGeneral } from './FormularioNombreGeneral'

export const metadata: Metadata = { title: 'Tu nombre' }

export default async function Nombre({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = destinoTrasNombre((await searchParams).next)
  const usuario = await usuarioActual()
  return (
    <main className="entrada">
      <div className="pase-entrada">
        <CabezaPase titulo="¿Cómo te llamás?" bajada="Así te ven quienes viajan con vos." />
        <div className="pasos">
          <FormularioNombreGeneral next={next} nombre={usuario?.nombre ?? ''} />
        </div>
      </div>
      {/* sin nombre no hay salida: es obligatorio */}
      {usuario?.nombre && (
        <p className="pie-pase">
          <Link className="linkbtn" href={next}>Dejalo como está</Link>
          <Link className="linkbtn solo-red" href="/nombre/borrar">Borrar mi cuenta</Link>
        </p>
      )}
    </main>
  )
}
