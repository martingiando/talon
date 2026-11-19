import { describe, expect, it } from 'vitest'
import { fd } from '@/lib/pruebas'
import { juntar, separar } from './fechahora'
import { leerReserva } from './leer'
import { aValores } from './tipos'

const base = { monedaViaje: 'USD' }
const errs = (...a: Parameters<typeof leerReserva>) => { const r = leerReserva(...a); return r.ok ? {} as Record<string, string> : r.errores }
const fila = (...a: Parameters<typeof leerReserva>) => { const r = leerReserva(...a); if (!r.ok) throw new Error(JSON.stringify(r.errores)); return r.fila }

describe('leerReserva', () => {
  it('sin_precio ignora el precio', () => {
    expect(leerReserva('excursion', fd({ titulo: 'X', precio: '100', moneda: 'USD', sin_precio: 'on' }), base))
      .toMatchObject({ ok: true, fila: { precio_cents: null, moneda: null, sin_precio: true } })
  })
  it('extra sin fechas ni precio', () => {
    expect(fila('extra', fd({ titulo: 'Seguro de viaje', estado: 'reservada', sin_precio: 'on' }), base))
      .toMatchObject({ tipo: 'extra', inicio: null, fin: null, precio_cents: null, sin_precio: true, estado: 'reservada' })
  })
  it('alojamiento reservado', () => {
    expect(leerReserva('alojamiento', fd({ titulo: 'Hotel RIU', estado: 'reservada', ciudad: 'Miami',
      inicio: '2027-09-14', inicio_hora: '15:00', fin: '2027-09-18', fin_hora: '11:00', precio: '920,23', moneda: 'USD', codigo: 'RZ51902',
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
    expect(errs('excursion', fd({ titulo: 'X', inicio: '2027-09-10', inicio_hora: '10:00', fin: '2027-09-09', fin_hora: '10:00' }), base).fin).toBe('Termina antes de empezar. Revisá las fechas.')
    expect(errs('excursion', fd({ titulo: '' }), base).titulo).toBe('Poné un nombre.')
  })
  it('notas y link de más de 2000 caracteres: error en el campo, no el genérico de la base', () => {
    const largo = 'Es muy largo: hasta 2000 caracteres.'
    expect(errs('excursion', fd({ titulo: 'X', notas: 'a'.repeat(2001) }), base).notas).toBe(largo)
    expect(errs('excursion', fd({ titulo: 'X', link: 'https://x.com/' + 'a'.repeat(2000) }), base).link).toBe(largo)
    expect(errs('excursion', fd({ titulo: 'X', notas: 'a'.repeat(2000) }), base).notas).toBeUndefined()
  })
  it('juntar y separar', () => {
    expect(juntar('2027-09-04', '15:00')).toBe('2027-09-04T15:00')
    expect(juntar('2027-09-04', '')).toBe('2027-09-04T00:00')
    expect(juntar('', '10:00')).toBe('')
    expect(separar('2027-09-04T00:00:00')).toEqual({ fecha: '2027-09-04', hora: '' })
    expect(separar('2027-09-04T15:00:00')).toEqual({ fecha: '2027-09-04', hora: '15:00' })
  })
  it('alojamiento: check-in y checkout con su hora', () => {
    expect(fila('alojamiento', fd({ titulo: 'Airbnb Sunny Isles Beach', ciudad: 'Miami', inicio: '2027-09-04', inicio_hora: '15:00', fin: '2027-09-06', fin_hora: '11:00' }), base))
      .toMatchObject({ inicio: '2027-09-04T15:00:00', fin: '2027-09-06T11:00:00' })
  })
  it('excursión: el mismo día con una sola hora es válida; con las dos al revés, no', () => {
    expect(fila('excursion', fd({ titulo: 'Everglades', inicio: '2027-09-07', inicio_hora: '09:00', fin: '2027-09-07' }), base))
      .toMatchObject({ inicio: '2027-09-07T09:00:00', fin: '2027-09-07T00:00:00' })
    expect(errs('excursion', fd({ titulo: 'Everglades', inicio: '2027-09-07', inicio_hora: '18:00', fin: '2027-09-07', fin_hora: '09:00' }), base).fin)
      .toBe('Termina antes de empezar. Revisá las fechas.')
  })
  it('editar sin tocar nada devuelve lo mismo', () => {
    const f = fila('alojamiento', fd({ titulo: 'Airbnb', ciudad: 'Miami', inicio: '2027-09-04', fin: '2027-09-06' }), base)
    const v = aValores({ ...f, incluye: [], precio_cents: null } as never, 'alojamiento')
    expect(v).toMatchObject({ inicio: '2027-09-04', inicio_hora: '', fin: '2027-09-06', fin_hora: '' })
    expect(fila('alojamiento', fd({ titulo: 'Airbnb', ciudad: 'Miami', inicio: v.inicio, inicio_hora: v.inicio_hora, fin: v.fin, fin_hora: v.fin_hora }), base))
      .toMatchObject({ inicio: f.inicio, fin: f.fin })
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
  it('transporte: una vuelta antes de la ida se marca en su día de salida, que es donde se ve', () => {
    const tramos = { 'ida.origen': 'Buenos Aires', 'ida.destino': 'Miami', 'ida.salida_fecha': '2027-09-18',
      'vuelta.origen': 'Miami', 'vuelta.destino': 'Buenos Aires', 'vuelta.salida_fecha': '2027-09-04' }
    expect(errs('transporte', fd({ medio: 'avion', sentido: 'ida_y_vuelta', ...tramos }), base)['vuelta.salida_fecha'])
      .toBe('La vuelta es antes que la ida. Revisá el día y la hora.')
    const parte = Object.fromEntries(Object.entries({ tipo: 'transporte', medio: 'avion', sentido: 'ida_y_vuelta', ...tramos }).map(([k, v]) => [`incluidas.0.${k}`, v]))
    expect(errs('paquete', fd({ titulo: 'Disney', ...parte }), base)['incluidas.0.vuelta.salida_fecha'])
      .toBe('La vuelta es antes que la ida. Revisá el día y la hora.')
    // sale antes que la ida pero llega después: el fin del viaje queda en orden y igual es un error
    expect(errs('transporte', fd({ medio: 'avion', sentido: 'ida_y_vuelta', ...tramos, 'vuelta.llegada_fecha': '2027-09-20' }), base)['vuelta.salida_fecha'])
      .toBe('La vuelta es antes que la ida. Revisá el día y la hora.')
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
  it('paquete: un transporte incluido pide medio y tramos', () => {
    expect(errs('paquete', fd({ titulo: 'Disney', 'incluidas.0.tipo': 'transporte', 'incluidas.0.titulo': 'Vuelo ida', 'incluidas.0.sentido': 'ida' }), base))
      .toMatchObject({ 'incluidas.0.medio': 'Elegí el medio.', 'incluidas.0.ida.origen': 'Poné de dónde sale.' })
  })
  it('paquete: transporte incluido con tramos y horas', () => {
    const p = fila('paquete', fd({ titulo: 'Disney',
      'incluidas.0.tipo': 'transporte', 'incluidas.0.medio': 'avion', 'incluidas.0.sentido': 'ida_y_vuelta',
      'incluidas.0.ida.origen': 'Buenos Aires', 'incluidas.0.ida.destino': 'Orlando', 'incluidas.0.ida.salida_fecha': '2027-09-04', 'incluidas.0.ida.salida_hora': '08:10',
      'incluidas.0.vuelta.origen': 'Orlando', 'incluidas.0.vuelta.destino': 'Buenos Aires', 'incluidas.0.vuelta.salida_fecha': '2027-09-18' }), base)
    expect(p.incluidas![0]).toMatchObject({ tipo: 'transporte', titulo: 'Buenos Aires ⇄ Orlando', inicio: '2027-09-04T08:10:00' })
    expect(p.incluidas![0].detalles).toMatchObject({ ida_y_vuelta: true, tramos: [expect.anything(), expect.anything()] })
  })
  it('paquete: alojamiento incluido con hora de check-in', () => {
    const p = fila('paquete', fd({ titulo: 'Disney', 'incluidas.0.tipo': 'alojamiento', 'incluidas.0.titulo': 'Art of Animation', 'incluidas.0.ciudad': 'Orlando',
      'incluidas.0.inicio': '2027-09-06', 'incluidas.0.inicio_hora': '16:00', 'incluidas.0.fin': '2027-09-10' }), base)
    expect(p.incluidas![0].inicio).toBe('2027-09-06T16:00:00')
  })
  it('paquete: un extra incluido sin fechas', () => {
    expect(fila('paquete', fd({ titulo: 'Disney', 'incluidas.0.tipo': 'extra', 'incluidas.0.titulo': 'Express Pass' }), base).incluidas![0])
      .toMatchObject({ tipo: 'extra', inicio: null })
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
