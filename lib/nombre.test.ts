import { describe, expect, it } from 'vitest'
import { debePedirNombre, destinoTrasNombre, leerNombre, nombreDeCuenta, nombresPorDefecto } from './nombre'

const fd = (nombre: string) => { const f = new FormData(); f.set('nombre', nombre); return f }

describe('nombreDeCuenta', () => {
  it('full_name, si no name, recortados; nada → null', () => {
    expect(nombreDeCuenta({ full_name: ' Chiara ' })).toBe('Chiara')
    expect(nombreDeCuenta({ name: 'Martin Giando' })).toBe('Martin Giando')
    expect(nombreDeCuenta({ full_name: '  ', name: 'Caro' })).toBe('Caro')
    expect(nombreDeCuenta({})).toBeNull()
    expect(nombreDeCuenta(undefined)).toBeNull()
    expect(nombreDeCuenta({ full_name: 3 })).toBeNull()
  })
})

describe('leerNombre', () => {
  it('recorta, exige algo y hasta 60', () => {
    expect(leerNombre(fd('  Caro '))).toEqual({ nombre: 'Caro' })
    expect(leerNombre(fd('   '))).toEqual({ error: 'Poné tu nombre.' })
    expect(leerNombre(new FormData())).toEqual({ error: 'Poné tu nombre.' })
    expect(leerNombre(fd('a'.repeat(60)))).toEqual({ nombre: 'a'.repeat(60) })
    expect(leerNombre(fd('a'.repeat(61)))).toEqual({ error: 'Usá hasta 60 letras.' })
  })
})

describe('nombresPorDefecto', () => {
  it('lo de antes de la arroba y el anterior, sin vacíos ni repetidos', () => {
    expect(nombresPorDefecto('personadepruebatalon@gmail.com', null)).toEqual(['personadepruebatalon'])
    expect(nombresPorDefecto('caro@talon.test', 'Caro')).toEqual(['caro', 'Caro'])
    expect(nombresPorDefecto('caro@talon.test', 'caro')).toEqual(['caro'])
    expect(nombresPorDefecto(null, null)).toEqual([])
  })
})

describe('debePedirNombre', () => {
  const base = { metodo: 'GET', ruta: '/viajes/x', conSesion: true, nombre: null }
  it('solo GET, con sesión, sin nombre, fuera de las rutas que no lo necesitan', () => {
    expect(debePedirNombre(base)).toBe(true)
    expect(debePedirNombre({ ...base, ruta: '/' })).toBe(true)
    expect(debePedirNombre({ ...base, ruta: '/invitacion/abc' })).toBe(true)
    expect(debePedirNombre({ ...base, metodo: 'POST' })).toBe(false)
    expect(debePedirNombre({ ...base, nombre: 'Caro' })).toBe(false)
    expect(debePedirNombre({ ...base, conSesion: false })).toBe(false)
    for (const ruta of ['/nombre', '/login', '/salir', '/api/guardar', '/auth/confirm', '/sin-conexion', '/manifest.webmanifest', '/serwist/sw.js'])
      expect(debePedirNombre({ ...base, ruta })).toBe(false)
  })
})

describe('destinoTrasNombre', () => {
  it('interno y nunca /nombre', () => {
    expect(destinoTrasNombre('/viajes/nuevo')).toBe('/viajes/nuevo')
    expect(destinoTrasNombre('/invitacion/abc')).toBe('/invitacion/abc')
    expect(destinoTrasNombre('/nombre?next=%2F')).toBe('/')
    expect(destinoTrasNombre('https://otro.com')).toBe('/')
    expect(destinoTrasNombre(undefined)).toBe('/')
  })
})
