'use client'

import { useRouter } from 'next/navigation'
import { useRef, useState, useTransition } from 'react'
import { rutaAdjunto, rutaPortada, revisarArchivo } from '@/lib/archivos'
import { nuevoId } from '@/lib/id'
import { crearClienteNavegador } from '@/lib/supabase/client'

type Datos = { ruta: string; nombre: string; tipo_mime: string }

export function SubirArchivo({ tipo, viajeId, reservaId, etiqueta, accept, alSubir }: {
  tipo: 'adjunto' | 'portada'
  viajeId: string
  reservaId?: string
  etiqueta: string
  accept: string
  alSubir: (d: Datos) => Promise<{ error?: string } | void>
}) {
  const router = useRouter()
  const entrada = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string | null>(null)
  const [pendiente, empezar] = useTransition()

  function elegir(file: File | undefined) {
    if (!file) return
    const malo = revisarArchivo(file, tipo)
    if (malo) { setError(malo); return }
    setError(null)
    empezar(async () => {
      const id = nuevoId()
      const ruta = reservaId ? rutaAdjunto(viajeId, reservaId, id, file.name) : rutaPortada(viajeId, id, file.name)
      const { error: e } = await crearClienteNavegador().storage.from(tipo === 'adjunto' ? 'adjuntos' : 'portadas').upload(ruta, file)
      if (e) { setError('No pudimos subir el archivo. Probá de nuevo.'); return }
      // shortcut: si la action falla queda el objeto huérfano en Storage; limpiar si molesta
      const r = await alSubir({ ruta, nombre: file.name, tipo_mime: file.type })
      if (r?.error) { setError(r.error); return }
      if (entrada.current) entrada.current.value = ''
      router.refresh()
    })
  }

  return (
    <label className="field">
      <span>{etiqueta}</span>
      <input ref={entrada} type="file" accept={accept} disabled={pendiente} onChange={(e) => elegir(e.target.files?.[0])} />
      {pendiente && <small role="status">Subiendo…</small>}
      {error && <small role="alert">{error}</small>}
    </label>
  )
}
