import { grade } from '@learning/core/testing'
import type { python } from '@learning/repl'
import { render, waitFor } from '@solidjs/testing-library'
import type { JSX } from '@solidjs/web/jsx-runtime'
import { describe, expect, setDefaultTimeout, test } from 'bun:test'
import { dedent } from 'es-toolkit/string'
import { PythonCode } from './Code'

type Expect = ReturnType<typeof python.expect>

setDefaultTimeout(120_000)

describe('PythonCode', () => {
  const question = {
    prompt: <p>Définissez une fonction moyenne(l).</p>,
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
      prompt: <p>Calculez la norme de (3, 4).</p>,
      math: true,
      tests: (expect: Expect) => ({ 'La norme est 5': expect.toShow(5.0) }),
    }
    const code = dedent /* python */ `
      import numpy as np

      np.linalg.norm(np.array([3, 4]))
    `
    expect(await grade(PythonCode, withNumpy, { code })).toBe(true)
  })

  test('the older tests, which pages still use, grade as before', async () => {
    const older = {
      prompt: <p>Définissez carre(x).</p>,
      tests: [
        {
          desc: 'carre(3) vaut 9',
          test: 'carre(3)',
          check: ({ result }: { result?: string }) => result === '9',
        },
      ],
      check: (code: string) => !code.includes('**'),
    }
    const loop = 'def carre(x):\n    return x * x'
    expect(await grade(PythonCode, older, { code: loop })).toBe(true)
    expect(await grade(PythonCode, older, { code: 'def carre(x):\n    return x + x' })).toBe(false)
    // The further check refuses a power, though every test passes.
    expect(await grade(PythonCode, older, { code: 'def carre(x):\n    return x ** 2' })).toBe(false)
  })
})

describe('PythonCode with input', () => {
  test('a student who reads two numbers and prints their sum is right', async () => {
    const question = {
      prompt: <p>Lisez deux nombres et affichez leur somme.</p>,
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

/** What a student who submitted `code` reads under the exercise, once its checks have run. */
async function showFeedback(id: string, exercise: () => JSX.Element, code: string, until: string) {
  localStorage.setItem(`/:${id}:0`, JSON.stringify([{ state: { code }, submitted: true }]))
  const { container, unmount } = render(exercise)
  await waitFor(() => expect(container.textContent).toContain(until), { timeout: 60_000 })
  const text = container.textContent
  unmount()
  return text
}

describe('What a student reads under a Python exercise', () => {
  const question = {
    prompt: <p>Définissez une fonction moyenne(l).</p>,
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

  test('whether the code is valid, on the older pages that check it', async () => {
    const older = {
      prompt: <p>Définissez carre(x).</p>,
      tests: [
        {
          desc: 'carre(3) vaut 9',
          test: 'carre(3)',
          check: ({ result }: { result?: string }) => result === '9',
        },
      ],
      check: (code: string) => !code.includes('**'),
    }
    const code = 'def carre(x):\n    return x ** 2'
    const text = await showFeedback(
      'py-feedback-older',
      () => <PythonCode id="py-feedback-older" {...older} />,
      code,
      'Le code est valide',
    )
    expect(text).toContain('1 test correct sur 1')
  })
})
