import { describe, expect, it } from 'bun:test'
import { readFileSync } from 'node:fs'
import { findExamples } from './examples'

describe('findExamples', () => {
  it("gives the uses a step's doc comment shows, as a page writes them", () => {
    const source = readFileSync(
      `${import.meta.dir}/../../exercises/math/calculus/Derivative.step`,
      'utf8',
    )
    expect(findExamples(source).map((example) => example.code)).toEqual([
      '<Derivative id="derivee" f="x^3 - 2x" />\n<Derivative id="derivee-leibniz" f="x^3 - 2x" notation="leibniz" />\n<Derivative id="derivee-t" f="a t^2" variable="t" />\n',
    ])
  })

  it('says where an example starts, to report its mistakes there', () => {
    const source = '/**\n * Asks.\n *\n * @example\n * <A id="a" />\n */\nstep A\n'
    const [example] = findExamples(source)
    expect(source.slice(example!.offset)).toStartWith('<A id="a" />')
  })

  it('ends an example at the next tag, and reads none in the helpers', () => {
    const source =
      '/**\n * @example\n * <A id="a" />\n * @see B\n */\nstep A\n\nhelpers\n\n/** @example f() */\nconst f = () => 1\n'
    expect(findExamples(source).map((example) => example.code)).toEqual(['<A id="a" />\n'])
  })
})
