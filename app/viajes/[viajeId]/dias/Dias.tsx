'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { flushSync } from 'react-dom'
import { RouterProvider } from 'react-aria-components'
import { Button, GridList, GridListItem } from 'react-aria-components/GridList'
import { I18nProvider } from 'react-aria-components/I18nProvider'
import { Aviso } from '@/components/Aviso'
import { minutos, ordenAlFinal, type Dia, type PlanVista } from '@/lib/dias/armar'
import { parsearRenglon } from '@/lib/dias/renglon'
import { diaCorto, juntas, rango } from '@/lib/fechas'
import { nuevoId } from '@/lib/id'
import { enLista } from '@/lib/resumen'
import { crearPlan } from './acciones'
import { HojaPlan, type Cierre, type ReservaOpcion } from './HojaPlan'

type Nuevo = { id: string; dia: string; hora: string | null; titulo: string; orden: number }
/** Un renglón de la carga rápida que todavía no volvió del servidor (o que no se guardó). */
type Pendiente = Nuevo & { fallo: boolean }

// el espacio va en el DOM: sin él, el lector de pantalla y el texto copiado dicen "09:30Desayuno"
const Hora = ({ h }: { h: string | null }) => (h ? <><span className="t">{h}</span>{' '}</> : null)
/** El nombre de la fila: React Aria usa textValue como aria-label, así que lleva todo lo que se ve. */
const frase = (...xs: (string | null | false | undefined)[]) => xs.filter(Boolean).join(' ')
const claveDe = (p: { hora: string | null; orden: number }) => (p.hora ? minutos(p.hora) : p.orden)

/** Al pie del día: "Agregá un plan" se vuelve un campo; cada Enter carga un renglón y deja el campo vacío, con el foco. */
function Carga({ fecha, onNuevo }: { fecha: string; onNuevo: (hora: string | null, titulo: string) => void }) {
  const [abierto, setAbierto] = useState(false)
  const [texto, setTexto] = useState('')
  const [error, setError] = useState('')
  const boton = useRef<HTMLButtonElement>(null)
  const nombre = diaCorto(fecha)
  const cerrar = () => { setAbierto(false); setTexto(''); setError('') }

  if (!abierto)
    return <button ref={boton} type="button" className="add" aria-label={`Agregá un plan el ${nombre}`} onClick={() => setAbierto(true)}>Agregá un plan</button>
  return (
    // un form: Enter (y el "Ir" del teclado del celu) lo manda, y no lo manda a mitad de una composición
    <form className="field carga" onSubmit={(e) => {
      e.preventDefault()
      const r = parsearRenglon(texto)
      if (!r.ok) return setError(r.error)
      onNuevo(r.hora, r.titulo)
      setTexto('')
    }}>
      <input autoFocus autoComplete="off" aria-label={`Nuevo plan, ${nombre}`} placeholder="10:00 Magic Kingdom" value={texto}
        aria-invalid={error ? true : undefined}
        onChange={(e) => { setTexto(e.target.value); setError('') }}
        onKeyDown={(e) => { if (e.key === 'Escape') { flushSync(cerrar); boton.current?.focus() } }}
        // con texto sin Enter queda abierto: ni se pierde ni se guarda algo que nadie confirmó
        onBlur={() => { if (!texto.trim()) cerrar() }} />
      {error && <small role="alert">{error}</small>}
    </form>
  )
}

