import { describe, expect, it } from 'vitest'
import { fd } from '@/lib/pruebas'
import { leerReserva } from './leer'

const base = { monedaViaje: 'USD' }
const errs = (...a: Parameters<typeof leerReserva>) => { const r = leerReserva(...a); return r.ok ? {} as Record<string, string> : r.errores }
const fila = (...a: Parameters<typeof leerReserva>) => { const r = leerReserva(...a); if (!r.ok) throw new Error(JSON.stringify(r.errores)); return r.fila }

describe('leerReserva', () => {
  it('alojamiento reservado', () => {
    expect(leerReserva('alojamiento', fd({ titulo: 'Hotel RIU', estado: 'reservada', ciudad: 'Miami',
      inicio: '2027-09-14T15:00', fin: '2027-09-18T11:00', precio: '920,23', moneda: 'USD', codigo: 'RZ51902',
      incluye: 'Desayuno\n\n Valija 23 kg ', link: 'riu.com/miami' }), base)).toMatchObject({ ok: true, fila: {
      estado: 'reservada', precio_cents: 92023, moneda: 'USD', inicio: '2027-09-14T15:00:00', fin: '2027-09-18T11:00:00',
      incluye: ['Desayuno', 'Valija 23 kg'], link: 'https://riu.com/miami' } })
  })
  it('errores', () => {
    expect(leerReserva('alojamiento', fd({ titulo: 'X', ciudad: '', precio: '450,000' }), base)).toMatchObject({ ok: false, errores: {
      ciudad: 'Poné la ciudad: con ella se arma el itinerario.', precio: '¿Quisiste decir 450.000? Acá la coma separa los centavos.' } })
    expect(errs('excursion', fd({ titulo: 'X', precio: '0' }), base).precio).toBe('Si no tiene costo, dejalo vacío.')
    expect(errs('excursion', fd({ titulo: 'X', precio: 'abc' }), base).precio).toBe('Escribí el monto con números, por ejemplo 1.545,60.')
    expect(errs('excursion', fd({ titulo: 'X', link: 'javascript:alert(1)' }), base).link).toBe('Pegá un link que empiece con https://.')
    expect(errs('excursion', fd({ titulo: 'X', inicio: '2027-09-10T10:00', fin: '2027-09-09T10:00' }), base).fin).toBe('Termina antes de empezar. Revisá las fechas.')
    expect(errs('excursion', fd({ titulo: '' }), base).titulo).toBe('Poné un nombre.')
  })
  it('precio y moneda', () => {
    expect(fila('excursion', fd({ titulo: 'X', precio: '' }), base)).toMatchObject({ precio_cents: null, moneda: null })
    expect(fila('excursion', fd({ titulo: 'X', precio: '10' }), base).moneda).toBe('USD')
  })
  it('transporte: título y fechas salen de los tramos', () => {
    const t = fila('transporte', fd({ medio: 'avion', titulo: '',
      'tramos.0.origen': 'Buenos Aires', 'tramos.0.destino': 'Panamá', 'tramos.0.salida': '2027-09-04T01:10', 'tramos.0.llegada': '2027-09-04T07:00',
      'tramos.1.origen': 'Panamá', 'tramos.1.destino': 'Miami', 'tramos.1.salida': '2027-09-04T09:00', 'tramos.1.llegada': '2027-09-04T16:15' }), base)
    expect(t).toMatchObject({ titulo: 'Buenos Aires → Miami', inicio: '2027-09-04T01:10:00', fin: '2027-09-04T16:15:00' })
    expect((t.detalles as { tramos: unknown[] }).tramos).toHaveLength(2)
    expect(errs('transporte', fd({ medio: 'micro', titulo: 'X' }), base).tramos).toBe('Agregá al menos un tramo.')
  })
  it('parque: fechas sin hora', () => {
    expect(fila('parque', fd({ titulo: '3-Day Ticket', inicio: '2027-09-06', fin: '2027-09-10' }), base).inicio).toBe('2027-09-06T00:00:00')
  })
  it('paquete con incluidas', () => {
    const p = fila('paquete', fd({ titulo: 'Disney', estado: 'reservada', precio: '2.305,76',
      'incluidas.0.tipo': 'alojamiento', 'incluidas.0.titulo': 'Art of Animation', 'incluidas.0.ciudad': 'Orlando',
      'incluidas.0.inicio': '2027-09-06T16:00', 'incluidas.0.fin': '2027-09-10T11:00' }), base)
    expect(p.incluidas).toEqual([expect.objectContaining({ tipo: 'alojamiento', titulo: 'Art of Animation', ciudad: 'Orlando', precio_cents: null })])
    expect(errs('paquete', fd({ titulo: 'X', 'incluidas.0.tipo': 'paquete', 'incluidas.0.titulo': 'Y' }), base)['incluidas.0.tipo']).toBe('Un paquete no puede ir dentro de otro.')
  })
  it('paquete: incluida transporte en línea solo pide titulo', () => {
    const p = fila('paquete', fd({ titulo: 'Disney', 'incluidas.0.tipo': 'transporte', 'incluidas.0.titulo': 'Vuelo ida' }), base)
    expect(p.incluidas).toEqual([expect.objectContaining({ tipo: 'transporte', titulo: 'Vuelo ida' })])
  })
  it('paquete: el error usa el N de la fila aunque haya filas vacías antes', () => {
    expect(errs('paquete', fd({ titulo: 'X', 'incluidas.0.titulo': '', 'incluidas.1.tipo': 'alojamiento', 'incluidas.1.titulo': 'Y' }), base))
      .toMatchObject({ 'incluidas.1.ciudad': 'Poné la ciudad: con ella se arma el itinerario.' })
  })
  it('incluida ignora la plata', () => {
    expect(fila('alojamiento', fd({ titulo: 'X', ciudad: 'Orlando', precio: '100', estado: 'reservada' }), { ...base, incluida: true }))
      .toMatchObject({ precio_cents: null, moneda: null })
  })
})
