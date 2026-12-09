import { beforeEach, describe, expect, test } from 'bun:test'

await import('../../../core/src/exercise/test.mocks')
const { converse } = await import('../../../core/src/exercise/conversation')
const { Factor } = await import('./Factor')

if (!('IntersectionObserver' in globalThis))
  Object.assign(globalThis, {
    IntersectionObserver: class {
      observe() {}
      unobserve() {}
      disconnect() {}
      takeRecords() {
        return []
      }
    },
  })

beforeEach(() => localStorage.clear())

describe("Factor's remediation", () => {
  test(
    'a root, its factor, then the quotient, before factoring again',
    { timeout: 30000 },
    async () => {
      const student = converse(() => <Factor id="root" expr="x^2 - 5x + 6" />)
      await student.answer('(x+2)(x+3)')
      expect(await student.waiting()).toContain('Détermine une racine')
      await student.answer('1')
      expect(await student.sees('essaie ses diviseurs')).toBe(true)
      await student.answer('2')
      expect(await student.waiting()).toContain('facteur du premier degré')
      await student.answer('x-2')
      expect(await student.waiting()).toContain('Trouve le polynôme')
      expect(await student.refusal('\\frac{x^2-5x+6}{x-2}')).toContain('Il faut un polynôme')
      await student.answer('x-3')
      expect(await student.waiting()).toContain('Factorise')
      await student.answer('(x-2)(x-3)')
      expect(student.waitingCount()).toBe(0)
    },
  )

  test('a common factor, then the quotient', { timeout: 30000 }, async () => {
    const student = converse(() => <Factor id="common" expr="6x^2 + 4x" />)
    await student.answer('2x(3x+4)')
    expect(await student.waiting()).toContain('facteur commun')
    await student.answer('2x')
    expect(await student.waiting()).toContain('Trouve le polynôme')
    await student.answer('3x+2')
    expect(await student.waiting()).toContain('Factorise')
  })

  test('a difference of squares', { timeout: 30000 }, async () => {
    const student = converse(() => <Factor id="squares" expr="x^2 - 9" />)
    await student.answer('(x-9)(x+1)')
    expect(await student.waiting()).toContain('a^2-b^2')
    await student.answer('x', '9')
    expect(await student.sees('81')).toBe(true)
    await student.answer('x', '3')
    expect(await student.waiting()).toContain('Factorise')
  })

  test(
    'a factor of the answer that can still be factored is factored first',
    { timeout: 30000 },
    async () => {
      const student = converse(() => <Factor id="nested" expr="x^3 - x" />)
      await student.answer('x(x^2-1)')
      expect(await student.sees('peut encore être factorisé')).toBe(true)
      expect(await student.waiting()).toContain('x^2-1')
    },
  )
})
