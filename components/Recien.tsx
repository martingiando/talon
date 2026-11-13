'use client'

import { createContext, useCallback, useContext, useMemo, useState } from 'react'

export type Reciente = { gastoId: string; moneda: string; pagoId: string }
type Valor = { recien: Reciente | null; marcar: (r: Reciente) => void; limpiar: () => void }

const Contexto = createContext<Valor>({ recien: null, marcar: () => {}, limpiar: () => {} })

/** Qué pago se cargó hace un momento: el talón lo usa para animarse y las tarjetas para quedar marcadas. */
export function RecienProvider({ children }: { children: React.ReactNode }) {
  const [recien, setRecien] = useState<Reciente | null>(null)
  const limpiar = useCallback(() => setRecien(null), [])
  const valor = useMemo(() => ({ recien, marcar: setRecien, limpiar }), [recien, limpiar])
  return <Contexto value={valor}>{children}</Contexto>
}

export const useRecien = () => useContext(Contexto)
