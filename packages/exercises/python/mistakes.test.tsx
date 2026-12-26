/* eslint-disable @typescript-eslint/no-deprecated -- Matplotlib and PythonFunction still serve MN1M's pages, whose students they coach. */
import { describe, expect, setDefaultTimeout, test } from 'bun:test'
import { dedent } from 'es-toolkit/string'
import { showFeedback } from './feedback.testing'
import { PythonFunction } from './Function'
import { Matplotlib } from './Matplotlib'
import { printsInsteadOfReturning, stripLiterals } from './mistakes'
import { Norm, VectorProduct } from './Numpy.step.tsx'
import { Print } from './Print'
import { Variables } from './Variables.step.tsx'

setDefaultTimeout(120_000)

describe('What the coach tells a student whose first programs are wrong', () => {
  test('that a text goes between quotes', async () => {
    const text = await showFeedback(
      'mistake-quotes',
      () => <Print id="mistake-quotes" message="Vive Python" />,
      'print(Vive Python)',
      'guillemets',
    )
    expect(text).toContain('Un texte s’écrit entre guillemets')
  })

  test('to show the result the code computes', async () => {
    const text = await showFeedback(
      'mistake-shown',
      () => <Variables id="mistake-shown" vars={{ c: 5 }} answer={25} calculate="l'aire" />,
      'c = 5\naire = c**2',
      'ne montre rien',
    )
    expect(text).toContain('écris le résultat seul sur la dernière ligne')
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

describe('What the coach tells a student whose vectors are wrong', () => {
  test('which product the code computes, when it is the other', async () => {
    const code = dedent /* python */ `
      import numpy as np
      np.cross([3, -1, 2], [0, -5, -3])
    `
    const text = await showFeedback(
      'mistake-product',
      () => (
        <VectorProduct
          id="mistake-product"
          type="dot"
          v={[
            [3, -1, 2],
            [0, -5, -3],
          ]}
        />
      ),
      code,
      'produit vectoriel',
    )
    expect(text).toContain('le produit scalaire s’écrit u @ v')
  })

  test('that a norm is the square root of the sum of squares', async () => {
    const code = dedent /* python */ `
      import numpy as np
      v = np.array([-3, -7, 8])
      np.sum(v**2)
    `
    const text = await showFeedback(
      'mistake-norm',
      () => <Norm id="mistake-norm" x={[-3, -7, 8]} />,
      code,
      'somme des carrés',
    )
    expect(text).toContain('la norme en est la racine carrée')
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
