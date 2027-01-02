/* eslint-disable @typescript-eslint/no-deprecated -- Matplotlib and PythonFunction still serve MN1M's pages, whose students they coach. */
import { describe, expect, setDefaultTimeout, test } from 'bun:test'
import { dedent } from 'es-toolkit/string'
import { Calculator } from '../numerical/Calculator.step'
import { showFeedback } from './feedback.testing'
import { PythonFunction } from './Function'
import { Matplotlib } from './Matplotlib'
import { printsInsteadOfReturning, stripLiterals } from './mistakes'

setDefaultTimeout(120_000)

describe('What the coach tells a student whatever the exercise', () => {
  test.each([
    [
      'to import math, when the code uses it without',
      'math.sqrt(67)',
      'math n’est pas encore importé',
    ],
    [
      'that sqrt comes from math, when the code calls it alone',
      'sqrt(67)',
      'sqrt vient du module math',
    ],
  ])('%s', async (title, code, told) => {
    const id = `mistake-${title.length}`
    const text = await showFeedback(
      id,
      () => <Calculator id={id} prompt="\sqrt{67}" answer={Math.sqrt(67)} />,
      code,
      told,
    )
    expect(text).toContain(told)
  })

  test('to return, rather than print, what a function computes', async () => {
    const text = await showFeedback(
      'mistake-return',
      () => (
        <PythonFunction
          id="mistake-return"
          fnName="carre"
          prompt="Définissez carre."
          tests={(expect) => ({ carre: expect.with('carre(3)').toReturn(9) })}
          mistakes={printsInsteadOfReturning}
        />
      ),
      'def carre(x):\n    print(x * x)',
      'renvoyer',
    )
    expect(text).toContain('La fonction affiche son résultat sans le renvoyer')
  })
})

describe('What the coach tells a student whose plot is wrong', () => {
  test('that a function of plt is called with parentheses', async () => {
    const code = dedent /* python */ `
      import numpy as np
      import matplotlib.pyplot as plt

      x = np.linspace(-1, 1, 100)
      plt.plot(x, x**3)
      plt.grid
    `
    const text = await showFeedback(
      'mistake-grid',
      () => (
        <Matplotlib
          id="mistake-grid"
          prompt="Tracez x³ avec la grille."
          tests={(expect) => ({ grille: expect.matplotlib.grid() })}
        />
      ),
      code,
      'parenthèses',
    )
    expect(text).toContain('Une fonction de plt s’appelle avec des parenthèses')
  })
})

describe('stripLiterals', () => {
  test('leaves out comments and the contents of strings, where ^ is no operator', () => {
    expect(stripLiterals('x = "a^b"  # 2^3\ny = 2 ** 3')).toBe('x = ""  \ny = 2 ** 3')
  })
})
