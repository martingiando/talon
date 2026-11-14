'use client'

import { startTransition, useActionState, useEffect, useRef, useState, type ReactNode } from 'react'
import { crearClienteNavegador } from '@/lib/supabase/client'
import { borrarGuardado } from '@/components/Guardado'
import { entrarConCodigo, pedirLink } from './acciones'

const ERRORES: Record<string, string> = {
  link: 'Ese link ya se usó o venció. Pedí un código nuevo.',
  google: 'No pudimos entrar con Google. Probá de nuevo o entrá con tu mail.',
}

const datos = (campos: Record<string, string>) => {
  const f = new FormData()
  for (const [k, v] of Object.entries(campos)) f.set(k, v)
  return f
}

/** El pase de entrada: arriba qué es Talón (children), pasando la perforación el mail y el código. */
export function FormularioLogin({ next, error, children }: { next: string; error?: string; children: ReactNode }) {
  const [envio, pedir, pidiendo] = useActionState(pedirLink, { enviado: false })
  // "Cambiá el mail" vale para el envío que se ve: cuando llega otro, el paso 1 se vuelve a plegar solo
  const [cambiandoDe, setCambiandoDe] = useState<typeof envio>()
  const cambiando = cambiandoDe === envio
  const [errorGoogle, setErrorGoogle] = useState<string>()
  const campoMail = useRef<HTMLInputElement>(null)
  const activo = envio.enviado && !cambiando
  const aviso = errorGoogle ?? (error ? ERRORES[error] : undefined)
  // a /login solo se llega sin sesión: lo guardado en el teléfono ya no es de nadie
  useEffect(() => { void borrarGuardado() }, [])
  useEffect(() => { if (cambiando) campoMail.current?.focus() }, [cambiando])

  async function conGoogle() {
    const { error } = await crearClienteNavegador().auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${location.origin}/auth/callback?next=${encodeURIComponent(next)}` },
    })
    if (error) setErrorGoogle(ERRORES.google)
  }

  return (
    <>
      <div className="pase-entrada">
        {children}
        <div className="pasos">
          {aviso && <p className="err" role="alert">{aviso}</p>}
          {activo ? (
            <div className="paso plegado">
              <p id="enviado-a" role="status">
                {(envio.veces ?? 1) > 1 ? 'Te mandamos otro código a' : 'Te mandamos un código a'} <b>{envio.email}</b>
              </p>
              <button type="button" className="linkbtn" onClick={() => setCambiandoDe(envio)}>Cambiá el mail</button>
            </div>
          ) : (
            // un <form action> no controlado: anda aunque el JS todavía no haya cargado, y si falla, React lo
            // resetea al defaultValue, que es el mail que volvió con el error
            <form className="paso" action={pedir}>
              <input type="hidden" name="next" value={next} />
              <label className="field">
                <span><span aria-hidden="true">1. </span>Tu mail</span>
                <input ref={campoMail} type="email" name="email" autoComplete="email" autoCapitalize="none" spellCheck={false} required
                  defaultValue={envio.email} aria-invalid={envio.error ? true : undefined} />
              </label>
              {envio.error && <p className="err" role="alert">{envio.error}</p>}
              <button className="btn solid wide alto" disabled={pidiendo}>{pidiendo ? 'Mandando…' : 'Mandame el código'}</button>
            </form>
          )}
          {/* un envío nuevo (otro mail u otro código) arranca el paso 2 de cero */}
          <PasoCodigo key={`${envio.email}·${envio.veces}`} email={envio.email ?? ''} next={next} activo={activo}>
            {activo && envio.error && <p className="err" role="alert">{envio.error}</p>}
            {activo && (
              <p className="mute sm">
                ¿No te llegó? Fijate en spam o{' '}
                <button type="button" className="linkbtn enlinea" disabled={pidiendo} onClick={() => startTransition(() => pedir(datos({ email: envio.email!, next })))}>
                  {pidiendo ? 'mandando…' : 'mandalo de nuevo'}
                </button>
              </p>
            )}
          </PasoCodigo>
        </div>
      </div>
      <p className="con-google"><button type="button" className="linkbtn" onClick={conGoogle}>o entrá con Google</button></p>
    </>
  )
}

/** Seis casillas sobre un input real: así andan pegar, el autocompletado del código y el lector de pantalla. */
function PasoCodigo({ email, next, activo, children }: { email: string; next: string; activo: boolean; children: ReactNode }) {
  const [entrada, entrar, entrando] = useActionState(entrarConCodigo, {})
  const [codigo, setCodigo] = useState('')
  const [foco, setFoco] = useState(false)
  const campo = useRef<HTMLInputElement>(null)
  useEffect(() => { if (activo) campo.current?.focus() }, [activo])
  // un código que no entra se borra para escribirlo de nuevo
  useEffect(() => { if (entrada.error) { setCodigo(''); campo.current?.focus() } }, [entrada])
  useEffect(() => { if (entrada.destino) location.replace(entrada.destino) }, [entrada.destino])
  const yendo = entrando || Boolean(entrada.destino)

  return (
    <div className="paso">
      <label className="field">
        <span><span aria-hidden="true">2. </span>El código que te llega</span>
        <span className="casillas">
          {Array.from({ length: 6 }, (_, i) => (
            <span key={i} aria-hidden="true" data-lleno={codigo[i] ? '' : undefined}
              data-actual={activo && foco && i === Math.min(codigo.length, 5) ? '' : undefined}>{codigo[i]}</span>
          ))}
          <input ref={campo} name="codigo" inputMode="numeric" autoComplete="one-time-code" disabled={!activo} readOnly={yendo}
            value={codigo} aria-describedby={activo ? 'enviado-a' : undefined} aria-invalid={entrada.error ? true : undefined}
            onFocus={() => setFoco(true)} onBlur={() => setFoco(false)}
            onChange={(e) => {
              // acepta "123 456" pegado: solo cuentan los números
              const v = e.target.value.replace(/\D/g, '').slice(0, 6)
              setCodigo(v)
              if (v.length === 6 && v !== codigo) startTransition(() => entrar(datos({ email, next, codigo: v })))
            }} />
        </span>
      </label>
      {activo && (entrada.error && !codigo
        ? <p className="err" role="alert">{entrada.error}</p>
        : <p className="mute sm" role="status">{yendo ? 'Entrando…' : 'Escribí los 6 números: al completarlos, entrás.'}</p>)}
      {children}
    </div>
  )
}
