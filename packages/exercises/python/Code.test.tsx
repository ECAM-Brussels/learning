import { grade } from '@learning/core/testing'
import type { python } from '@learning/repl'
import { describe, expect, setDefaultTimeout, test } from 'bun:test'
import { dedent } from 'es-toolkit/string'
import { PythonCode } from './Code'
import { showFeedback } from './feedback.testing'

type Expect = ReturnType<typeof python.expect>

setDefaultTimeout(120_000)

describe('PythonCode', () => {
  const question = {
    prompt: () => <p>Définissez une fonction moyenne(l).</p>,
    tests: (expect: Expect) => ({
      'moyenne est correcte': expect.function('moyenne').toBehaveLike(
        dedent /* python */ `
          def moyenne(l):
              return sum(l) / len(l)
        `,
        [[[2, 4, 6]], [[1, 2]], [[-1, 1]]],
      ),
      "statistics n'est pas utilisé": expect.code.not.toImport('statistics'),
    }),
  }

  test('a student whose code passes every check is right', async () => {
    const code = dedent /* python */ `
      def moyenne(l):
          total = 0
          for x in l:
              total += x
          return total / len(l)
    `
    expect(await grade(PythonCode, question, { code })).toBe(true)
  })

  test('a student whose function is wrong for one of the cases is wrong', async () => {
    const code = dedent /* python */ `
      def moyenne(l):
          return sum(l) // len(l)
    `
    expect(await grade(PythonCode, question, { code })).toBe(false)
  })

  test('a student who gets the right values with a forbidden import is wrong', async () => {
    const code = dedent /* python */ `
      import statistics

      def moyenne(l):
          return statistics.mean(l)
    `
    expect(await grade(PythonCode, question, { code })).toBe(false)
  })

  test('a student who leaves the starting code is wrong', async () => {
    const code = dedent /* python */ `
      def moyenne(l):
          pass
    `
    expect(await grade(PythonCode, question, { code })).toBe(false)
  })

  test('a student whose code has a syntax error is wrong', async () => {
    expect(await grade(PythonCode, question, { code: 'def moyenne(l)\n    return 0' })).toBe(false)
  })

  test('with math, a student can use NumPy as on the page', async () => {
    const withNumpy = {
      prompt: () => <p>Calculez la norme de (3, 4).</p>,
      math: true,
      tests: (expect: Expect) => ({ 'La norme est 5': expect.toShow(5.0) }),
    }
    const code = dedent /* python */ `
      import numpy as np

      np.linalg.norm(np.array([3, 4]))
    `
    expect(await grade(PythonCode, withNumpy, { code })).toBe(true)
  })
})

describe('PythonCode with input', () => {
  test('a student who reads two numbers and prints their sum is right', async () => {
    const question = {
      prompt: () => <p>Lisez deux nombres et affichez leur somme.</p>,
      tests: (expect: Expect) => ({
        'Somme de 3 et 4': expect.withInput('3', '4').toShow(7),
        'Somme de -1 et 1': expect.withInput('-1', '1').toShow(0),
      }),
    }
    const right = 'a = int(input())\nb = int(input())\nprint(a + b)'
    const concatenates = 'a = input()\nb = input()\nprint(a + b)'
    expect(await grade(PythonCode, question, { code: right })).toBe(true)
    expect(await grade(PythonCode, question, { code: concatenates })).toBe(false)
  })
})

