'use client'

import { CalendarDateTime, toCalendarDate, toCalendarDateTime, type DateValue } from '@internationalized/date'
import { useCallback, useId, useMemo, useRef, useState, type SyntheticEvent } from 'react'
import { DateField } from 'react-aria-components/DateField'
import { Button, Calendar, CalendarCell, CalendarGrid, DateInput, DatePicker, DateSegment, Group, Label, Popover } from 'react-aria-components/DatePicker'
import { Dialog, DialogTrigger } from 'react-aria-components/Dialog'
import { I18nProvider } from 'react-aria-components/I18nProvider'
import { CalendarHeading, RangeCalendar } from 'react-aria-components/RangeCalendar'
import { aISO, aValorAria } from '@/lib/fechaAria'

/** Tocar la caja fuera de un segmento abre el calendario. Se corta en captura para que React Aria
 *  no enfoque un segmento antes (en el celular sacaría el teclado). El contains deja pasar los eventos
 *  del popover, que en React suben por la caja aunque estén en un portal. */
function tocarAbre(abrir: () => void) {
  const fuera = (e: SyntheticEvent) =>
    e.currentTarget.contains(e.target as Node) && !(e.target as Element).closest('[data-type]:not([data-type=literal]), button')
  return {
    onPointerDownCapture: (e: SyntheticEvent) => { if (fuera(e)) e.stopPropagation() },
    onClickCapture: (e: SyntheticEvent) => { if (fuera(e)) { e.stopPropagation(); abrir() } },
  }
}

/** Con segmentos vacíos, React Aria sigue mandando el último valor completo (borrar el año de 2027 deja 0002).
 *  Al salir del campo, lo que se manda pasa a ser lo que se ve: si solo falta la hora, va 00:00 (como en el
 *  calendario); si falta otra cosa, no hay fecha. Lee los segmentos del DOM porque DatePicker no expone su estado. */
function alSalir(campo: Element, conHora: boolean, poner: (v: CalendarDateTime | null) => void) {
  // en iOS React Aria cambia el role a textbox y deja aria-valuenow en null: se busca por data-type y se lee textContent
  const vacios = [...campo.querySelectorAll<HTMLElement>('[data-type]:not([data-type=literal])[data-placeholder]')].map((s) => s.dataset.type)
  if (!vacios.length) return
  const n = (tipo: string) => Number(campo.querySelector(`[data-type=${tipo}]:not([data-placeholder])`)?.textContent ?? 0) // vacío: 0
  poner(conHora && vacios.every((t) => t === 'hour' || t === 'minute') ? new CalendarDateTime(n('year'), n('month'), n('day'), n('hour'), n('minute')) : null)
}

type Viaje = { inicio: string; fin: string }

const IconoCalendario = () => (
  <svg className="ico" viewBox="0 0 16 16" aria-hidden="true"><rect x="2" y="3" width="12" height="11" rx="1.5" /><path d="M2 6.5h12M5.5 1.5v3M10.5 1.5v3" /></svg>
)

/** El mes de Calendar y de RangeCalendar: los dos leen su estado del contexto. Con `viaje`, los días
 *  de afuera se ven apagados (solo el estilo: se pueden elegir igual). */
const Mes = ({ viaje }: { viaje?: Viaje }) => (
  <>
    <header>
      <Button slot="previous" aria-label="Mes anterior"><svg className="ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3L5 8l5 5" /></svg></Button>
      <CalendarHeading />
      <Button slot="next" aria-label="Mes siguiente"><svg className="ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3l5 5-5 5" /></svg></Button>
    </header>
    <CalendarGrid weekdayStyle="short">
      {(d) => <CalendarCell date={d} data-viaje={viaje && (d.toString() < viaje.inicio || d.toString() > viaje.fin ? 'fuera' : 'dentro')} />}
    </CalendarGrid>
  </>
)

