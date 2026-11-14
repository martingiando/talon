'use client'

import { useActionState, useEffect, useState } from 'react'
import { crearClienteNavegador } from '@/lib/supabase/client'
import { Campo } from '@/components/Campo'
import { borrarGuardado } from '@/components/Guardado'
import { entrarConCodigo, pedirLink } from './acciones'

const ERRORES: Record<string, string> = {
  link: 'Ese link ya se usó o venció. Pedí otro.',
  google: 'No pudimos entrar con Google. Probá de nuevo o pedí un link por mail.',
}

export function FormularioLogin({ next, error }: { next: string; error?: string }) {
  const [estado, accion, pendiente] = useActionState(pedirLink, { enviado: false })
  const [estadoCodigo, accionCodigo, pendienteCodigo] = useActionState(entrarConCodigo, {})
  const [errorGoogle, setErrorGoogle] = useState<string>()
  const mensaje = errorGoogle ?? estado.error ?? (error ? ERRORES[error] : undefined)
  // a /login solo se llega sin sesión: lo guardado en el teléfono ya no es de nadie
  useEffect(() => { void borrarGuardado() }, [])

  async function conGoogle() {
    const { error } = await crearClienteNavegador().auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${location.origin}/auth/callback?next=${encodeURIComponent(next)}` },
    })
    if (error) setErrorGoogle(error.message)
  }

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      {mensaje && <p className="err" role="alert">{mensaje}</p>}
      <button type="button" className="btn solid wide" onClick={conGoogle}>Seguí con Google</button>
      <p className="mute sm">O te mandamos un link a tu mail</p>
      <form action={accion} style={{ display: 'grid', gap: 12 }}>
        <input type="hidden" name="next" value={next} />
        <label className="field">
          <span>Tu mail</span>
          <input type="email" name="email" autoComplete="email" required />
        </label>
        <button className="btn wide" disabled={pendiente}>Mandame el link</button>
      </form>
      {estado.enviado && (
        <>
          <p role="status">Listo. Revisá tu mail: el link vale una hora.</p>
          <p className="mute sm">¿Estás en la app instalada? Escribí el código que viene en el mail.</p>
          <form action={accionCodigo} style={{ display: 'grid', gap: 12 }}>
            <input type="hidden" name="email" value={estado.email} />
            <input type="hidden" name="next" value={next} />
            <Campo etiqueta="Código del mail" name="codigo" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required />
            <button className="btn wide" disabled={pendienteCodigo}>Entrá con el código</button>
            {estadoCodigo.error && <p className="err" role="alert">{estadoCodigo.error}</p>}
          </form>
        </>
      )}
    </div>
  )
}
