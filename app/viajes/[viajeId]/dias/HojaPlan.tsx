'use client'

import { useParams, useRouter } from 'next/navigation'
import { startTransition, useActionState, useEffect, useRef, useState } from 'react'
import { Campo } from '@/components/Campo'
import { CampoFecha } from '@/components/Fecha'
import { CampoHora } from '@/components/Hora'
import { ordenAlFinal, type Dia, type PlanVista } from '@/lib/dias/armar'
import { TIPOS } from '@/lib/reservas/tipos'
import type { TipoReserva } from '@/lib/supabase/filas'
import { borrarPlan, editarPlan, restaurarPlan, type EstadoPlan } from './acciones'

/** Una reserva para el select: `paquete` es el título del paquete que la incluye. */
export type ReservaOpcion = { id: string; titulo: string; tipo: TipoReserva; inicio: string | null; fin: string | null; paquete: string | null; reservada: boolean }
/** A dónde vuelve el foco al cerrar: `hacia` es el día donde quedó el plan, o null si se borró. */
export type Cierre = { hacia: string | null }
type Avisar = (texto: string, deshacer?: () => Promise<void>) => void

const SIN_RED = 'No pudimos conectarnos. Probá de nuevo.'
const cubre = (r: ReservaOpcion, dia: string) => !!r.inicio && r.inicio.slice(0, 10) <= dia && dia <= (r.fin ?? r.inicio).slice(0, 10)

export function HojaPlan({ plan, dias, fuera, reservas, viaje, abierta, onCerrar, alAvisar }: {
  plan: PlanVista | null; dias: Dia[]; fuera: Dia[]; reservas: ReservaOpcion[]; viaje: { inicio: string; fin: string }
  abierta: boolean; onCerrar: (c?: Cierre) => void; alAvisar: Avisar
}) {
  const dialogo = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = dialogo.current
    if (!d) return
    if (abierta && !d.open) { d.showModal(); d.querySelector<HTMLInputElement>('[name=titulo]')?.focus() }
    if (!abierta && d.open) d.close()
  }, [abierta])
  return (
    // onClose también salta al cerrarse por código: solo cuenta si la hoja seguía abierta (Escape)
    <dialog ref={dialogo} className="sheet" aria-labelledby="hoja-plan" onClose={() => abierta && onCerrar()}>
      {/* El cuerpo se monta al abrir: cada apertura arranca con estado nuevo. */}
      {abierta && plan && <Cuerpo key={plan.id} plan={plan} dias={dias} fuera={fuera} reservas={reservas} viaje={viaje} onCerrar={onCerrar} alAvisar={alAvisar} />}
    </dialog>
  )
}