/** Sin `value`, `defaultValue` se lee solo al montarse: para mostrar lo que devolvió el servidor, remontalo con `key`. */
export function CampoFecha({ etiqueta, name, defaultValue = '', value, onChange, conHora = false, mesInicial = '', error }: {
  etiqueta: string
  name: string
  defaultValue?: string
  value?: string
  onChange?: (iso: string) => void
  conHora?: boolean
  mesInicial?: string
  error?: string
}) {
  const [abierto, setAbierto] = useState(false)
  const idError = useId()
  const caja = useRef<HTMLDivElement>(null)
  const hoja = abierto ? caja.current?.closest('dialog') ?? undefined : undefined
  // La hoja scrollea: cada vez que React Aria (re)posiciona el calendario (style), se trae a la vista. Con o sin transiciones;
  // el primer style es provisorio, por eso no alcanza con mirar una vez. Si ya se ve, scrollIntoView no hace nada.
  const traer = useCallback((el: HTMLElement | null) => {
    if (!el || !hoja) return
    const ir = () => el.scrollIntoView({ block: 'nearest', inline: 'nearest' }) // scroll-margin de .cal cubre el desplazamiento de la entrada
    const mo = new MutationObserver(ir)
    mo.observe(el, { attributes: true, attributeFilter: ['style'] })
    return () => mo.disconnect()
  }, [hoja])
  // sin `value`, el valor vive acá: alSalir necesita poder cambiarlo
  const [propio, setPropio] = useState<DateValue | null>(() => aValorAria(defaultValue, conHora))
  // memo: un objeto nuevo en cada render haría que React Aria rehaga los segmentos
  const valor = useMemo(() => (value === undefined ? propio : aValorAria(value, conHora)), [value, conHora, propio])
  const cambiar = (v: DateValue | null) => (value === undefined ? setPropio(v) : onChange?.(aISO(v, conHora)))
  return (
    <I18nProvider locale="es-AR">
      <DatePicker className="field" name={name} granularity={conHora ? 'minute' : 'day'} hourCycle={24} shouldForceLeadingZeros
        value={valor} onChange={cambiar} onBlur={(e) => alSalir(e.currentTarget, conHora, cambiar)}
        // con el campo vacío, React Aria pasa placeholderValue al Calendar como defaultFocusedValue
        placeholderValue={aValorAria(mesInicial, conHora) ?? undefined}
        isOpen={abierto} onOpenChange={setAbierto} isInvalid={!!error} validationBehavior="aria" aria-describedby={error ? idError : undefined}>
        <Label>{etiqueta}</Label>
        <Group ref={caja} className="fecha" {...tocarAbre(() => setAbierto(true))}>
          <DateInput>{(s) => <DateSegment segment={s} />}</DateInput>
          <Button aria-label="Elegí en el calendario"><IconoCalendario /></Button>
        </Group>
        {error && <small id={idError} role="alert">{error}</small>}
        {/* En una hoja modal (<dialog> en la capa superior) el portal al body queda detrás: se monta en el campo y va en el
            flujo (dialog .cal), así la hoja crece. Ubicado por React Aria caía corrido: con el <dialog> de contenedor y de
            borde, le suma a left lo que la hoja está corrida de la pantalla (centrada en la compu). */}
        <Popover className="cal" ref={traer} UNSTABLE_portalContainer={hoja && (caja.current?.parentElement ?? undefined)}>
          <Dialog><Calendar><Mes /></Calendar></Dialog>
        </Popover>
      </DatePicker>
    </I18nProvider>
  )
}

/** Desde y Hasta son dos campos independientes (cada uno con su name, un rango a medio llenar se manda
 *  tal cual); el calendario de rango solo los llena juntos.
 *  `defaultValues` se lee solo al montarse: para mostrar lo que devolvió el servidor, remontalo con `key` (como FormularioViaje).
 *  Con `viaje` (las reservas), el calendario abre en su inicio y apaga los días de afuera. */
export function CampoRango({ etiquetas, names, defaultValues = ['', ''], conHora = false, viaje, errores = [] }: {
  etiquetas: [string, string]
  names: [string, string]
  defaultValues?: [string, string]
  conHora?: boolean
  viaje?: Viaje
  errores?: [string?, string?]
}) {
  const [desde, setDesde] = useState(() => aValorAria(defaultValues[0], conHora))
  const [hasta, setHasta] = useState(() => aValorAria(defaultValues[1], conHora))
  const [abierto, setAbierto] = useState(false)
  const idError = useId()
  const caja = useRef<HTMLDivElement>(null)
  const refDesde = useRef<HTMLDivElement>(null)
  // el calendario trae solo el día: cada extremo conserva su hora (00:00 si no tenía)
  const conSuHora = (d: DateValue, antes: DateValue | null) =>
    conHora ? toCalendarDateTime(d, antes && 'hour' in antes ? antes : undefined) : toCalendarDate(d)
  const elegir = ({ start, end }: { start: DateValue; end: DateValue }) => {
    setDesde(conSuHora(start, desde))
    setHasta(conSuHora(end, hasta))
    setAbierto(false)
    // después de que el popover se desmonte; React Aria no devuelve el foco si ya se movió
    if (conHora) requestAnimationFrame(() => refDesde.current?.querySelector<HTMLElement>('[data-type=hour]')?.focus())
  }
  const extremo = (i: 0 | 1, valor: typeof desde, cambiar: typeof setDesde) => (
    <DateField ref={i === 0 ? refDesde : undefined} className="extremo" name={names[i]} value={valor} onChange={cambiar}
      onBlur={(e) => alSalir(e.currentTarget, conHora, cambiar)}
      granularity={conHora ? 'minute' : 'day'} hourCycle={24} shouldForceLeadingZeros isInvalid={!!errores[i]} validationBehavior="aria"
      aria-describedby={errores[i] ? `${idError}-${i}` : undefined}>
      <Label className="lbl">{etiquetas[i]}</Label>
      <DateInput>{(s) => <DateSegment segment={s} />}</DateInput>
    </DateField>
  )
  return (
    <I18nProvider locale="es-AR">
      <fieldset className="field">
        <div ref={caja} className="fecha rango" {...tocarAbre(() => setAbierto(true))}>
          {extremo(0, desde, setDesde)}
          {extremo(1, hasta, setHasta)}
          <DialogTrigger isOpen={abierto} onOpenChange={setAbierto}>
            <Button aria-label={`Elegí en el calendario ${etiquetas[0]} y ${etiquetas[1]}`}><IconoCalendario /></Button>
            <Popover className="cal" triggerRef={caja} placement="bottom start">
              <Dialog>
                <RangeCalendar autoFocus value={desde && hasta ? { start: desde, end: hasta } : null} onChange={elegir}
                  defaultFocusedValue={desde ?? hasta ?? aValorAria(viaje?.inicio ?? '', false) ?? undefined}>
                  <Mes viaje={viaje} />
                </RangeCalendar>
              </Dialog>
            </Popover>
          </DialogTrigger>
        </div>
        {/* con el extremo adelante: los dos pueden decir "Poné la fecha." */}
        {errores.map((m, i) => m && <small key={i} role="alert">{etiquetas[i]}: <span id={`${idError}-${i}`}>{m}</span></small>)}
      </fieldset>
    </I18nProvider>
  )
}
