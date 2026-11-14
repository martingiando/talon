'use client'

import { Time } from '@internationalized/date'
import { useId, useMemo, useState } from 'react'
import { I18nProvider } from 'react-aria-components/I18nProvider'
import { DateInput, DateSegment, Label, TimeField } from 'react-aria-components/TimeField'

const aTime = (v: string) => (/^\d{2}:\d{2}$/.test(v) ? new Time(Number(v.slice(0, 2)), Number(v.slice(3))) : null)
const aTexto = (t: Time | null) => (t ? `${String(t.hour).padStart(2, '0')}:${String(t.minute).padStart(2, '0')}` : '')

/** Hora de 24 h con la caja de `.fecha`. `value` es 'HH:MM' o ''; sin `value` el campo lleva su propio estado (arranca en `defaultValue`). El input oculto manda 'HH:MM' (el name de React Aria mandaría 'HH:MM:SS'). */
export function CampoHora({ etiqueta, name, value, defaultValue = '', onChange, error }: {
  etiqueta: string; name: string; value?: string; defaultValue?: string; onChange?: (v: string) => void; error?: string
}) {
  const idError = useId()
  const [propio, setPropio] = useState(defaultValue)
  const actual = value ?? propio
  const cambiar = (v: string) => { setPropio(v); onChange?.(v) }
  const valor = useMemo(() => aTime(actual), [actual])
  return (
    <I18nProvider locale="es-AR">
      <TimeField className="field" value={valor} onChange={(t) => cambiar(aTexto(t))} hourCycle={24} shouldForceLeadingZeros
        // con un segmento vacío React Aria sigue mandando la última hora completa: al salir del campo, lo que se manda es lo que se ve (sin hora)
        onBlur={(e) => { if (e.currentTarget.querySelector('[data-type]:not([data-type=literal])[data-placeholder]')) cambiar('') }}
        isInvalid={!!error} validationBehavior="aria" aria-describedby={error ? idError : undefined}>
        <Label>{etiqueta}</Label>
        <DateInput className="fecha hora">{(s) => <DateSegment segment={s} />}</DateInput>
        <input type="hidden" name={name} value={actual} />
        {error && <small id={idError} role="alert">{error}</small>}
      </TimeField>
    </I18nProvider>
  )
}
