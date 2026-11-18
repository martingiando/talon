import { describe, expect, it } from 'vitest'
import { PASOS, leerVistos, pendientes, unir, vistosDe } from './visita'

describe('visita guiada', () => {
  it('los pasos van en orden, con id fijo y su objetivo', () => {
    expect(PASOS.map((p) => p.id)).toEqual(['reserva', 'dias', 'reservas', 'pagos', 'equipaje'])
    expect(PASOS.map((p) => p.objetivo)).toEqual(PASOS.map((p) => `[data-visita="${p.id}"]`))
    expect(PASOS.map((p) => p.titulo)).toEqual(['Empezá por acá', 'Días', 'Reservas', 'Pagos', 'Tu equipaje'])
    expect(PASOS[0].texto).toBe('Cargá lo que ya reservaste por tu cuenta: el vuelo, el hotel, las entradas. Talón no reserva ni paga por vos, solo lo anota.')
  })

  it('leerVistos: lo que no es un array de strings cuenta como nada visto', () => {
    expect(leerVistos(null)).toEqual([])
    expect(leerVistos('no es json')).toEqual([])
    expect(leerVistos('{"dias":true}')).toEqual([])
    expect(leerVistos('"dias"')).toEqual([])
    expect(leerVistos('["dias",3,null,"pagos"]')).toEqual(['dias', 'pagos'])
  })

  it('pendientes: solo lo que falta, en orden', () => {
    const ids = (v: string[]) => pendientes(PASOS, v).map((p) => p.id)
    expect(ids([])).toEqual(['reserva', 'dias', 'reservas', 'pagos', 'equipaje'])
    expect(ids(['reserva', 'dias', 'reservas', 'pagos'])).toEqual(['equipaje'])
    expect(ids(['viejo', 'dias'])).toEqual(['reserva', 'reservas', 'pagos', 'equipaje'])
    expect(ids(PASOS.map((p) => p.id))).toEqual([])
  })

  it('unir: sin repetidos y en orden de llegada', () => {
    expect(unir(['dias'], ['dias', 'pagos'])).toEqual(['dias', 'pagos'])
    expect(unir([], [])).toEqual([])
  })

  it('vistosDe: lo que guarda la cuenta, si no es una lista de strings, es nada', () => {
    expect(vistosDe(undefined)).toEqual([])
    expect(vistosDe('dias')).toEqual([])
    expect(vistosDe({ dias: true })).toEqual([])
    expect(vistosDe(['dias', 3, null, 'pagos'])).toEqual(['dias', 'pagos'])
  })
})
