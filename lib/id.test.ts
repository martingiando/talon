import { afterEach, expect, test, vi } from 'vitest'
import { nuevoId } from './id'

const V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

afterEach(() => vi.unstubAllGlobals())

test('sin crypto.randomUUID (http en la red local) igual da un uuid v4', () => {
  const real = globalThis.crypto
  vi.stubGlobal('crypto', { getRandomValues: real.getRandomValues.bind(real) })
  const a = nuevoId(), b = nuevoId()
  expect(a).toMatch(V4)
  expect(a).not.toBe(b)
})

test('con crypto.randomUUID lo usa', () => {
  expect(nuevoId()).toMatch(V4)
})
