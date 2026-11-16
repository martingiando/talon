'use client'

import { useRouter } from 'next/navigation'
import { startTransition, useEffect, useId, useMemo, useOptimistic, useRef, useState, type CSSProperties } from 'react'
import { flushSync } from 'react-dom'
import { RouterProvider } from 'react-aria-components'
import { Button, GridList, GridListItem } from 'react-aria-components/GridList'
import { I18nProvider } from 'react-aria-components/I18nProvider'
import { isTextDropItem, useDragAndDrop, type DropItem, type ItemDropTarget } from 'react-aria-components/useDragAndDrop'
import { Aviso } from '@/components/Aviso'
import { useSinRed } from '@/components/SinRed'
import { minutos, ordenAlFinal, ordenEntre, type Dia, type Item, type PlanVista } from '@/lib/dias/armar'
import { parsearRenglon } from '@/lib/dias/renglon'
import { diaCorto, rango } from '@/lib/fechas'
import { nuevoId } from '@/lib/id'
import { enLista } from '@/lib/resumen'
import { crearPlan, moverPlan } from './acciones'
import { HojaPlan, type Cierre, type ReservaOpcion } from './HojaPlan'

type Nuevo = { id: string; dia: string; hora: string | null; titulo: string; orden: number }
/** Un renglón de la carga rápida que todavía no volvió del servidor (o que no se guardó). */
type Pendiente = Nuevo & { fallo: boolean }
type Fila = Item | { tipo: 'pendiente'; p: Pendiente; clave: number }
/** Un plan soltado en otro lugar, mientras moverPlan no vuelve. */
type Mov = { id: string; dia: string; orden: number }

const MOVER = 'No pudimos mover el plan. Probá de nuevo.'
const idDe = (f: Fila) => (f.tipo === 'evento' ? f.evento.clave : f.tipo === 'plan' ? f.plan.id : f.p.id)
const soltado = async (items: DropItem[]) => items.find(isTextDropItem)?.getText('talon/plan')

// el espacio va en el DOM: sin él, el lector de pantalla y el texto copiado dicen "09:30Desayuno"
const Hora = ({ h }: { h: string | null }) => (h ? <><span className="t">{h}</span>{' '}</> : null)
/** El nombre de la fila: React Aria usa textValue como aria-label, así que lleva todo lo que se ve. */
const frase = (...xs: (string | null | false | undefined)[]) => xs.filter(Boolean).join(' ')
const claveDe = (p: { hora: string | null; orden: number }) => (p.hora ? minutos(p.hora) : p.orden)
// Fuera del componente, así el React Compiler memoiza los días: un [] nuevo en cada render los volvería a armar a todos.
const SIN_MOVER: Mov[] = []
type Planes = Map<string, PlanVista>
const ahoraDe = (planes: Planes, movidos: Mov[], id: string) => { const p = planes.get(id); return p && { ...p, ...movidos.find((m) => m.id === id) } }
/** Los días con cada plan soltado ya en su día nuevo, mientras dura moverPlan. */
const enVista = (ds: Dia[], planes: Planes, movidos: Mov[]) => ds.map((d) => ({
  ...d,
  items: [
    ...d.items.filter((i) => i.tipo !== 'plan' || !movidos.some((m) => m.id === i.plan.id)),
    ...movidos.flatMap((m) => { const plan = ahoraDe(planes, movidos, m.id); return plan?.dia === d.fecha ? [{ tipo: 'plan' as const, plan, clave: claveDe(plan) }] : [] }),
  ].sort((a, b) => a.clave - b.clave),
}))
/** El orden para quedar último en el día, contando los renglones de la carga rápida que todavía no volvieron. */
const alFinal = (dia: Dia, pendientes: Pendiente[], sin?: string) => Math.max(ordenAlFinal(dia, sin), ...pendientes.map((x) => claveDe(x) + 1))

