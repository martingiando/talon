import { test, expect } from 'vitest'
import { hoyISO, diasEntre, diaCorto, fechaLarga, fechaCorta, rango, rangoCorto, cuentaRegresiva, plazo, hora, ahoraLocal, diaLargo, hoyDispositivo } from './fechas'

test('fechas', () => {
  expect(hoyISO(new Date('2026-11-13T02:00:00Z'))).toBe('2026-11-12')   // Buenos Aires es UTC−3
  expect(diasEntre('2026-11-13', '2027-09-04')).toBe(295)
  expect(diaCorto('2027-09-04')).toBe('sáb 4 de sep')
  expect(fechaLarga('2027-09-07')).toBe('7 de septiembre de 2027')
  expect(fechaCorta('2026-07-07T00:00:00')).toBe('7 jul 2026')
  expect(rango('2027-09-04', '2027-09-18')).toBe('4 al 18 de septiembre de 2027')
  expect(rango('2027-08-30', '2027-09-02')).toBe('30 de agosto al 2 de septiembre de 2027')
  expect(rango('2026-12-28', '2027-01-03')).toBe('28 de diciembre de 2026 al 3 de enero de 2027')
  expect(rangoCorto('2027-09-14T15:00:00', '2027-09-18T11:00:00')).toBe('14 al 18 de sep')
  expect(rangoCorto('2027-09-16', '2027-09-16')).toBe('16 de sep')
  expect(rangoCorto('2027-09-16T10:00:00', '2027-09-16T18:00:00')).toBe('16 de sep')
  expect(rangoCorto('2027-08-30', '2027-09-02')).toBe('30 de ago al 2 de sep')
  expect(cuentaRegresiva('2026-11-13', '2027-09-04', '2027-09-18')).toBe('Faltan 295 días')
  expect(cuentaRegresiva('2027-09-03', '2027-09-04', '2027-09-18')).toBe('Falta 1 día')
  expect(cuentaRegresiva('2027-09-04', '2027-09-04', '2027-09-18')).toBe('Empieza hoy')
  expect(cuentaRegresiva('2027-09-10', '2027-09-04', '2027-09-18')).toBe('En curso')
  expect(cuentaRegresiva('2027-09-19', '2027-09-04', '2027-09-18')).toBeNull()
  expect(plazo('2027-09-07', '2027-09-07')).toBe('Vence hoy')
  expect(plazo('2027-09-06', '2027-09-07')).toBe('Vence mañana')
  expect(plazo('2027-08-10', '2027-09-07')).toBe('Vence en 28 días')
  expect(plazo('2027-09-08', '2027-09-07')).toBe('Venció ayer')
  expect(plazo('2027-09-10', '2027-09-07')).toBe('Venció hace 3 días')
  expect(hora('2027-09-04T16:15:00')).toBe('16:15')
  expect(hora('2027-09-04')).toBeNull()
})

test('ahoraLocal: fecha y hora en Buenos Aires', () => {
  expect(ahoraLocal(new Date('2027-09-04T12:30:00Z'))).toEqual({ fecha: '2027-09-04', hora: '09:30' })
  expect(ahoraLocal(new Date('2027-09-04T02:00:00Z'))).toEqual({ fecha: '2027-09-03', hora: '23:00' })
})

test('diaLargo y hoyDispositivo', () => {
  expect(diaLargo('2027-09-07')).toBe('Martes 7 de septiembre')
  expect(diaLargo('2027-09-12')).toBe('Domingo 12 de septiembre')
  expect(hoyDispositivo(new Date(2027, 8, 7, 23, 30))).toBe('2027-09-07')
})
