import { describe, expect, test } from 'bun:test'
import { pronounceMath } from './pronunciation'

describe('pronounceMath', () => {
  test.each([
    ['a plus b', 'a plusse b'],
    ['x carré plus trois', 'x carré plusse trois'],
    ['a carré plus b carré', 'a carré plusse b carré'],
    ['deux plus 3,5', 'deux plusse 3,5'],
    ['vingt-trois plus x', 'vingt-trois plusse x'],
  ])('says the sum in %j', (speech, said) => {
    expect(pronounceMath(speech)).toBe(said)
  })

  test.each([
    'il est plus grand que b',
    "il n'y a plus de triangle",
    "on n'a plus un seul carré",
    'de plus, a est positif',
    'a pluslong b',
  ])('leaves "plus" as it is in %j', (speech) => {
    expect(pronounceMath(speech)).toBe(speech)
  })
})