/** Al pie del día: "Agregá un plan" se vuelve un campo; cada Enter carga un renglón y deja el campo vacío, con el foco. */
function Carga({ fecha, onNuevo }: { fecha: string; onNuevo: (hora: string | null, titulo: string) => void }) {
  const [abierto, setAbierto] = useState(false)
  const [texto, setTexto] = useState('')
  const [error, setError] = useState('')
  const boton = useRef<HTMLButtonElement>(null)
  const idError = useId()
  const nombre = diaCorto(fecha)
  const cerrar = () => { setAbierto(false); setTexto(''); setError('') }

  if (!abierto)
    return <button ref={boton} type="button" className="add solo-red" aria-label={`Agregá un plan el ${nombre}`} onClick={() => setAbierto(true)}>Agregá un plan</button>
  return (
    // un form: Enter (y el "Ir" del teclado del celu) lo manda, y no lo manda a mitad de una composición
    // sin red lo esconde .solo-red, sin desmontarlo: lo escrito queda para cuando vuelve la red
    <form className="field carga solo-red" onSubmit={(e) => {
      e.preventDefault()
      const r = parsearRenglon(texto)
      if (!r.ok) return setError(r.error)
      onNuevo(r.hora, r.titulo)
      setTexto('')
    }}>
      <input autoFocus autoComplete="off" aria-label={`Nuevo plan, ${nombre}`} placeholder="10:00 Magic Kingdom" value={texto}
        aria-invalid={error ? true : undefined} aria-describedby={error ? idError : undefined}
        onChange={(e) => { setTexto(e.target.value); setError('') }}
        onKeyDown={(e) => { if (e.key === 'Escape') { flushSync(cerrar); boton.current?.focus() } }}
        // con texto sin Enter queda abierto: ni se pierde ni se guarda algo que nadie confirmó
        onBlur={() => { if (!texto.trim()) cerrar() }} />
      {error && <small id={idError} role="alert">{error}</small>}
    </form>
  )
}

