'use client'

import { startTransition, useActionState, useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { borrarGuardado } from '@/components/Guardado'
import { Turnstile, type TurnstileInstance } from '@marsidev/react-turnstile'
import { entrarConCodigo, pedirCodigo, type EstadoPedido } from './entrar'

const datos = (campos: Record<string, string>) => {
  const f = new FormData()
  for (const [k, v] of Object.entries(campos)) f.set(k, v)
  return f
}

/** El pase de entrada: arriba qué es Talón (children), pasando la perforación el mail y el código. Con otra `clase`, solo los pasos (la portada). */
export function FormularioLogin({ next, clase = 'pase-entrada', children }: { next: string; clase?: string; children?: ReactNode }) {
  const captcha = useRef<TurnstileInstance>(null)
  const [envio, pedir, pidiendo] = useActionState(async (prev: EstadoPedido, form: FormData) => {
    // el token vence a los 5 minutos y Cloudflare lo renueva solo, pero la librería sigue creyendo que lo tiene:
    // sin token a mano se pide otro, si no getResponsePromise falla al instante
    const c = captcha.current
    if (c && (!c.getResponse() || c.isExpired())) c.reset()
    // si Cloudflare no carga (bloqueador, señal floja), a los 15 s avisa en vez de quedar en "Enviando…"
    const token = await c?.getResponsePromise(15_000).catch(() => null) ?? null
    const r = await pedirCodigo(prev, form, token)
    captcha.current?.reset() // cada token sirve una vez: el reenvío necesita otro
    return r
  }, { enviado: false })
  // "Cambiá el mail" vale para el envío que se ve: cuando llega otro, el paso 1 se vuelve a plegar solo
  const [cambiandoDe, setCambiandoDe] = useState<typeof envio>()
  const cambiando = cambiandoDe === envio
  const campoMail = useRef<HTMLInputElement>(null)
  const activo = envio.enviado && !cambiando
  const enviadoA = useId() // la portada tiene dos formularios
  // a /login solo se llega sin sesión: lo guardado en el teléfono ya no es de nadie
  useEffect(() => { void borrarGuardado() }, [])
  useEffect(() => { if (cambiando) campoMail.current?.focus() }, [cambiando])

  return (
    <div className={clase}>
      {children}
      <div className="pasos">
        {activo ? (
          <div className="paso plegado">
            <p id={enviadoA} role="status">
              {(envio.veces ?? 1) > 1 ? 'Te mandamos otro código a' : 'Te mandamos un código a'} <b>{envio.email}</b>
            </p>
            <button type="button" className="linkbtn" onClick={() => setCambiandoDe(envio)}>Cambiá el mail</button>
          </div>
        ) : (
          // un <form action> no controlado: si falla, React lo resetea al defaultValue, que es el mail que volvió
          // con el error. Necesita JS: el captcha corre en el navegador
          <form className="paso" action={pedir}>
            <label className="field">
              <span><span aria-hidden="true">1. </span>Tu mail</span>
              <input ref={campoMail} type="email" name="email" autoComplete="email" autoCapitalize="none" spellCheck={false} required
                defaultValue={envio.email} aria-invalid={envio.error ? true : undefined} />
            </label>
            {envio.error && <p className="err" role="alert">{envio.error}</p>}
            <button className="btn solid wide alto" disabled={pidiendo}>{pidiendo ? 'Enviando…' : 'Mandame el código'}</button>
          </form>
        )}
        {/* un envío nuevo (otro mail u otro código) arranca el paso 2 de cero */}
        <PasoCodigo key={`${envio.email}·${envio.veces}`} email={envio.email ?? ''} next={next} activo={activo} enviadoA={enviadoA}>
          {activo && envio.error && <p className="err" role="alert">{envio.error}</p>}
          {activo && (
            <p className="mute sm">
              ¿No te llegó? Fijate en spam o{' '}
              <button type="button" className="linkbtn enlinea" disabled={pidiendo} onClick={() => startTransition(() => pedir(datos({ email: envio.email! })))}>
                {pidiendo ? 'mandando…' : 'mandalo de nuevo'}
              </button>
            </p>
          )}
        </PasoCodigo>
        {/* montado siempre, fuera del paso 1: el reenvío del paso 2 también necesita un token. Solo se ve si pide algo */}
        <Turnstile ref={captcha} siteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? ''} options={{ appearance: 'interaction-only', language: 'es' }} />
      </div>
    </div>
  )
}

/** Seis casillas sobre un input real: así andan pegar, el autocompletado del código y el lector de pantalla. */
function PasoCodigo({ email, next, activo, enviadoA, children }: { email: string; next: string; activo: boolean; enviadoA: string; children: ReactNode }) {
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
            value={codigo} aria-describedby={activo ? enviadoA : undefined} aria-invalid={entrada.error ? true : undefined}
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
