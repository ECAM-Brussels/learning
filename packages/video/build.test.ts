import { describe, expect, test } from 'bun:test'
import { video, type VideoBuilder } from './build'

const sentence = (build: Parameters<typeof video>[1]) => {
  const step = video('', build).plan.steps[0]!
  if (step.kind !== 'say') throw new Error('expected a sentence')
  return { ...step, after: step.cues.map((cue) => step.speech.slice(cue.at)) }
}

describe('video', () => {
  test('says a sentence, its steps at the words they stand before', () => {
    const say = sentence((v) => {
      v.say`${v.write('x^2 - 9')} On reconnaît deux carrés : ${v.highlight('x^2')} x carré, et ${v.highlight('9')} neuf.`
    })
    expect(say.text).toBe('On reconnaît deux carrés : x carré, et neuf.')
    expect(say.after).toEqual([
      'On reconnaît deux carrés : x carré, et neuf.',
      'x carré, et neuf.',
      'neuf.',
    ])
  })

  test('keeps the no-break spaces a sentence has, and puts them before two-part punctuation', () => {
    const say = sentence((v) => {
      v.say`Il y a 10\u00a0000 carrés ! Combien de côtés ?`
    })
    expect(say.text).toBe('Il y a 10\u00a0000 carrés\u202f! Combien de côtés\u202f?')
  })

  test('isolates in a formula the parts that are highlighted while it is shown', () => {
    const { plan } = video('', (v) => {
      v.play(v.write('x^2 - 9'))
      v.say`Deux carrés : ${v.highlight('9')} neuf et ${v.highlight('x^2')} x carré.`
    })
    expect(plan.steps[0]).toEqual({
      kind: 'play',
      actions: [{ kind: 'write', tex: 'x^2 - 9', isolate: ['9', 'x^2'] }],
    })
  })

  test('starts the steps of an array, or of neighbouring places, together', () => {
    const say = sentence((v) => {
      const [p, q, r] = [v.label('p', [0, 0]), v.label('q', [1, 0]), v.label('r', [2, 0])]
      v.say`Trois ${[p, q]}${r} points, enfin.${v.note('x')}`
    })
    expect(say.cues.map((cue) => cue.actions.map((action) => action.kind))).toEqual([
      ['label', 'label', 'label'],
      ['note'],
    ])
    expect(say.after).toEqual(['points, enfin.', ''])
  })

  test('says a sum as a sum, and a part otherwise than it shows it, keeping the captions as written', () => {
    const say = sentence((v) => {
      v.say`Le carré de a plus b, et ${v.said("f'(x)", 'f prime de x')} ${v.clear()} enfin.`
    })
    expect(say.text).toBe("Le carré de a plus b, et f'(x) enfin.")
    expect(say.speech).toBe('Le carré de a plusse b, et f prime de x enfin.')
    expect(say.after).toEqual(['enfin.'])
  })

  test('shows, moves, copies and removes the elements of a figure, and reports the part of the plane they take', () => {
    const { plan } = video('', (v) => {
      const triangle = v.polygon(
        [
          [0, 0],
          [2, 0],
          [0, 3],
        ],
        'blue',
      )
      const copy = triangle.copy([5, 0])
      v.say`Un ${triangle} triangle, et ${copy} sa copie.`
      v.play(copy.move([0, 1]), triangle.remove())
    })
    expect(plan.steps[1]).toEqual({
      kind: 'play',
      actions: [
        { kind: 'move', name: 'e2', by: [0, 1] },
        { kind: 'remove', names: ['e1'] },
      ],
    })
    expect(plan.figure).toEqual([0, 0, 7, 4])
  })

  test('cuts a side into labelled parts, with a tick between them, outside an anticlockwise polygon', () => {
    const { plan } = video('', (v) => {
      v.say`Un ${v.measure(
        [0, 0],
        [5, 0],
        [
          ['a', 2],
          ['b', 3],
        ],
      )} côté.`
    })
    const step = plan.steps[0]!
    if (step.kind !== 'say') throw new Error('expected a sentence')
    expect(step.cues[0]!.actions).toEqual([
      { kind: 'label', name: 'e1', tex: 'a', at: [1, -0.45] },
      {
        kind: 'segment',
        name: 'e2',
        points: [
          [2, 0.15],
          [2, -0.15],
        ],
      },
      { kind: 'label', name: 'e3', tex: 'b', at: [3.5, -0.45] },
    ])
  })

  test.each([
    [
      'a formula that is not shown',
      (v: VideoBuilder) => v.say`${v.box()} Voici.`,
      'no formula to box',
    ],
    [
      'a part that is not in the formula',
      (v: VideoBuilder) => v.say`${v.write('x^2')}${v.highlight('y')} Voici.`,
      "y isn't part of the formula shown, x^2",
    ],
    [
      'an element shown twice',
      (v: VideoBuilder) => {
        const label = v.label('a', [0, 0])
        v.say`${label}${label} Voici.`
      },
      'is shown already',
    ],
    [
      'an element moved before it is shown',
      (v: VideoBuilder) => v.say`${v.label('a', [0, 0]).move([1, 0])} Voici.`,
      "isn't shown",
    ],
    ['a video that says nothing', (v: VideoBuilder) => v.wait(1), 'says nothing'],
  ])('refuses %s', (_, build, message) => {
    expect(() => video('', build)).toThrow(message)
  })
})
