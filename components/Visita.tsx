'use client'

import { useEffect, useRef, useState } from 'react'
import { EVENTS, Joyride, STATUS, type EventData, type TooltipRenderProps } from 'react-joyride'
import { crearClienteNavegador } from '@/lib/supabase/client'
import { CAMPO_VISITA, CLAVE_VISITA, PASOS, leerVistos, pendientes, unir, vistosDe, type PasoVisita } from '@/lib/visita'

function guardarCopia(vistos: string[]) {
  try {
    localStorage.setItem(CLAVE_VISITA, JSON.stringify(vistos))
  } catch {}
}

/** El globo de Talón en lugar del de la librería: mismas clases que el resto de la app. */
function Globo({ index, size, step, isLastStep, backProps, primaryProps, skipProps, tooltipProps, controls }: TooltipRenderProps) {
  // Escape es Saltar. En todo el documento: el foco llega al globo 100ms después de abrirse, y un clic afuera lo saca
  useEffect(() => {
    const alTeclado = (e: KeyboardEvent) => { if (e.key === 'Escape') controls.skip('button_skip') }
    document.addEventListener('keydown', alTeclado)
    return () => document.removeEventListener('keydown', alTeclado)
  }, [controls])
  return (
    <div {...tooltipProps} className="visita" aria-labelledby="visita-titulo" aria-describedby="visita-texto">
      <div className="visita-top">
        <span className="lbl">{index + 1} de {size}</span>
        <button type="button" {...skipProps} className="visita-saltar">Saltar</button>
      </div>
      <p id="visita-titulo" className="title">{step.title}</p>
      <p id="visita-texto">{step.content}</p>
      <div className="actions">
        {index > 0 && <button type="button" {...backProps} className="btn">Atrás</button>}
        <button type="button" {...primaryProps} className="btn solid">{isLastStep ? 'Listo' : 'Siguiente'}</button>
      </div>
    </div>
  )
}

/** La visita guiada: los pasos que esta cuenta todavía no vio y que están en esta pantalla. */
export function Visita() {
  const [ronda, setRonda] = useState<PasoVisita[]>([])
  const vistos = useRef<string[]>([]) // lo de la copia y lo de la cuenta, juntos

  useEffect(() => {
    let copia: string[]
    try {
      copia = leerVistos(localStorage.getItem(CLAVE_VISITA))
    } catch {
      return // sin almacenamiento no habría cómo recordarla: saldría cada vez
    }
    if (!pendientes(PASOS, copia).length) return // la copia ya tiene todo: no hace falta preguntarle a la cuenta
    let vigente = true
    void crearClienteNavegador().auth.getUser().then(({ data }) => {
      if (!vigente || !data.user) return
      vistos.current = unir(copia, vistosDe(data.user.user_metadata[CAMPO_VISITA]))
      guardarCopia(vistos.current)
      setRonda(pendientes(PASOS, vistos.current).filter((p) => document.querySelector(p.objetivo)))
    })
    return () => {
      vigente = false
    }
  }, [])

  if (!ronda.length) return null

  function marcar(ids: string[]) {
    vistos.current = unir(vistos.current, ids)
    guardarCopia(vistos.current)
    void crearClienteNavegador().auth.updateUser({ data: { [CAMPO_VISITA]: vistos.current } }) // suma la clave: el nombre queda
  }

  function alEvento(data: EventData) {
    // un paso cuenta como visto en cuanto aparece: si se va a la mitad, no se repite
    if (data.type === EVENTS.TOOLTIP && data.step.id) marcar([data.step.id])
    if (data.type === EVENTS.TOUR_END) {
      if (data.status === STATUS.SKIPPED) marcar(PASOS.map((p) => p.id)) // Saltar apaga toda la visita, también lo de otras pantallas
      setRonda([])
    }
  }

  return (
    <Joyride
      run
      continuous
      scrollToFirstStep
      steps={ronda.map((p) => ({
        id: p.id, target: p.objetivo, title: p.titulo, content: p.texto, placement: 'auto',
        // la barra (con las pestañas) siempre está a la vista: Joyride igual scrollea a lo sticky y la página salta
        skipScroll: !!document.querySelector(p.objetivo)?.closest('.bar'),
      }))}
      locale={{ back: 'Atrás', close: 'Cerrar', last: 'Listo', next: 'Siguiente', skip: 'Saltar' }}
      tooltipComponent={Globo}
      options={{
        skipBeacon: true,
        blockTargetInteraction: true,
        overlayClickAction: false,
        dismissKeyAction: false,
        overlayColor: 'rgba(22, 22, 22, 0.6)',
        arrowColor: '#FBFBF9', // --pass: la flecha es un SVG y no lee variables
        spotlightRadius: 6,
        spotlightPadding: 4,
        scrollOffset: 120,
        width: 'min(380px, calc(100vw - 24px))',
      }}
      onEvent={alEvento}
    />
  )
}
