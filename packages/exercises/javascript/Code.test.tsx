import { grade } from '@learning/core/testing'
import type { javascript } from '@learning/repl'
import { render, waitFor } from '@solidjs/testing-library'
import type { JSX } from '@solidjs/web/jsx-runtime'
import { describe, expect, test } from 'bun:test'
import { dedent } from 'es-toolkit/string'
import { JavaScriptCode } from './Code'

type Expect = ReturnType<typeof javascript.expect>
/** What a student who submitted `code` reads under the exercise, once its checks have run. */
async function showFeedback(id: string, exercise: () => JSX.Element, code: string, until: string) {
  localStorage.setItem(`/:${id}:0`, JSON.stringify([{ state: { code }, submitted: true }]))
  const { container, unmount } = render(exercise)
  await waitFor(() => expect(container.textContent).toContain(until), { timeout: 10_000 })
  const text = container.textContent
  unmount()
  return text
}

const square = {
  prompt: () => <p>Définissez une fonction carre.</p>,
  tests: (expect: Expect) => ({
    'carre est correcte': expect
      .function('carre')
      .toBehaveLike('const carre = (x) => x * x', [[3], [-2], [0.5]]),
    "Pas d'appel à Math.pow": expect.code.not.toCall('Math.pow'),
  }),
}

describe('JavaScriptCode', () => {
  test('a student whose function passes every check is right', async () => {
    expect(await grade(JavaScriptCode, square, { code: 'const carre = (x) => x * x' })).toBe(true)
  })

  test('a student whose function is wrong for one of the cases is wrong', async () => {
    expect(await grade(JavaScriptCode, square, { code: 'const carre = (x) => 2 * x' })).toBe(false)
  })

  test('a student who calls what is forbidden is wrong, though the values are right', async () => {
    const code = 'const carre = (x) => Math.pow(x, 2)'
    expect(await grade(JavaScriptCode, square, { code })).toBe(false)
  })

  test('a student who writes types in TypeScript is graded on what the code does', async () => {
    const code = 'const carre = (x: number): number => x * x'
    expect(await grade(JavaScriptCode, { ...square, lang: 'typescript' }, { code })).toBe(true)
  })

  test('a student whose code builds the page as asked is right', async () => {
    const question = {
      prompt: () => <p>Ajoutez un titre « Bonjour » dans la page.</p>,
      html: '<main></main>',
      tests: (expect: Expect) => ({
        'Le titre est dans la page': expect.dom('main h1').toHaveText('Bonjour'),
      }),
    }
    const code = dedent /* javascript */ `
      const h1 = document.createElement('h1')
      h1.textContent = 'Bonjour'
      document.querySelector('main').append(h1)
    `
    expect(await grade(JavaScriptCode, question, { code })).toBe(true)
    expect(await grade(JavaScriptCode, question, { code: '' })).toBe(false)
  })
})

describe('What a student reads under a JavaScript exercise', () => {
  test('how many checks pass, and why the others fail', async () => {
    const text = await showFeedback(
      'js-feedback-wrong',
      () => <JavaScriptCode id="js-feedback-wrong" {...square} />,
      'const carre = (x) => 2 * x',
      'sur 2',
    )
    expect(text).toContain('1 test correct sur 2')
    expect(text).toContain('carre est correcte')
    expect(text).toContain('carre(3) renvoie 6, au lieu de 9')
  })

  test('that every check passes', async () => {
    const text = await showFeedback(
      'js-feedback-right',
      () => <JavaScriptCode id="js-feedback-right" {...square} />,
      'const carre = (x) => x * x',
      'sur 2',
    )
    expect(text).toContain('2 tests corrects sur 2')
  })
})
