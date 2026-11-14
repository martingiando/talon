import { CalendarDate, CalendarDateTime } from '@internationalized/date'
import { describe, expect, it } from 'vitest'
import { aISO, aValorAria } from './fechaAria'

describe('aValorAria', () => {
  it('fecha sola', () => expect(aValorAria('2027-09-04', false)).toEqual(new CalendarDate(2027, 9, 4)))
  it('fecha con hora de 16 y de 19', () => {
    expect(aValorAria('2027-09-04T08:10', true)).toEqual(new CalendarDateTime(2027, 9, 4, 8, 10))
    expect(aValorAria('2027-09-04T08:10:00', true)).toEqual(new CalendarDateTime(2027, 9, 4, 8, 10))
  })
  it('cambia de forma según conHora', () => {
    expect(aValorAria('2027-09-04T08:10', false)).toEqual(new CalendarDate(2027, 9, 4))
    expect(aValorAria('2027-09-04', true)).toEqual(new CalendarDateTime(2027, 9, 4, 0, 0))
  })
  it('vacío o inválido es null', () => {
    for (const s of ['', '  ', 'nada', '2027-02-30', '2027-13-01']) expect(aValorAria(s, false)).toBeNull()
  })
})

describe('aISO', () => {
  it('ida y vuelta', () => {
    expect(aISO(new CalendarDate(2027, 9, 4), false)).toBe('2027-09-04')
    expect(aISO(new CalendarDateTime(2027, 9, 4, 8, 10), true)).toBe('2027-09-04T08:10')
    expect(aISO(null, true)).toBe('')
  })
})
