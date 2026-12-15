import { describe, expect, test } from 'bun:test'
import { parseScript } from './script'

const script = `
title  Factoriser une différence de carrés

write      x^2 - 9
say        Factorisons x carré moins neuf.
say        On reconnaît deux carrés : @b neuf, après @a x carré.
  at a     highlight x^2
  at b     highlight 9
transform  (x - 3)(x + 3)
box
`

describe('parseScript', () => {
  test('reads a script into the steps the renderer plays', () => {
    const plan = parseScript(script)
    expect(plan.title).toBe('Factoriser une différence de carrés')
    expect(plan.steps.map((step) => step.kind)).toEqual(['write', 'say', 'say', 'transform', 'box'])
  })

  test('removes the marks from the narration and keeps where they were', () => {
    const say = parseScript(script).steps[2]!
    if (say.kind !== 'say') throw new Error('expected a sentence')
    expect(say.text).toBe('On reconnaît deux carrés : neuf, après x carré.')
    expect(say.cues.map((cue) => say.text.slice(cue.at))).toEqual([
      'neuf, après x carré.',
      'x carré.',
    ])
  })

  test('isolates the parts that a sentence highlights in the formula shown', () => {
    expect(parseScript(script).steps[0]).toEqual({
      kind: 'write',
      tex: 'x^2 - 9',
      isolate: ['9', 'x^2'],
    })
  })

  test('takes a mark at the start of a sentence', () => {
    const plan = parseScript('say @n Or, a carré moins b carré.\n  at n note a^2 - b^2')
    expect(plan.steps[0]).toEqual({
      kind: 'say',
      text: 'Or, a carré moins b carré.',
      cues: [{ at: 0, action: { kind: 'note', tex: 'a^2 - b^2' } }],
    })
  })

  test.each([
    ['dance', 'line 1: unknown command "dance"'],
    ['highlight x', 'line 1: there is no formula to highlight: write one first'],
    ['write x^2\nhighlight y', 'line 2: y is not part of the formula shown, x^2'],
    ['say Voici @a x.', 'line 1: @a has no "at a" line below it'],
    ['say Voici x.\n  at a box', 'line 2: the sentence above has no @a'],
    ['write x\nat a box', 'line 2: "at" goes under the "say"'],
    ['write x\nsay @a @a x.', 'line 2: @a is used twice'],
    ['wait soon', 'line 1: wait needs a number of seconds'],
    ['box now', 'line 1: box takes nothing after it'],
    ['write x', 'line 1: the video says nothing'],
  ])('reports %j with its line', (source, message) => {
    expect(() => parseScript(source)).toThrow(message)
  })
})
