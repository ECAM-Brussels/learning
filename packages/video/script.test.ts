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
    expect(say.cues.map((cue) => say.speech.slice(cue.at))).toEqual([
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
      speech: 'Or, a carré moins b carré.',
      cues: [{ at: 0, actions: [{ kind: 'note', tex: 'a^2 - b^2' }] }],
    })
  })

  test('says a sum as a sum in the speech, and keeps the captions as written', () => {
    const say = parseScript('say Le carré de @s a plus @t b.\n  at s note x\n  at t clear')
      .steps[0]!
    if (say.kind !== 'say') throw new Error('expected a sentence')
    expect(say.text).toBe('Le carré de a plus b.')
    expect(say.speech).toBe('Le carré de a plusse b.')
    expect(say.cues.map((cue) => say.speech.slice(cue.at))).toEqual(['a plusse b.', 'b.'])
  })

  test('says a part otherwise than it shows it, as [shown|said] asks', () => {
    const say = parseScript("say La dérivée @d [f'(x)|f prime de x] est nulle.\n  at d clear")
      .steps[0]!
    if (say.kind !== 'say') throw new Error('expected a sentence')
    expect(say.text).toBe("La dérivée f'(x) est nulle.")
    expect(say.speech).toBe('La dérivée f prime de x est nulle.')
    expect(say.speech.slice(say.cues[0]!.at)).toBe('f prime de x est nulle.')
  })

  test('starts the actions of a mark together, and reports the part of the plane the figure takes', () => {
    const plan = parseScript(
      [
        'say Deux @t triangles.',
        '  at t polygon t1 (0, 0) (2, 0) (0, 3) blue',
        '  at t polygon t2 (5, 5) (3, 5) (5, 2)',
        'move t1 by (0, 2.5)',
        'label c c^2 at (-1, 2.5)',
        'remove t2 c',
      ].join('\n'),
    )
    const say = plan.steps[0]!
    if (say.kind !== 'say') throw new Error('expected a sentence')
    expect(say.cues[0]!.actions.map((action) => action.kind)).toEqual(['polygon', 'polygon'])
    expect(say.cues[0]!.actions[0]).toEqual({
      kind: 'polygon',
      name: 't1',
      points: [
        [0, 0],
        [2, 0],
        [0, 3],
      ],
      color: 'blue',
    })
    expect(plan.steps.slice(1)).toEqual([
      { kind: 'move', name: 't1', by: [0, 2.5] },
      { kind: 'label', name: 'c', tex: 'c^2', at: [-1, 2.5] },
      { kind: 'remove', names: ['t2', 'c'] },
    ])
    expect(plan.figure).toEqual([-1, 0, 5, 5.5])
  })

  test('copies shapes by pattern, naming each copy with a prime', () => {
    const plan = parseScript(
      [
        'say Un @c carré.',
        '  at c polygon square (0, 0) (1, 0) (1, 1) (0, 1)',
        '  at c segment tick-left (0, 0.5) (0.1, 0.5)',
        '  at c segment tick-right (1, 0.5) (0.9, 0.5)',
        'copy square tick-* by (2, 0)',
        "move tick-left' by (0, 0.2)",
        "remove *'",
      ].join('\n'),
    )
    expect(plan.steps.slice(1)).toEqual([
      { kind: 'copy', names: ['square', 'tick-left', 'tick-right'], by: [2, 0] },
      { kind: 'move', name: "tick-left'", by: [0, 0.2] },
      { kind: 'remove', names: ["square'", "tick-left'", "tick-right'"] },
    ])
    expect(plan.figure).toEqual([0, 0, 3, 1])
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
    ['say Voici [a|].', 'line 1: [a|…] needs what the voice says'],
    [
      'say Un @a triangle.\n  at a polygon t (0,0) (1,0)',
      'line 2: polygon needs at least three points',
    ],
    ['polygon t (0,0) (1,0) (0,1) pink', 'line 1: unknown colour "pink"'],
    ['move t by (1, 0)', 'line 1: nothing named t is shown'],
    ['polygon t (0,0) (1,0) (0,1)\npolygon t (0,0) (1,0) (0,1)', 'line 2: t is shown already'],
    ['label a a^2', 'line 1: label needs a formula and where it goes'],
    ['move t by 1', 'line 1: move needs one point'],
    ['clear\nremove t', 'line 2: nothing named t is shown'],
    ['segment s (0, 0) (1, 0) (1, 1)', 'line 1: segment needs two points'],
    [
      'say Un @s.\n  at s segment s (0, 0) (1, 0)\ncopy s by (1, 0)\ncopy s by (1, 0)',
      "line 4: s' is shown already",
    ],
    ['copy t* by (1, 0)', 'line 1: nothing named t* is shown'],
  ])('reports %j with its line', (source, message) => {
    expect(() => parseScript(source)).toThrow(message)
  })
})
