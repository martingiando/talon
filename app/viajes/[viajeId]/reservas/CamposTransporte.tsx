'use client'

import { useState } from 'react'
import { Campo } from '@/components/Campo'
import { CampoFecha } from '@/components/Fecha'
import { CampoHora } from '@/components/Hora'

const CLAVES = ['origen', 'destino', 'salida_fecha', 'salida_hora', 'llegada_fecha', 'llegada_hora', 'numero']

/** Solo ida o ida y vuelta. Los campos se mandan como `ida.*` y `vuelta.*` (los lee `leerTramosForm`).
 *  Con `prefijo` (una parte de un paquete: 'incluidas.0.'), los names y las claves de valores y errores lo llevan adelante. */
export function CamposTransporte({ valores, errores, viaje, prefijo = '' }: {
  valores: Record<string, string>
  errores: Record<string, string>
  viaje: { inicio: string; fin: string }
  prefijo?: string
}) {
  const n = (c: string) => prefijo + c
  const [v, setV] = useState(valores)
  const [sentido, setSentido] = useState(valores[n('sentido')] === 'ida_y_vuelta' ? 'ida_y_vuelta' : 'ida')
  const poner = (k: string, x: string) => setV((p) => ({ ...p, [k]: x }))

  const elegir = (s: string) => {
    setSentido(s)
    // la vuelta vacía arranca con la ida al revés
    if (s === 'ida_y_vuelta' && !v[n('vuelta.origen')] && !v[n('vuelta.destino')])
      setV((p) => ({ ...p, [n('vuelta.origen')]: p[n('ida.destino')] ?? '', [n('vuelta.destino')]: p[n('ida.origen')] ?? '' }))
  }
  const lado = (l: 'ida' | 'vuelta') => {
    const k = (c: string) => n(`${l}.${c}`)
    return (
      <fieldset className="tramo">
        <legend>{l === 'ida' ? 'Ida' : 'Vuelta'}</legend>
        <div className="pair dos">
          <Campo etiqueta="Sale de" name={k('origen')} value={v[k('origen')] ?? ''} onChange={(e) => poner(k('origen'), e.target.value)} error={errores[k('origen')]} />
          <Campo etiqueta="Llega a" name={k('destino')} value={v[k('destino')] ?? ''} onChange={(e) => poner(k('destino'), e.target.value)} error={errores[k('destino')]} />
        </div>
        <div className="pair hd">
          <CampoHora etiqueta="Hora de salida (opcional)" name={k('salida_hora')} value={v[k('salida_hora')] ?? ''} onChange={(x) => poner(k('salida_hora'), x)} />
          <CampoFecha etiqueta="Día de salida" name={k('salida_fecha')} value={v[k('salida_fecha')] ?? ''} mesInicial={l === 'ida' ? viaje.inicio : viaje.fin}
            // la llegada vacía (o que seguía a la salida, p. ej. al escribir el año) toma el día de la salida; se puede cambiar (un vuelo que llega al día siguiente)
            onChange={(x) => setV((p) => ({ ...p, [k('salida_fecha')]: x, ...(x && (!p[k('llegada_fecha')] || p[k('llegada_fecha')] === p[k('salida_fecha')]) && { [k('llegada_fecha')]: x }) }))}
            error={errores[k('salida_fecha')]} />
        </div>
        <div className="pair hd">
          <CampoHora etiqueta="Hora de llegada (opcional)" name={k('llegada_hora')} value={v[k('llegada_hora')] ?? ''} onChange={(x) => poner(k('llegada_hora'), x)} />
          <CampoFecha etiqueta="Día de llegada (opcional)" name={k('llegada_fecha')} value={v[k('llegada_fecha')] ?? ''} onChange={(x) => poner(k('llegada_fecha'), x)}
            mesInicial={v[k('salida_fecha')] || (l === 'ida' ? viaje.inicio : viaje.fin)} error={errores[k('llegada_fecha')]} />
        </div>
        <Campo etiqueta="Número de vuelo o servicio (opcional)" name={k('numero')} value={v[k('numero')] ?? ''} onChange={(e) => poner(k('numero'), e.target.value)} />
      </fieldset>
    )
  }
  return (
    <>
      <fieldset className="field">
        <legend>Tipo de viaje</legend>
        <div className="chips">
          <label className="chip"><input type="radio" name={n('sentido')} value="ida" checked={sentido === 'ida'} onChange={() => elegir('ida')} /><span>Solo ida</span></label>
          <label className="chip"><input type="radio" name={n('sentido')} value="ida_y_vuelta" checked={sentido === 'ida_y_vuelta'} onChange={() => elegir('ida_y_vuelta')} /><span>Ida y vuelta</span></label>
        </div>
      </fieldset>
      {lado('ida')}
      {sentido === 'ida_y_vuelta' && lado('vuelta')}
    </>
  )
}
