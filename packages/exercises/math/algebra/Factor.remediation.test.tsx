import { beforeEach, describe, expect, test } from 'bun:test'

await import('../../../core/src/exercise/test.mocks')
const { converse } = await import('../../../core/src/exercise/conversation')
const { Factor } = await import('./Factor')
const { CommonFactor } = await import('./CommonFactor')
const { FactorFromRoot } = await import('./FactorFromRoot')
const { Quotient } = await import('./Quotient')
const { RemarkableIdentity } = await import('./RemarkableIdentity')
const { Root } = await import('./Root')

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
  test('a root, its factor, then the quotient, before factoring again', async () => {
    const student = converse(() => <Factor id="root" expr="x^2 - 5x + 6" />)
    await student.answer('(x+2)(x+3)')
    await student.sees("Ta réponse n'est pas égale à x^2 - 5x + 6")
    expect(await student.waiting()).toBe(Root)
    await student.answer('1')
    await student.sees('essaie ses diviseurs')
    await student.answer('2')
    expect(await student.waiting()).toBe(FactorFromRoot)
    await student.answer('x-2')
    expect(await student.waiting()).toBe(Quotient)
    expect(await student.refusal('\\frac{x^2-5x+6}{x-2}')).toContain('Il faut un polynôme')
    await student.answer('x-3')
    expect(await student.waiting()).toBe(Factor)
    await student.answer('(x-2)(x-3)')
    expect(await student.waitingCount()).toBe(0)
  })

  test('a common factor, then the quotient', async () => {
    const student = converse(() => <Factor id="common" expr="6x^2 + 4x" />)
    await student.answer('2x(3x+4)')
    expect(await student.waiting()).toBe(CommonFactor)
    await student.answer('2x')
    expect(await student.waiting()).toBe(Quotient)
    await student.answer('3x+2')
    expect(await student.waiting()).toBe(Factor)
  })

  test('a difference of squares', async () => {
    const student = converse(() => <Factor id="squares" expr="x^2 - 9" />)
    await student.answer('(x-9)(x+1)')
    expect(await student.waiting()).toBe(RemarkableIdentity)
    await student.sees('x^2 - 9 = a^2 - b^2')
    await student.answer('x', '9')
    await student.sees('a^2 - b^2 = x^2 - 81')
    await student.answer('x', '3')
    expect(await student.waiting()).toBe(Factor)
  })

  test('a factor of the answer that can still be factored is factored first', async () => {
    const student = converse(() => <Factor id="nested" expr="x^3 - x" />)
    await student.answer('x(x^2-1)')
    await student.sees('peut encore être factorisé')
    expect(await student.waiting()).toBe(Factor)
    expect(await student.prompt()).toContain('x^2-1')
  })
})