function Cuerpo({ plan, dias, fuera, reservas, viaje, onCerrar, alAvisar }: {
  plan: PlanVista; dias: Dia[]; fuera: Dia[]; reservas: ReservaOpcion[]; viaje: { inicio: string; fin: string }
  onCerrar: (c?: Cierre) => void; alAvisar: Avisar
}) {
  const { viajeId } = useParams<{ viajeId: string }>()
  const router = useRouter()
  const [hora, setHora] = useState(plan.hora ?? '')
  const [dia, setDia] = useState(plan.dia)
  const [reserva, setReserva] = useState(plan.reservaId ?? '')
  const [errorBorrar, setErrorBorrar] = useState('')
  const [borrando, setBorrando] = useState(false)

  const [estado, enviar, pending] = useActionState<EstadoPlan, FormData>(async (prev, form) => {
    const r = await editarPlan(viajeId, plan.id, prev, form).catch((): EstadoPlan => ({ ok: false, error: SIN_RED }))
    if (!r?.ok) return r
    router.refresh()
    onCerrar({ hacia: String(form.get('dia')) })
    alAvisar(r.aviso)
    return r
  }, null)

  async function borrar() {
    setBorrando(true)
    const r = await borrarPlan(viajeId, plan.id).catch(() => ({ ok: false as const, error: SIN_RED }))
    setBorrando(false)
    if (!r.ok) { setErrorBorrar(r.error); return }
    router.refresh()
    onCerrar({ hacia: null })
    alAvisar(r.aviso, async () => {
      const b = await restaurarPlan(viajeId, r.plan)
      // al rechazar, el aviso conserva Deshacer y dice "No pudimos deshacerlo. Probá de nuevo."
      if (!b.ok) throw new Error(b.error)
      router.refresh()
    })
  }

  // El plan va al final del día si cambió de día o perdió su hora (ya no tiene dónde ubicarse); si no, conserva su lugar.
  const destino = [...dias, ...fuera].find((d) => d.fecha === dia) ?? { fecha: dia, ciudad: null, dentro: false, items: [] }
  const orden = dia !== plan.dia || (plan.hora && !hora) ? ordenAlFinal(destino, plan.id) : plan.orden
  // las reservadas, y la que este plan ya tiene aunque haya dejado de estarlo: así guardar no lo desvincula
  const porInicio = reservas.filter((r) => r.reservada || r.id === plan.reservaId).sort((a, b) => (a.inicio === b.inicio ? 0 : a.inicio === null ? 1 : b.inicio === null ? -1 : a.inicio.localeCompare(b.inicio)))
  const opciones = [...porInicio.filter((r) => cubre(r, dia)), ...porInicio.filter((r) => !cubre(r, dia))]
  const errores = estado && !estado.ok ? estado.errores ?? {} : {}
  // con errores de campo, cada uno va en su campo; el general es el que no tiene campo
  const error = errorBorrar || (estado && !estado.ok ? (estado.errores ? errores.orden : estado.error) : '')

  return (
    <form className="panel" noValidate onSubmit={(ev) => { ev.preventDefault(); setErrorBorrar(''); const f = new FormData(ev.currentTarget); startTransition(() => enviar(f)) }}>
      <div className="head">
        <h2 className="title" id="hoja-plan">Editá el plan</h2>
        <button type="button" className="x" aria-label="Cerrar" onClick={() => onCerrar()}>
          <svg className="ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" /></svg>
        </button>
      </div>
      <input type="hidden" name="orden" value={orden} />
      <Campo etiqueta="Título" name="titulo" defaultValue={plan.titulo} autoComplete="off" error={errores.titulo} />
      <div className="pair hd">
        <CampoHora etiqueta="Hora (opcional)" name="hora" value={hora} onChange={setHora} error={errores.hora} />
        <CampoFecha etiqueta="Día" name="dia" value={dia} onChange={setDia} mesInicial={viaje.inicio} error={errores.dia} />
      </div>
      <Campo etiqueta="Lugar (opcional)" name="lugar" defaultValue={plan.lugar ?? ''} autoComplete="off" error={errores.lugar} />
      <label className="field"><span>Notas (opcional)</span>
        <textarea name="notas" defaultValue={plan.notas ?? ''} aria-invalid={errores.notas ? true : undefined} />
        {errores.notas && <small role="alert">{errores.notas}</small>}</label>
      <label className="field"><span>De qué reserva es (opcional)</span>
        <select name="reserva_id" value={reserva} onChange={(ev) => setReserva(ev.target.value)} aria-invalid={errores.reserva_id ? true : undefined}>
          <option value="">Ninguna</option>
          {opciones.map((r) => <option key={r.id} value={r.id}>{r.titulo} ({r.paquete ? `en ${r.paquete}` : TIPOS[r.tipo].etiqueta})</option>)}
        </select>
        {errores.reserva_id && <small role="alert">{errores.reserva_id}</small>}</label>
      {error && <p className="err" role="alert">{error}</p>}
      <div className="foot">
        <button type="button" className="btn" onClick={() => onCerrar()}>Cancelar</button>
        <button type="button" className="btn" disabled={borrando || pending} onClick={borrar}>Eliminá el plan</button>
        <button type="submit" className="btn solid" disabled={pending || borrando}>Guardá los cambios</button>
      </div>
    </form>
  )
}