function VistaDia({ dia, color, pendientes, base, onAbrir, onNuevo, onReintentar, onSacar }: {
  dia: Dia; color: string | undefined; pendientes: Pendiente[]; base: string; onAbrir: (p: PlanVista) => void
  onNuevo: (hora: string | null, titulo: string) => void; onReintentar: (p: Pendiente) => void; onSacar: (id: string) => void
}) {
  const [sem, num, , mes] = diaCorto(dia.fecha).split(' ')
  // sort estable: lo del servidor ya viene ordenado y en un empate queda antes que el pendiente
  const filas = [...dia.items, ...pendientes.map((p) => ({ tipo: 'pendiente' as const, p, clave: claveDe(p) }))]
    .sort((a, b) => a.clave - b.clave)
  const clase = ['day', !filas.length && 'empty', !dia.dentro && 'fuera'].filter(Boolean).join(' ')

  return (
    <article className={clase} id={`d-${dia.fecha}`} style={color ? ({ '--c': color } as CSSProperties) : undefined}>
      <div className="date">
        <span className="lbl">{sem}</span><span className="hero">{num}</span>{!dia.dentro && <span className="lbl">{mes}</span>}
      </div>
      <div className="body">
        {dia.dentro && <span className="city">{dia.ciudad ?? 'Sin alojamiento'}</span>}
        <GridList aria-label={diaCorto(dia.fecha)} renderEmptyState={() => <span className="mute">Día libre</span>}>
          {filas.map((f) => {
            if (f.tipo === 'evento') {
              const e = f.evento
              return (
                <GridListItem key={e.clave} id={e.clave} textValue={frase(e.hora, e.texto, e.detalle && `· ${e.detalle}`, '(de una reserva)')} href={`${base}/reservas/${e.reservaId}`}>
                  <span><Hora h={e.hora} />{e.texto}
                    {e.detalle && <span className="via"> · {e.detalle}</span>}<span className="vh"> (de una reserva)</span></span>
                </GridListItem>
              )
            }
            if (f.tipo === 'plan') {
              const p = f.plan
              const via = juntas([p.lugar, p.vinculo].filter((x): x is string => !!x))
              return (
                <GridListItem key={p.id} id={p.id} data-plan={p.id} textValue={frase(p.hora, p.titulo, via && `· ${via}`)} onAction={() => onAbrir(p)}>
                  <span><Hora h={p.hora} />{p.titulo}{via && <span className="via"> · {via}</span>}</span>
                </GridListItem>
              )
            }
            const p = f.p
            return (
              <GridListItem key={p.id} id={p.id} textValue={p.fallo ? `No se guardó: ${p.titulo}` : frase(p.hora, p.titulo)} className={p.fallo ? 'falta' : undefined}
                render={(props) => <div {...props} aria-busy={!p.fallo || undefined} />}>
                {p.fallo ? (
                  <>
                    <span>No se guardó: {p.titulo}</span>
                    {/* los dos botones desaparecen al tocarlos: el foco va antes a la fila, o al pie del día, y no cae en <body> */}
                    <Button className="linkbtn" onPress={(e) => { (e.target as HTMLElement).closest<HTMLElement>('[role=row]')?.focus(); onReintentar(p) }}>Reintentá</Button>
                    <Button className="linkbtn" onPress={(e) => {
                      (e.target as HTMLElement).closest('article')?.querySelector<HTMLElement>('.carga input, .add')?.focus()
                      onSacar(p.id)
                    }}>Sacalo</Button>
                  </>
                ) : <span><Hora h={p.hora} />{p.titulo}</span>}
              </GridListItem>
            )
          })}
        </GridList>
        {dia.dentro && <Carga fecha={dia.fecha} onNuevo={onNuevo} />}
      </div>
    </article>
  )
}

