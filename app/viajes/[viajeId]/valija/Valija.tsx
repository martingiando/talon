'use client'

import { startTransition, useOptimistic, useState } from 'react'
import { refrescarCopia } from '@/components/Guardado'
import { useSinRed } from '@/components/SinRed'
import { nuevoId } from '@/lib/id'
import type { ValijaRow } from '@/lib/supabase/filas'
import { cuantoFalta, limpiarTexto } from '@/lib/valija'
import { agregarCosa, borrarCosa, editarCosa, tildarCosa } from './acciones'

type Cosa = Pick<ValijaRow, 'id' | 'texto' | 'hecho'>
type Cambio = { tipo: 'agregar'; cosa: Cosa } | { tipo: 'tildar'; id: string; hecho: boolean } | { tipo: 'editar'; id: string; texto: string } | { tipo: 'borrar'; id: string }
type Resultado = { ok: true } | { ok: false; error: string }
/** Corre la acción con su cambio a la vista; si falla, el cambio se deshace solo y `siFalla` recupera lo escrito. */
type Hacer = (c: Cambio, accion: () => Promise<Resultado>, siFalla?: () => void) => void

const GUARDAR = 'No pudimos guardar. Probá de nuevo.'

function aplicar(cs: Cosa[], c: Cambio): Cosa[] {
  if (c.tipo === 'agregar') return [...cs, c.cosa]
  if (c.tipo === 'borrar') return cs.filter((x) => x.id !== c.id)
  return cs.map((x) => (x.id !== c.id ? x : c.tipo === 'tildar' ? { ...x, hecho: c.hecho } : { ...x, texto: c.texto }))
}

/** Un renglón, como en el Bloc de Notas: la caja tilda y el texto se corrige ahí mismo. */
function Renglon({ viajeId, cosa, sinRed, hacer }: { viajeId: string; cosa: Cosa; sinRed: boolean; hacer: Hacer }) {
  // null: no lo están corrigiendo, se ve el texto guardado
  const [borrador, setBorrador] = useState<string | null>(null)
  const guardar = () => {
    if (borrador === null) return
    const t = limpiarTexto(borrador)
    setBorrador(null)
    // vacío no se guarda: para borrar está el botón
    if (!t || t === cosa.texto) return
    hacer({ tipo: 'editar', id: cosa.id, texto: t }, () => editarCosa(viajeId, cosa.id, t), () => setBorrador(t))
  }
  return (
    <li className={cosa.hecho ? 'cosa hecha' : 'cosa'}>
      <label className="caja">
        <input type="checkbox" aria-label={cosa.texto} checked={cosa.hecho} disabled={sinRed}
          onChange={(e) => { const hecho = e.target.checked; hacer({ tipo: 'tildar', id: cosa.id, hecho }, () => tildarCosa(viajeId, cosa.id, hecho)) }} />
      </label>
      {/* un textarea para que lo largo baje de renglón en vez de cortarse; Enter guarda, no agrega líneas */}
      <textarea className="txt" rows={1} aria-label={`Texto de ${cosa.texto}`} autoComplete="off" maxLength={80} disabled={sinRed}
        value={borrador ?? cosa.texto} onChange={(e) => setBorrador(e.target.value)} onBlur={guardar}
        onKeyDown={(e) => {
          if (e.key === 'Enter') { e.preventDefault(); guardar() }
          if (e.key === 'Escape') setBorrador(null)
        }} />
      <button type="button" className="borrar solo-red" aria-label={`Borrar ${cosa.texto}`}
        onClick={(e) => {
          // el botón desaparece con el renglón: el foco pasa al que sigue o, si no hay, al campo para agregar
          const li = e.currentTarget.closest('li')
          ;(li?.nextElementSibling?.querySelector('input') ?? li?.closest('.valija')?.querySelector<HTMLElement>('.carga input'))?.focus()
          hacer({ tipo: 'borrar', id: cosa.id }, () => borrarCosa(viajeId, cosa.id))
        }}>
        <svg className="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
      </button>
    </li>
  )
}

export function Valija({ viajeId, yo, items, armadoEn }: { viajeId: string; yo: string; items: Cosa[]; armadoEn: number }) {
  const [lista, cambiar] = useOptimistic<Cosa[], Cambio>(items, aplicar)
  const [texto, setTexto] = useState('')
  const [error, setError] = useState('')
  const sinRed = useSinRed(armadoEn)
  const cuenta = cuantoFalta(lista)

  const hacer: Hacer = (c, accion, siFalla) => {
    setError('')
    startTransition(async () => {
      cambiar(c)
      const r = await accion().catch((): Resultado => ({ ok: false, error: GUARDAR })) // sin red, la acción rechaza
      if (!r.ok) { setError(r.error); siFalla?.() }
      else void refrescarCopia(`/viajes/${viajeId}/valija`)
    })
  }

  return (
    <div className="valija">
      <div className="sec"><h1>Valija</h1>{cuenta && <span className="lbl">{cuenta}</span>}</div>
      <p className="mute sm">Solo la ves vos.</p>
      {lista.length > 0 && (
        <ul className="valija-lista">
          {lista.map((c) => <Renglon key={c.id} viajeId={viajeId} cosa={c} sinRed={sinRed} hacer={hacer} />)}
        </ul>
      )}
      {lista.length === 0 && <p className="vacia">Anotá lo que tenés que llevar y tildalo cuando lo guardes.</p>}
      {error && <p className="err" role="alert">{error}</p>}
      {/* un form: Enter (y el "Ir" del teclado del celu) lo manda; el campo no se desmonta y sigue con el foco */}
      <form className="field carga solo-red" onSubmit={(e) => {
        e.preventDefault()
        const t = limpiarTexto(texto)
        if (!t) return
        const id = nuevoId()
        setTexto('')
        hacer({ tipo: 'agregar', cosa: { id, texto: t, hecho: false } }, () => agregarCosa(viajeId, { id, integranteId: yo, texto: t }),
          () => setTexto((x) => x || t))
      }}>
        <input aria-label="Agregá algo para llevar" placeholder="Agregá algo para llevar" autoComplete="off" maxLength={80}
          value={texto} onChange={(e) => setTexto(e.target.value)} />
      </form>
    </div>
  )
}