describe('What a student reads under a Python exercise', () => {
  const question = {
    prompt: () => <p>Définissez une fonction moyenne(l).</p>,
    tests: (expect: Expect) => ({
      'moyenne est correcte': expect.function('moyenne').toBehaveLike(
        dedent /* python */ `
          def moyenne(l):
              return sum(l) / len(l)
        `,
        [[[2, 4, 6]], [[1, 2]]],
      ),
      "statistics n'est pas utilisé": expect.code.not.toImport('statistics'),
    }),
  }

  test('how many checks pass, and why the others fail', async () => {
    const code = dedent /* python */ `
      def moyenne(l):
          return sum(l) // len(l)
    `
    const text = await showFeedback(
      'py-feedback-wrong',
      () => <PythonCode id="py-feedback-wrong" {...question} />,
      code,
      'au lieu de',
    )
    expect(text).toContain('1 test correct sur 2')
    expect(text).toContain('moyenne([1, 2]) renvoie 1, au lieu de 1.5')
  })

  test('that a function computes its answer without returning it', async () => {
    const code = dedent /* python */ `
      def moyenne(l):
          sum(l) / len(l)
    `
    const text = await showFeedback(
      'py-feedback-no-return',
      () => <PythonCode id="py-feedback-no-return" {...question} />,
      code,
      'ne renvoie rien',
    )
    expect(text).toContain('termine-la par return, suivi de la valeur à renvoyer')
  })

  test('that every check passes', async () => {
    const code = dedent /* python */ `
      def moyenne(l):
          return sum(l) / len(l)
    `
    const text = await showFeedback(
      'py-feedback-right',
      () => <PythonCode id="py-feedback-right" {...question} />,
      code,
      'sur 2',
    )
    expect(text).toContain('2 tests corrects sur 2')
  })

  const square = {
    prompt: () => <p>Calculez le carré de 7.</p>,
    tests: (expect: Expect) => ({
      'Résultat final': expect.toShow(49, {
        mistakes: { 'Tu as calculé le double de 7\u00a0: le carré multiplie 7 par lui-même.': 14 },
      }),
    }),
    mistakes: (code: Expect['code']) => ({
      'Écris le calcul plutôt que son résultat.': code.toMatch(/^\s*\d+\s*$/),
    }),
  }

  test('the coach names the mistake of the exercise the code makes', async () => {
    const text = await showFeedback(
      'py-mistake-own',
      () => <PythonCode id="py-mistake-own" {...square} />,
      '7 * 2',
      'le double',
    )
    expect(text).toContain('Tu as calculé le double de 7')
  })

  test('the coach names a mistake of any exercise, a power written with ^', async () => {
    const text = await showFeedback(
      'py-mistake-common',
      () => <PythonCode id="py-mistake-common" {...square} />,
      '7 ^ 2',
      'la puissance',
    )
    expect(text).toContain('En Python, la puissance s’écrit **')
  })

  test('the coach explains the error of code that no mistake explains, with its line', async () => {
    const text = await showFeedback(
      'py-mistake-error',
      () => <PythonCode id="py-mistake-error" {...square} />,
      'x = 7\nmath.pow(x, 2)',
      'importé',
    )
    expect(text).toContain('Ligne 2')
    expect(text).toContain('math n’est pas encore importé')
  })

  test('the coach names a cause read in the code before the value it gives', async () => {
    const text = await showFeedback(
      'py-mistake-cause',
      () => <PythonCode id="py-mistake-cause" {...square} />,
      '14',
      'résultat',
    )
    expect(text).toContain('Écris le calcul plutôt que son résultat.')
  })

  test('the coach says that code which computes shows nothing', async () => {
    const text = await showFeedback(
      'py-mistake-silent',
      () => <PythonCode id="py-mistake-silent" {...square} />,
      'carre = 7**2',
      'ne montre rien',
    )
    expect(text).toContain('écris le résultat seul sur la dernière ligne')
  })

  test('the coach explains an error that a function raises in a call of a test', async () => {
    const text = await showFeedback(
      'py-mistake-raised',
      () => (
        <PythonCode
          id="py-mistake-raised"
          prompt={() => <p>Définissez pente.</p>}
          tests={(expect) => ({
            pente: expect
              .function('pente')
              .toBehaveLike('def pente(a, b):\n    return (b[1] - a[1]) / (b[0] - a[0])', [
                '[0, 0], [1, 4]',
              ]),
          })}
        />
      ),
      'def pente(a, b):\n    return (b[2] - a[2]) / (b[1] - a[1])',
      'Ligne 2',
    )
    expect(text).toContain('Ligne 2')
  })

  test('the coach says nothing about a right answer', async () => {
    const text = await showFeedback(
      'py-mistake-right',
      () => <PythonCode id="py-mistake-right" {...square} />,
      '7**2',
      'sur 1',
    )
    expect(text).not.toContain('Tu as calculé')
  })
})
