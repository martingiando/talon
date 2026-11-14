import { describe, expect, it } from 'vitest'
import { fd } from '@/lib/pruebas'
import { leerPlan } from './leer'

const RES = '6f1c2d3e-4b5a-4c6d-8e7f-0a1b2c3d4e5f'
const base = { titulo: ' Magic Kingdom ', hora: '10:00', dia: '2027-09-07', lugar: '', notas: '', reserva_id: '', orden: '3.5' }
const errs = (campos: Record<string, string>) => { const r = leerPlan(fd(campos)); return r.ok ? {} as Record<string, string> : r.errores }

describe('leerPlan', () => {
  it('normaliza los campos válidos', () => {
    expect(leerPlan(fd(base))).toEqual({ ok: true, fila: { titulo: 'Magic Kingdom', hora: '10:00', dia: '2027-09-07', lugar: null, notas: null, reserva_id: null, orden: 3.5 } })
    expect(leerPlan(fd({ ...base, hora: '', lugar: ' Orlando ', notas: 'Llevar agua', reserva_id: RES })))
      .toEqual({ ok: true, fila: { titulo: 'Magic Kingdom', hora: null, dia: '2027-09-07', lugar: 'Orlando', notas: 'Llevar agua', reserva_id: RES, orden: 3.5 } })
  })
  it('valida día, título, hora, reserva y orden', () => {
    expect(errs({ ...base, dia: '2027-02-31' }).dia).toBe('Elegí un día válido.')
    expect(errs({ ...base, dia: '' }).dia).toBe('Elegí un día válido.')
    expect(errs({ ...base, titulo: '  ' }).titulo).toBe('Poné un título.')
    expect(errs({ ...base, titulo: 'x'.repeat(201) }).titulo).toBe('Es muy largo: hasta 200 caracteres.')
    expect(errs({ ...base, hora: '25:00' }).hora).toBe('Poné una hora válida.')
    expect(errs({ ...base, reserva_id: 'otra' }).reserva_id).toBe('Elegí una reserva de este viaje.')
    expect(errs({ ...base, orden: 'x' }).orden).toBeDefined()
  })
  it('sin orden es un error, no el principio del día', () => {
    const { orden: _, ...sinOrden } = base
    expect(errs(sinOrden).orden).toBe('Algo salió mal con el formulario. Cerralo y abrilo de nuevo.')
    expect(errs({ ...base, orden: '' }).orden).toBe('Algo salió mal con el formulario. Cerralo y abrilo de nuevo.')
    expect(errs({ ...base, orden: '0' })).toEqual({})
    expect(errs(base)).toEqual({})
  })
})
