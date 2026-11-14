'use client'

import { Time } from '@internationalized/date'
import { useId, useMemo } from 'react'
import { I18nProvider } from 'react-aria-components/I18nProvider'
import { DateInput, DateSegment, Label, TimeField } from 'react-aria-components/TimeField'

const aTime = (v: string) => (/^\d{2}:\d{2}$/.test(v) ? new Time(Number(v.slice(0, 2)), Number(v.slice(3))) : null)
const aTexto = (t: Time | null) => (t ? `${String(t.hour).padStart(2, '0')}:${String(t.minute).padStart(2, '0')}` : '')

/** Hora de 24 h con la caja de `.fecha`. `value` es 'HH:MM' o ''. El input oculto manda 'HH:MM' (el name de React Aria mandaría 'HH:MM:SS'). */
export function CampoHora({ etiqueta, name, value, onChange, error }: {
  etiqueta: string; name: string; value: string; onChange: (v: string) => void; error?: string
}) {
  const idError = useId()
  const valor = useMemo(() => aTime(value), [value])
  return (
    <I18nProvider locale="es-AR">
      <TimeField className="field" value={valor} onChange={(t) => onChange(aTexto(t))} hourCycle={24} shouldForceLeadingZeros
        // con un segmento vacío React Aria sigue mandando la última hora completa: al salir del campo, lo que se manda es lo que se ve (sin hora)
        onBlur={(e) => { if (e.currentTarget.querySelector('[data-type]:not([data-type=literal])[data-placeholder]')) onChange('') }}
        isInvalid={!!error} validationBehavior="aria" aria-describedby={error ? idError : undefined}>
        <Label>{etiqueta}</Label>
        <DateInput className="fecha hora">{(s) => <DateSegment segment={s} />}</DateInput>
        <input type="hidden" name={name} value={value} />
        {error && <small id={idError} role="alert">{error}</small>}
      </TimeField>
    </I18nProvider>
  )
}
