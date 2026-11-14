import { describe, expect, it } from 'vitest'
import { aValores } from './tipos'
import { leerTramosForm, nombreTransporte, sentidoDe, valoresTramos, type Tramo } from './transporte'

const ida: Tramo = { origen: 'Buenos Aires', destino: 'Miami', salida: '2027-09-04T08:10', llegada: '2027-09-04T15:40', numero: 'AR1304' }
const vuelta: Tramo = { origen: 'Miami', destino: 'Buenos Aires', salida: '2027-09-18T17:00', llegada: '', numero: 'AR1303' }
const form = (o: Record<string, string>) => { const f = new FormData(); for (const [k, v] of Object.entries(o)) f.set(k, v); return f }
const base = {
  'ida.origen': 'Buenos Aires', 'ida.destino': 'Miami', 'ida.salida_fecha': '2027-09-04', 'ida.salida_hora': '08:10',
  'ida.llegada_fecha': '2027-09-04', 'ida.llegada_hora': '15:40', 'ida.numero': 'AR1304',
  'vuelta.origen': 'Miami', 'vuelta.destino': 'Buenos Aires', 'vuelta.salida_fecha': '2027-09-18', 'vuelta.salida_hora': '17:00', 'vuelta.numero': 'AR1303',
}

describe('sentidoDe', () => {
  it('el viaje real es ida y vuelta', () => expect(sentidoDe([ida, vuelta])).toBe('ida_y_vuelta'))
  it('una conexión el mismo día es una lista', () =>
    expect(sentidoDe([ida, { origen: 'Miami', destino: 'Orlando', salida: '2027-09-04T17:00' }])).toBe('lista'))
  it('tres tramos son una lista', () => expect(sentidoDe([ida, vuelta, ida])).toBe('lista'))
  it('un tramo es solo ida', () => expect(sentidoDe([ida])).toBe('ida'))
  it('la marca manda', () => expect(sentidoDe([ida, { ...vuelta, destino: 'Otro' }], true)).toBe('ida_y_vuelta'))
})

describe('leerTramosForm', () => {
  it('ida y vuelta devuelve dos tramos', () => {
    const r = leerTramosForm(form({ sentido: 'ida_y_vuelta', ...base }))
    expect(r.idaYVuelta).toBe(true)
    expect(r.errores).toEqual({})
    expect(r.tramos).toEqual([ida, vuelta])
  })
  it('solo ida ignora la vuelta', () => {
    const r = leerTramosForm(form({ sentido: 'ida', ...base }))
    expect(r.tramos).toEqual([ida])
    expect(r.idaYVuelta).toBe(false)
  })
  it('sin origen da el error', () => {
    const r = leerTramosForm(form({ sentido: 'ida', ...base, 'ida.origen': '' }))
    expect(r.errores['ida.origen']).toBe('Poné de dónde sale.')
  })
  it('llegar antes de salir da el error en su campo', () => {
    const r = leerTramosForm(form({ sentido: 'ida', ...base, 'ida.llegada_fecha': '2027-09-03' }))
    expect(r.errores['ida.llegada_fecha']).toBe('Llega antes de salir. Revisá el día y la hora.')
  })
})

it('nombreTransporte', () => {
  expect(nombreTransporte([ida, vuelta], true)).toBe('Buenos Aires ⇄ Miami')
  expect(nombreTransporte([ida], false)).toBe('Buenos Aires → Miami')
})

it('valoresTramos vuelve a los campos', () => {
  const v = valoresTramos([ida, vuelta], true)
  expect(v).toMatchObject({ sentido: 'ida_y_vuelta', 'ida.salida_hora': '08:10', 'vuelta.salida_fecha': '2027-09-18', 'vuelta.llegada_fecha': '' })
})

it('aValores deja una conexión como lista', () => {
  const v = aValores({ inicio: null, fin: null, incluye: [], precio_cents: null, detalles: { tramos: [ida, { origen: 'Miami', destino: 'Orlando', salida: '2027-09-04T17:00' }] } }, 'transporte')
  expect(v.sentido).toBe('lista')
  expect(v['tramos.1.destino']).toBe('Orlando')
})
