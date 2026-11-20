'use client'

import { useState } from 'react'
import { CampoFecha } from '@/components/CamposDiferidos'
import { nuevoId } from '@/lib/id'
import type { TipoReserva } from '@/lib/supabase/filas'
import type { Quien } from '@/lib/integrantes'


/** "Cómo se paga": los campos que lee `leerCobro`. El id del pago sale del cliente para que reintentar no lo duplique. */
export function CamposCobro({ tipo, integrantes, hoy, valores, errores }: {
  tipo: TipoReserva; integrantes: Quien[]; hoy: string; valores: Record<string, string>; errores: Record<string, string>
}) {
  const [pagoId] = useState(() => valores.cobro_pago_id ?? nuevoId()) // el form lo remonta tras cada envío: reintentar sigue con el mismo id
  const [forma, setForma] = useState(valores.cobro || 'yo')
  const [limite, setLimite] = useState(valores.cobro_fecha_limite ?? '')
  const [pago, setPago] = useState(valores.cobro === 'pagado' ? valores.cobro_fecha ?? hoy : hoy)
  const [cobro, setCobro] = useState(valores.cobro === 'programado' ? valores.cobro_fecha ?? '' : '')
  const [quien, setQuien] = useState(valores.cobro_pagado_por ?? integrantes.find((i) => i.soyYo)?.id ?? '')
  const formas = [['yo', 'Falta pagarlo'], ['pagado', 'Ya está pago'], ['programado', 'Se cobra solo'], ...(tipo === 'alojamiento' ? [['alojamiento', 'Se paga en el alojamiento']] : [])]
  return (
    <div className="cobro">
      <input type="hidden" name="cobro_pago_id" value={pagoId} />
      <fieldset className="field"><legend>Cómo se paga</legend>
        <div className="chips">
          {formas.map(([v, t]) => (
            <label key={v} className="chip"><input type="radio" name="cobro" value={v} checked={forma === v} onChange={() => setForma(v)} /><span>{t}</span></label>
          ))}
        </div>
        {errores.cobro && <small role="alert">{errores.cobro}</small>}
      </fieldset>
      {forma === 'yo' && <CampoFecha etiqueta="Fecha límite de pago (opcional)" name="cobro_fecha_limite" value={limite} onChange={setLimite} />}
      {forma === 'pagado' && (
        <div className="pair who">
          <CampoFecha etiqueta="Fecha del pago" name="cobro_fecha" value={pago} onChange={setPago} error={errores.cobro_fecha} />
          <fieldset className="field"><legend>Pagó</legend>
            <div className="chips">
              {integrantes.filter((i) => i.activo).map((i) => (
                <label key={i.id} className="chip">
                  <input type="radio" name="cobro_pagado_por" value={i.id} checked={quien === i.id} onChange={() => setQuien(i.id)} />
                  <span>{i.soyYo ? 'Vos' : i.nombre}</span>
                </label>
              ))}
            </div></fieldset>
        </div>
      )}
      {forma === 'programado' && <CampoFecha etiqueta="Fecha del cobro" name="cobro_fecha" value={cobro} onChange={setCobro} error={errores.cobro_fecha} />}
    </div>
  )
}