export function Dias({ viajeId, viaje, dias, fuera, ciudades, colores, reservas }: {
  viajeId: string
  viaje: { inicio: string; fin: string }
  dias: Dia[]
  fuera: Dia[]
  ciudades: { ciudad: string; dias: number }[]
  colores: Record<string, string>
  reservas: ReservaOpcion[]
}) {
  const router = useRouter()
  const base = `/viajes/${viajeId}`
  const [pendientes, setPendientes] = useState<Pendiente[]>([])
  const [hoja, setHoja] = useState<PlanVista | null>(null)
  const [aviso, setAviso] = useState<{ texto: string; deshacer?: () => Promise<void> } | null>(null)
  // el plan que abrió la hoja (o que se borró) y dónde tiene que quedar el foco; el efecto lo busca hasta que aparece
  const [volver, setVolver] = useState<{ id: string; desde: string; hacia: string | null } | null>(null)
  const ultimo = useRef<PlanVista | null>(null)
  // un pendiente se va cuando su id llega en los planes del servidor (si se fuera antes, parpadearía)
  const guardados = new Set([...dias, ...fuera].flatMap((d) => d.items.flatMap((i) => (i.tipo === 'plan' ? [i.plan.id] : []))))
  const vivos = pendientes.filter((p) => !guardados.has(p.id))
  if (vivos.length < pendientes.length) setPendientes(vivos)

  const marcar = (id: string, fallo: boolean) => setPendientes((ps) => ps.map((x) => (x.id === id ? { ...x, fallo } : x)))
  const guardar = async (p: Nuevo) => {
    const r = await crearPlan(viajeId, p).catch(() => null) // sin red, la acción rechaza
    if (!r?.ok) marcar(p.id, true)
  }
  const agregar = (dia: Dia) => (hora: string | null, titulo: string) => {
    // el orden cuenta los pendientes del día, así tres renglones seguidos quedan en el orden en que se escribieron
    const orden = Math.max(ordenAlFinal(dia), ...vivos.filter((x) => x.dia === dia.fecha).map((x) => claveDe(x) + 1))
    const p: Nuevo = { id: nuevoId(), dia: dia.fecha, hora, titulo, orden }
    setPendientes((ps) => [...ps, { ...p, fallo: false }])
    guardar(p)
  }
  const reintentar = ({ fallo: _, ...p }: Pendiente) => { marcar(p.id, false); guardar(p) }
  const sacar = (id: string) => setPendientes((ps) => ps.filter((x) => x.id !== id))

  const abrir = (p: PlanVista) => { ultimo.current = p; setHoja(p) }
  const cerrar = (c?: Cierre) => {
    setHoja(null)
    if (ultimo.current) setVolver({ id: ultimo.current.id, desde: ultimo.current.dia, hacia: c ? c.hacia : ultimo.current.dia })
  }
  const avisar = (texto: string, deshacer?: () => Promise<void>) => {
    const p = ultimo.current // el plan de ESTE aviso, no el último que se abra después
    setAviso({
      texto,
      deshacer: deshacer && (async () => {
        await deshacer()
        if (p) setVolver({ id: p.id, desde: p.dia, hacia: p.dia })
      }),
    })
  }
  // El foco vuelve al plan (en su día nuevo, que puede tardar en llegar del servidor) o, si se borró, al "Agregá un plan" de su día;
  // en "Fuera de las fechas" no hay: va a otra fila del grupo y, si no queda ninguna, al título del viaje.
  useEffect(() => {
    if (!volver || hoja) return
    const ir = () => {
      // si el foco ya está en otro lado (el usuario siguió con lo suyo), no se lo robamos
      const a = document.activeElement
      if (a && a !== document.body && a.closest<HTMLElement>('[data-plan]')?.dataset.plan !== volver.id && !a.closest('.toast')) { setVolver(null); return true }
      const dia = document.getElementById(`d-${volver.hacia ?? volver.desde}`)
      const destino = volver.hacia
        ? dia?.querySelector<HTMLElement>(`[data-plan="${volver.id}"]`)
        : dia?.querySelector<HTMLElement>('.carga input, .add')
          ?? [...(dia?.querySelectorAll<HTMLElement>('[role=row]') ?? [])].find((r) => r.dataset.plan !== volver.id)
          ?? document.querySelector<HTMLElement>('.dhead h2')
      if (!destino) return false
      destino.focus()
      setVolver(null)
      return true
    }
    if (ir()) return
    const mo = new MutationObserver(() => { if (ir()) mo.disconnect() })
    mo.observe(document.body, { childList: true, subtree: true })
    const tope = setTimeout(() => { mo.disconnect(); setVolver(null) }, 10000) // el servidor no llegó: se deja de esperar
    return () => { mo.disconnect(); clearTimeout(tope) }
  }, [volver, hoja])

  const n = dias.length === 1 ? '1 día' : `${dias.length} días`
  const frase = ciudades.length
    ? `${n}: ${enLista(ciudades.map((c) => `${c.dias} en ${c.ciudad}`))}. La ciudad de cada día sale de dónde duermen esa noche.`
    : `${n}. La ciudad de cada día sale de dónde duermen esa noche: cuando carguen los alojamientos, aparece sola.`
  // grilla semanal: columna del primer día (lunes = 1); el encabezado ocupa las de antes, o la fila entera si arranca un lunes
  const col = dias.length ? ((new Date(`${dias[0].fecha}T00:00:00Z`).getUTCDay() + 6) % 7) + 1 : 1
  const vista = (d: Dia) => (
    <VistaDia key={d.fecha} dia={d} color={d.ciudad ? colores[d.ciudad] : undefined} base={base} onAbrir={abrir}
      pendientes={vivos.filter((p) => p.dia === d.fecha)} onNuevo={agregar(d)} onReintentar={reintentar} onSacar={sacar} />
  )

  return (
    <I18nProvider locale="es-AR">
      <RouterProvider navigate={router.push}>
        <div className="days" style={{ '--col': col, '--cab': col > 1 ? col : -1 } as CSSProperties}>
          <div className="dhead">
            <h2 tabIndex={-1}>{rango(viaje.inicio, viaje.fin)}</h2>
            <p className="mute sm">{frase}</p>
          </div>
          {dias.map(vista)}
        </div>
        {fuera.length > 0 && (
          <>
            <div className="sec"><h2>Fuera de las fechas del viaje</h2></div>
            <div className="days">{fuera.map(vista)}</div>
          </>
        )}
      </RouterProvider>
      <HojaPlan plan={hoja} dias={dias} fuera={fuera} reservas={reservas} viaje={viaje} abierta={!!hoja} onCerrar={cerrar} alAvisar={avisar} />
      {aviso && <Aviso texto={aviso.texto} deshacer={aviso.deshacer} onCerrar={() => setAviso((a) => (a === aviso ? null : a))} />}
    </I18nProvider>
  )
}
