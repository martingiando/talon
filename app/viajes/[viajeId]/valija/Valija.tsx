'use client'

import { startTransition, useEffect, useId, useMemo, useOptimistic, useRef, useState } from 'react'
import { Confirmar } from '@/components/Confirmar'
import { refrescarCopia } from '@/components/Guardado'
import { useSinRed } from '@/components/SinRed'
import { nuevoId } from '@/lib/id'
import type { EquipajeRow, ValijaRow } from '@/lib/supabase/filas'
import { cuantoFalta, faltaEnSeccion, limpiarNombre, limpiarTexto } from '@/lib/valija'
import { agregarCosa, borrarCosa, borrarSeccion, editarCosa, renombrarSeccion, sumarSeccion, tildarCosa } from './acciones'

type Cosa = Pick<ValijaRow, 'id' | 'texto' | 'hecho' | 'seccion_id'>
type Seccion = Pick<EquipajeRow, 'id' | 'nombre'>
type Estado = { secciones: Seccion[]; cosas: Cosa[] }
type Cambio =
  | { tipo: 'agregar'; cosa: Cosa }
  | { tipo: 'tildar'; id: string; hecho: boolean }
  | { tipo: 'editar'; id: string; texto: string }
  | { tipo: 'borrar'; id: string }
  | { tipo: 'sumar'; seccion: Seccion }
  | { tipo: 'renombrar'; id: string; nombre: string }
  | { tipo: 'borrarSeccion'; id: string }
type Resultado = { ok: true } | { ok: false; error: string }
/** Corre la acción con su cambio a la vista; si falla, el cambio se deshace solo y `siFalla` recupera lo escrito. */
type Hacer = (c: Cambio, accion: () => Promise<Resultado>, siFalla?: () => void) => void
/** El aviso de error y la sección donde pasó: ahí se muestra, al lado del campo, y no abajo de todo. */
type Aviso = { texto: string; donde?: string }

const GUARDAR = 'No pudimos guardar. Probá de nuevo.'

function aplicar(e: Estado, c: Cambio): Estado {
  switch (c.tipo) {
    case 'agregar': return { ...e, cosas: [...e.cosas, c.cosa] }
    case 'borrar': return { ...e, cosas: e.cosas.filter((x) => x.id !== c.id) }
    case 'tildar': return { ...e, cosas: e.cosas.map((x) => (x.id === c.id ? { ...x, hecho: c.hecho } : x)) }
    case 'editar': return { ...e, cosas: e.cosas.map((x) => (x.id === c.id ? { ...x, texto: c.texto } : x)) }
    case 'sumar': return { ...e, secciones: [...e.secciones, c.seccion] }
    case 'renombrar': return { ...e, secciones: e.secciones.map((s) => (s.id === c.id ? { ...s, nombre: c.nombre } : s)) }
    case 'borrarSeccion': return { secciones: e.secciones.filter((s) => s.id !== c.id), cosas: e.cosas.filter((x) => x.seccion_id !== c.id) }
  }
}

/** Lo que va a tener el foco cuando se borre esta sección: la que sigue o, si no hay, "Sumar equipaje". */
const queSigue = (d: Element | null) =>
  d?.nextElementSibling?.querySelector<HTMLElement>('summary') ?? d?.closest('.valija')?.querySelector<HTMLElement>('.sumar, .nuevo input')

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
          // el botón desaparece con el renglón: el foco pasa al que sigue o, si no hay, al campo para agregar de la sección
          const li = e.currentTarget.closest('li')
          ;(li?.nextElementSibling?.querySelector('input') ?? li?.closest('details')?.querySelector<HTMLElement>('.carga input'))?.focus()
          hacer({ tipo: 'borrar', id: cosa.id }, () => borrarCosa(viajeId, cosa.id))
        }}>
        <svg className="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
      </button>
    </li>
  )
}

