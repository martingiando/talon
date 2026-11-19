'use client'

import { useRef, useState, useTransition } from 'react'
import { rutaAdjunto, rutaPortada, revisarArchivo } from '@/lib/archivos'
import { nuevoId } from '@/lib/id'
import { achicar } from '@/lib/imagen'

type Datos = { ruta: string; nombre: string; tipo_mime: string }

export function SubirArchivo({ tipo, viajeId, reservaId, etiqueta, accept, alSubir }: {
  tipo: 'adjunto' | 'portada'
  viajeId: string
  reservaId?: string
  etiqueta: string
  accept: string
  alSubir: (d: Datos) => Promise<{ error?: string } | void>
}) {
  const entrada = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string | null>(null)
  const [pendiente, empezar] = useTransition()

  function elegir(elegido: File | undefined) {
    if (!elegido) return
    setError(null)
    empezar(async () => {
      // antes de revisar el peso: una foto de 8 MB achicada entra
      const file = elegido.type.startsWith('image/') ? await achicar(elegido) : elegido
      const malo = revisarArchivo(file, tipo)
      if (malo) { setError(malo); return }
      const id = nuevoId()
      const ruta = reservaId ? rutaAdjunto(viajeId, reservaId, id, file.name) : rutaPortada(viajeId, id, file.name)
      // supabase-js (67 KB gzip) se baja recién al subir: si no, viaja en cada página que muestra este botón
      const { crearClienteNavegador } = await import('@/lib/supabase/client')
      const { error: e } = await crearClienteNavegador().storage.from(tipo === 'adjunto' ? 'adjuntos' : 'portadas').upload(ruta, file)
      if (e) { setError('No pudimos subir el archivo. Probá de nuevo.'); return }
      // shortcut: si la action falla queda el objeto huérfano en Storage; limpiar si molesta
      const r = await alSubir({ ruta, nombre: file.name, tipo_mime: file.type })
      if (r?.error) { setError(r.error); return }
      if (entrada.current) entrada.current.value = ''
    })
  }

  return (
    <div className="subir">
      {/* el input nativo queda oculto pero enfocable: el label es el botón y su nombre */}
      <label className="btn">
        <input ref={entrada} className="vh" type="file" accept={accept} disabled={pendiente} onChange={(e) => elegir(e.target.files?.[0])} />
        {etiqueta}
      </label>
      {pendiente && <small className="sm mute" role="status">Subiendo…</small>}
      {error && <small className="err" role="alert">{error}</small>}
    </div>
  )
}