function VistaDia({ dia, color, pendientes, base, rearme, sinRed, onAbrir, onNuevo, onReintentar, onSacar, onSoltar }: {
  dia: Dia; color: string | undefined; pendientes: Pendiente[]; base: string; rearme: number; onAbrir: (p: PlanVista) => void
  /** Sin red no se edita: sin hoja y sin arrastre. La carga y el agarre los esconde .solo-red. */
  sinRed: boolean
  onNuevo: (hora: string | null, titulo: string) => void; onReintentar: (p: Pendiente) => void; onSacar: (id: string) => void
  /** Sin él (fuera de las fechas) el día solo sirve para sacar planes: no tiene una fecha del viaje donde soltarlos. */
  onSoltar?: (id: string, orden: number) => void
}) {
  const [sem, num, , mes] = diaCorto(dia.fecha).split(' ')
  // sort estable: lo del servidor ya viene ordenado y en un empate queda antes que el pendiente
  const filas: Fila[] = [...dia.items, ...pendientes.map((p) => ({ tipo: 'pendiente' as const, p, clave: claveDe(p) }))]
    .sort((a, b) => a.clave - b.clave)
  const clase = ['day', !filas.length && 'empty', !dia.dentro && 'fuera'].filter(Boolean).join(' ')
  // un plan sin hora cae entre sus vecinos del hueco, sin contarse a sí mismo
  const ordenEn = ({ key, dropPosition }: ItemDropTarget, id: string) => {
    const i = filas.findIndex((f) => idDe(f) === key) + (dropPosition === 'after' ? 1 : 0)
    const vecino = (xs: Fila[]) => xs.find((f) => idDe(f) !== id)?.clave ?? null
    return ordenEntre(vecino(filas.slice(0, i).reverse()), vecino(filas.slice(i)))
  }
  // solo un plan guardado lleva 'talon/plan', el único tipo que aceptan los días: lo demás se arrastra pero no cae en ningún lado
  // sin red, isDisabled en vez de sacar dragAndDropHooks: GridList llama otros hooks según estén o no, y cambiarlos ya montado rompe
  const { dragAndDropHooks } = useDragAndDrop({
    isDisabled: sinRed,
    getItems: (keys) => filas.filter((f) => keys.has(idDe(f))).map((f): Record<string, string> =>
      f.tipo === 'plan' ? { 'talon/plan': f.plan.id, 'text/plain': f.plan.titulo } : { 'text/plain': f.tipo === 'evento' ? f.evento.texto : f.p.titulo }),
    acceptedDragTypes: ['talon/plan'],
    getDropOperation: () => 'move',
    ...(onSoltar && {
      onReorder: (e) => { const id = String([...e.keys][0]); onSoltar(id, ordenEn(e.target, id)) },
      onInsert: async (e) => { const id = await soltado(e.items); if (id) onSoltar(id, ordenEn(e.target, id)) },
      onRootDrop: async (e) => { const id = await soltado(e.items); if (id) onSoltar(id, alFinal(dia, pendientes, id)) },
    }),
  })

  return (
    <article className={clase} id={`d-${dia.fecha}`} style={color ? ({ '--c': color } as CSSProperties) : undefined}>
      <div className="date">
        <span className="lbl">{sem}</span><span className="hero">{num}</span>{!dia.dentro && <span className="lbl">{mes}</span>}
      </div>
      <div className="body">
        {dia.dentro && <span className="city">{dia.ciudad ?? 'Sin alojamiento'}</span>}
        <GridList key={rearme} aria-label={diaCorto(dia.fecha)} dragAndDropHooks={dragAndDropHooks} renderEmptyState={() => <span className="mute">Día libre</span>}>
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
              // espacios normales (no juntas): en la columna angosta un lugar largo tiene que poder cortar entre palabras
              const via = [p.lugar, p.vinculo].filter(Boolean).join(' · ')
              return (
                <GridListItem key={p.id} id={p.id} data-plan={p.id} textValue={frase(p.hora, p.titulo, via && `· ${via}`)} onAction={sinRed ? undefined : () => onAbrir(p)}>
                  <span><Hora h={p.hora} />{p.titulo}{via && <span className="via"> · {via}</span>}</span>
                  {/* sin red lo esconde .solo-red: si no estuviera, React Aria avisa que falta el agarre */}
                  <Button slot="drag" className="agarre solo-red" aria-label={`Mové ${p.titulo}`}>
                    <svg className="ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M6 4h0M10 4h0M6 8h0M10 8h0M6 12h0M10 12h0" /></svg>
                  </Button>
                </GridListItem>
              )
            }
            const p = f.p
            return (
              <GridListItem key={p.id} id={p.id} textValue={frase(p.fallo && 'No se guardó:', p.hora, p.titulo)} className={p.fallo ? 'falta' : undefined}
                render={(props) => <div {...props} aria-busy={!p.fallo || undefined} />}>
                {p.fallo ? (
                  <>
                    <span>No se guardó: <Hora h={p.hora} />{p.titulo}</span>
                    {/* los dos botones desaparecen al tocarlos: el foco va antes a la fila, o al pie del día, y no cae en <body> */}
                    <Button className="linkbtn" onPress={(e) => { (e.target as HTMLElement).closest<HTMLElement>('[role=row]')?.focus(); onReintentar(p) }}>Reintentá</Button>
                    <Button className="linkbtn" onPress={(e) => {
                      (e.target as HTMLElement).closest('article')?.querySelector<HTMLElement>('.carga input, .add')?.focus()
                      onSacar(p.id)
                    }}>Eliminalo</Button>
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

export function Dias({ viajeId, viaje, dias, fuera, ciudades, sinCiudad, colores, reservas, armadoEn }: {
  viajeId: string
  viaje: { inicio: string; fin: string }
  dias: Dia[]
  fuera: Dia[]
  ciudades: { ciudad: string; dias: number }[]
  sinCiudad: number
  colores: Record<string, string>
  reservas: ReservaOpcion[]
  armadoEn: number
}) {
  const router = useRouter()
  const sinRed = useSinRed(armadoEn)
  const base = `/viajes/${viajeId}`
  const [pendientes, setPendientes] = useState<Pendiente[]>([])
  const [hoja, setHoja] = useState<PlanVista | null>(null)
  const [aviso, setAviso] = useState<{ texto: string; deshacer?: () => Promise<void> } | null>(null)
  // shortcut: el mismo texto dos veces seguidas no se vuelve a anunciar; si molesta, alternar un sufijo invisible
  const [anuncio, setAnuncio] = useState('')
  // el plan que abrió la hoja (o que se borró) y dónde tiene que quedar el foco; el efecto lo busca hasta que aparece
  const [volver, setVolver] = useState<{ id: string; desde: string; hacia: string | null } | null>(null)
  const ultimo = useRef<PlanVista | null>(null)
  // el plan soltado se ve donde cayó mientras dura la transición de moverPlan; al terminar mandan las props del servidor
  const [movidos, mover] = useOptimistic<Mov[], Mov>(SIN_MOVER, (ms, m) => [...ms.filter((x) => x.id !== m.id), m])
  // si el movimiento falla, las listas de los dos días se rearman: React Aria le daría el foco a la fila vecina de donde cayó el plan
  const [rearme, setRearme] = useState<Record<string, number>>({})
  // useMemo: el React Compiler no sabe que .get/.has no cambian un Map y, sin esto, abrir una hoja vuelve a armar todos los días
  const planes = useMemo(() => new Map([...dias, ...fuera].flatMap((d) => d.items.flatMap((i) => (i.tipo === 'plan' ? [[i.plan.id, i.plan] as const] : [])))), [dias, fuera])
  // un pendiente se va cuando su id llega en los planes del servidor (si se fuera antes, parpadearía)
  const vivos = pendientes.filter((p) => !planes.has(p.id))
  if (vivos.length < pendientes.length) setPendientes(vivos)
  const ahora = (id: string) => ahoraDe(planes, movidos, id)
  const verDias = useMemo(() => enVista(dias, planes, movidos), [dias, planes, movidos])
  const verFuera = useMemo(() => enVista(fuera, planes, movidos).filter((d) => d.items.length), [fuera, planes, movidos])

  const marcar = (id: string, fallo: boolean) => setPendientes((ps) => ps.map((x) => (x.id === id ? { ...x, fallo } : x)))
  const guardar = async (p: Nuevo) => {
    const r = await crearPlan(viajeId, p).catch(() => null) // sin red, la acción rechaza
    if (r?.ok) return
    marcar(p.id, true)
    setAnuncio(frase('No se guardó:', p.hora, p.titulo)) // la fila cambia en silencio: el lector de pantalla lo oye acá
  }
  const agregar = (dia: Dia) => (hora: string | null, titulo: string) => {
    // el orden cuenta los pendientes del día, así tres renglones seguidos quedan en el orden en que se escribieron
    const orden = alFinal(dia, vivos.filter((x) => x.dia === dia.fecha))
    const p: Nuevo = { id: nuevoId(), dia: dia.fecha, hora, titulo, orden }
    setPendientes((ps) => [...ps, { ...p, fallo: false }])
    guardar(p)
  }
  const reintentar = ({ fallo: _, ...p }: Pendiente) => { marcar(p.id, false); guardar(p) }
  const sacar = (id: string) => setPendientes((ps) => ps.filter((x) => x.id !== id))
  const soltar = (dia: string) => (id: string, orden: number) => {
    const p = ahora(id)
    if (!p || (p.hora && p.dia === dia)) return // con hora, el lugar dentro del día lo da la hora
    const m = { id, dia, orden: p.hora ? p.orden : orden }
    startTransition(async () => {
      mover(m)
      const r = await moverPlan(viajeId, id, dia, m.orden).catch(() => null) // sin red, la acción rechaza
      // después de un await, los set necesitan su startTransition para verse junto con el fin de `mover`: si no, el
      // foco vuelve a la fila y la vuelta atrás la mueve en el DOM después, y el foco cae en <body>
      startTransition(() => {
        if (!r?.ok) {
          setRearme((x) => ({ ...x, [dia]: (x[dia] ?? 0) + 1, [p.dia]: (x[p.dia] ?? 0) + 1 }))
          // vuelve a su lugar, y el foco con él; si lo borraron, el foco va al pie de su día como al borrarlo
          setVolver({ id, desde: p.dia, hacia: r?.noEsta ? null : p.dia })
          setAviso({ texto: r?.noEsta ? r.error : MOVER })
        } else if (dia !== p.dia) setAviso({
          texto: `Plan movido al ${diaCorto(dia)}.`,
          deshacer: async () => {
            const b = await moverPlan(viajeId, id, p.dia, p.orden)
            // si lo borraron no hay qué reintentar: se dice. Si no, al rechazar Aviso deja Deshacer para probar de nuevo
            if (!b.ok && b.noEsta) return setAviso({ texto: b.error })
            if (!b.ok) throw new Error(b.error)
            setVolver({ id, desde: dia, hacia: p.dia })
          },
        })
      })
    })
  }

  const abrir = (p: PlanVista) => { ultimo.current = p; setHoja(p) }
  const cerrar = (c?: Cierre) => {
    setHoja(null)
    // si lo borró la otra persona mientras la hoja estaba abierta, el foco va adonde va al borrarlo
    const u = ultimo.current
    if (u) setVolver({ id: u.id, desde: u.dia, hacia: c ? c.hacia : planes.has(u.id) ? u.dia : null })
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
  const cabecera = ciudades.length
    ? `${n}: ${enLista([...ciudades.map((c) => `${c.dias} en ${c.ciudad}`), ...(sinCiudad ? [`${sinCiudad} sin alojamiento`] : [])])}. La ciudad de cada día sale de dónde duermen esa noche; si esa noche no tiene alojamiento, de la anterior.`
    : `${n}. La ciudad de cada día sale de dónde duermen esa noche: cuando carguen los alojamientos, aparece sola.`
  // grilla semanal: columna del primer día (lunes = 1); el encabezado ocupa las de antes, o la fila entera si arranca un lunes
  const col = dias.length ? ((new Date(`${dias[0].fecha}T00:00:00Z`).getUTCDay() + 6) % 7) + 1 : 1
  const vista = (d: Dia) => (
    <VistaDia key={d.fecha} dia={d} color={d.ciudad ? colores[d.ciudad] : undefined} base={base} rearme={rearme[d.fecha] ?? 0} sinRed={sinRed} onAbrir={abrir}
      pendientes={vivos.filter((p) => p.dia === d.fecha)} onNuevo={agregar(d)} onReintentar={reintentar} onSacar={sacar}
      onSoltar={d.dentro ? soltar(d.fecha) : undefined} />
  )

  return (
    <I18nProvider locale="es-AR">
      <RouterProvider navigate={router.push}>
        <div className="days" style={{ '--col': col, '--cab': col > 1 ? col : -1 } as CSSProperties}>
          <div className="dhead">
            <h2 tabIndex={-1}>{rango(viaje.inicio, viaje.fin)}</h2>
            <p className="mute sm">{cabecera}</p>
          </div>
          {verDias.map(vista)}
        </div>
        {verFuera.length > 0 && (
          <>
            <div className="sec"><h2>Fuera de las fechas del viaje</h2></div>
            <div className="days">{verFuera.map(vista)}</div>
          </>
        )}
      </RouterProvider>
      <HojaPlan plan={hoja} dias={dias} fuera={fuera} reservas={reservas} viaje={viaje} abierta={!!hoja} onCerrar={cerrar} alAvisar={avisar} />
      {aviso && <Aviso texto={aviso.texto} deshacer={aviso.deshacer} onCerrar={() => setAviso((a) => (a === aviso ? null : a))} />}
      {/* aria-live y no role=status: el status de la página es el aviso */}
      <p className="vh" aria-live="polite">{anuncio}</p>
    </I18nProvider>
  )
}