/** Una sección que se despliega. Abrir y cerrar lo maneja el navegador: anda sin red y no se pierde al volver a pintar. */
function Bulto({ viajeId, yo, seccion, cosas, sinRed, hacerEn, recien, error }: {
  viajeId: string; yo: string; seccion: Seccion; cosas: Cosa[]; sinRed: boolean; hacerEn: (donde: string) => Hacer; recien: boolean; error: string
}) {
  const hacer = hacerEn(seccion.id)
  const ref = useRef<HTMLDetailsElement>(null)
  const [texto, setTexto] = useState('')
  // null: no la están renombrando
  const [nombre, setNombre] = useState<string | null>(null)
  const cuenta = faltaEnSeccion(cosas)

  // la recién sumada aparece abierta y lista para anotar
  useEffect(() => {
    if (!recien || !ref.current) return
    ref.current.open = true
    ref.current.querySelector<HTMLElement>('.carga input')?.focus()
  }, [recien])

  const borrar = () => {
    const sigue = queSigue(ref.current)
    hacer({ tipo: 'borrarSeccion', id: seccion.id }, () => borrarSeccion(viajeId, seccion.id))
    // después de que se cierre la hoja de Confirmar, que devuelve el foco al botón que ya no está
    setTimeout(() => sigue?.focus(), 0)
  }
  // al cerrar el campo del nombre, el foco vuelve al botón que lo abrió (después de que React lo pinte)
  const cerrarNombre = () => {
    setNombre(null)
    setTimeout(() => ref.current?.querySelector<HTMLElement>('.acciones-seccion button')?.focus(), 0)
  }
  const renombrar = () => {
    if (nombre === null) return
    const n = limpiarNombre(nombre)
    cerrarNombre()
    if (!n || n === seccion.nombre) return
    hacer({ tipo: 'renombrar', id: seccion.id, nombre: n }, () => renombrarSeccion(viajeId, seccion.id, n), () => setNombre(n))
  }

  return (
    <details ref={ref} className="seccion">
      <summary>
        <span className="nombre">{seccion.nombre}</span>
        {cuenta && <span className="lbl">{cuenta}</span>}
      </summary>
      {cosas.length > 0 ? (
        <ul className="valija-lista">
          {cosas.map((c) => <Renglon key={c.id} viajeId={viajeId} cosa={c} sinRed={sinRed} hacer={hacer} />)}
        </ul>
      ) : <p className="vacia">Anotá lo que va acá y tildalo cuando lo guardes.</p>}
      {error && <p className="err" role="alert">{error}</p>}
      {/* un form: Enter (y el "Ir" del teclado del celu) lo manda; el campo no se desmonta y sigue con el foco */}
      <form className="field carga solo-red" onSubmit={(e) => {
        e.preventDefault()
        const t = limpiarTexto(texto)
        if (!t) return
        const id = nuevoId()
        setTexto('')
        hacer({ tipo: 'agregar', cosa: { id, texto: t, hecho: false, seccion_id: seccion.id } },
          () => agregarCosa(viajeId, { id, integranteId: yo, seccionId: seccion.id, texto: t }), () => setTexto((x) => x || t))
      }}>
        <input aria-label={`Agregá algo para llevar en ${seccion.nombre}`} placeholder="Agregá algo para llevar" autoComplete="off" maxLength={80}
          value={texto} onChange={(e) => setTexto(e.target.value)} />
      </form>
      {nombre === null ? (
        <div className="solo-red">
          <div className="acciones-seccion">
            <button type="button" className="linkbtn" aria-label={`Cambiar el nombre de ${seccion.nombre}`} onClick={() => setNombre(seccion.nombre)}>Cambiar el nombre</button>
            {cosas.length > 0 ? (
              <Confirmar titulo={`Borrar ${seccion.nombre}`} confirmar="Borrar" clase="linkbtn"
                texto={`¿Borrar ${seccion.nombre} con ${cosas.length === 1 ? 'la cosa que tiene' : `las ${cosas.length} cosas que tiene`}?`}
                accion={async () => borrar()} />
            ) : <button type="button" className="linkbtn" onClick={borrar}>Borrar {seccion.nombre}</button>}
          </div>
        </div>
      ) : (
        <form className="renombrar solo-red" onSubmit={(e) => { e.preventDefault(); renombrar() }}>
          <input aria-label={`Nombre de ${seccion.nombre}`} autoComplete="off" maxLength={40} autoFocus
            value={nombre} onChange={(e) => setNombre(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') cerrarNombre() }} />
          <button className="btn solid">Guardar</button>
          <button type="button" className="btn" onClick={cerrarNombre}>Cancelar</button>
        </form>
      )}
    </details>
  )
}

export function Valija({ viajeId, yo, secciones, items, armadoEn }: {
  viajeId: string; yo: string; secciones: Seccion[]; items: Cosa[]; armadoEn: number
}) {
  const base = useMemo<Estado>(() => ({ secciones, cosas: items }), [secciones, items])
  const [estado, cambiar] = useOptimistic<Estado, Cambio>(base, aplicar)
  const [aviso, setAviso] = useState<Aviso | null>(null)
  // null: el campo para sumar equipaje está cerrado
  const [nuevo, setNuevo] = useState<string | null>(null)
  const [recien, setRecien] = useState<string | null>(null)
  const sumarRef = useRef<HTMLButtonElement>(null)
  const sinRed = useSinRed(armadoEn)
  const idNuevo = useId()
  const cuenta = cuantoFalta(estado.cosas)

  const hacerEn = (donde?: string): Hacer => (c, accion, siFalla) => {
    setAviso(null)
    startTransition(async () => {
      cambiar(c)
      const r = await accion().catch((): Resultado => ({ ok: false, error: GUARDAR })) // sin red, la acción rechaza
      if (!r.ok) { setAviso({ texto: r.error, donde }); siFalla?.() }
      else void refrescarCopia(`/viajes/${viajeId}/valija`)
    })
  }
  const hacer = hacerEn()
  // al cerrar el campo de sumar, el foco vuelve al botón
  const cerrarNuevo = () => {
    setNuevo(null)
    setTimeout(() => sumarRef.current?.focus(), 0)
  }

  return (
    <div className="valija">
      <div className="sec"><h1>Organizá tu equipaje</h1>{cuenta && <span className="lbl">{cuenta}</span>}</div>
      <p className="mute sm">Solo lo ves vos.</p>
      {estado.secciones.length > 0 ? (
        <div className="secciones">
          {estado.secciones.map((s) => (
            <Bulto key={s.id} viajeId={viajeId} yo={yo} seccion={s} cosas={estado.cosas.filter((c) => c.seccion_id === s.id)}
              sinRed={sinRed} hacerEn={hacerEn} recien={s.id === recien} error={aviso?.donde === s.id ? aviso.texto : ''} />
          ))}
        </div>
      ) : <p className="vacia">Sumá un equipaje para empezar a anotar.</p>}
      {/* si la sección ya no está (se borró desde otro teléfono), el aviso va acá */}
      {aviso && !estado.secciones.some((s) => s.id === aviso.donde) && <p className="err" role="alert">{aviso.texto}</p>}
      {nuevo === null ? (
        <button ref={sumarRef} type="button" className="btn wide sumar solo-red" onClick={() => setNuevo('')}>
          <svg className="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>Sumar equipaje
        </button>
      ) : (
        <form className="field nuevo solo-red" onSubmit={(e) => {
          e.preventDefault()
          const n = limpiarNombre(nuevo)
          if (!n) return
          const id = nuevoId()
          setNuevo(null)
          setRecien(id)
          hacer({ tipo: 'sumar', seccion: { id, nombre: n } }, () => sumarSeccion(viajeId, { id, integranteId: yo, nombre: n }), () => setNuevo((x) => x || n))
        }}>
          <label htmlFor={idNuevo} className="lbl">Nombre del equipaje</label>
          <div className="nuevo-fila">
            <input id={idNuevo} autoComplete="off" maxLength={40} placeholder="Por ejemplo, Valija 2" autoFocus
              value={nuevo} onChange={(e) => setNuevo(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') cerrarNuevo() }} />
            <button className="btn solid">Sumar</button>
          </div>
          <button type="button" className="linkbtn" onClick={cerrarNuevo}>Cancelar</button>
        </form>
      )}
    </div>
  )
}
