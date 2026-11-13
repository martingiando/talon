import type { Metadata } from 'next'
import { destinoSeguro } from '@/lib/destino'
import { FormularioLogin } from './FormularioLogin'

export const metadata: Metadata = { title: 'Entrá · Talón' }

export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next, error } = await searchParams
  return (
    <main className="wrap">
      <section className="pass">
        <div className="main" style={{ padding: 24, gap: 16 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/talon-mark.svg" alt="Talón" width={40} height={40} />
          <h1 className="title">Entrá a Talón</h1>
          <FormularioLogin next={destinoSeguro(next)} error={error} />
        </div>
      </section>
    </main>
  )
}
