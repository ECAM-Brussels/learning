/* eslint-disable @typescript-eslint/no-deprecated -- Matplotlib keeps the answers saved under its name. */
import { Remark } from '@learning/components'
import { Sequence, tex } from '@learning/core'
import { Matplotlib } from '@learning/exercises/python/Matplotlib'
import { dedent } from 'es-toolkit/string'
import { Code } from './_functions'

export const PiecewiseLinear = () => (
  <Sequence id="piecewise-linear">
    <Matplotlib
      skill="python/plotting"
      prompt={
        <p>
          Tracez le graphe d'une fonction linéaire par morceaux passant par les points {tex`(0, 0)`}
          , {tex`(1, 1)`}, et {tex`(2, 0)`}.
        </p>
      }
      tests={(expect) => ({
        'La figure contient les points demandés': expect.matplotlib.line([0, 1, 2], [0, 1, 0]),
      })}
      mistakes={(expect) => ({
        '`plt.plot` reçoit d’abord la liste des abscisses, puis celle des ordonnées\u00a0: `plt.plot([0, 1, 2], [0, 1, 0])`.':
          expect.matplotlib.line([0, 0], [1, 1]),
        '`plt.scatter` place des points isolés\u00a0: `plt.plot` les relie par des segments.':
          expect.matplotlib.scatter([0, 1, 2], [0, 1, 0]),
      })}
      solution={{
        code: dedent /* python */ `
          import matplotlib.pyplot as plt

          plt.plot([0, 1, 2], [0, 1, 0])
        `,
      }}
    />
    <Matplotlib
      skill="python/plotting"
      prompt={
        <p>
          Tracez le graphe d'une fonction linéaire par morceaux passant par les points{' '}
          {tex`(3, -2)`}, {tex`(5, 7)`}, et {tex`(7, 3)`}.
        </p>
      }
      tests={(expect) => ({
        'La figure contient les points demandés': expect.matplotlib.line([3, 5, 7], [-2, 7, 3]),
      })}
      mistakes={(expect) => ({
        '`plt.plot` reçoit d’abord la liste des abscisses, puis celle des ordonnées\u00a0: `plt.plot([3, 5, 7], [-2, 7, 3])`.':
          expect.matplotlib.line([3, -2], [5, 7]),
        '`plt.scatter` place des points isolés\u00a0: `plt.plot` les relie par des segments.':
          expect.matplotlib.scatter([3, 5, 7], [-2, 7, 3]),
      })}
      solution={{
        code: dedent /* python */ `
          import matplotlib.pyplot as plt

          plt.plot([3, 5, 7], [-2, 7, 3])
        `,
      }}
    />
    <Matplotlib
      skill="python/plotting"
      prompt={
        <p>
          Tracez le graphe d'une fonction linéaire par morceaux passant par les points{' '}
          {tex`(-1, 4)`}, {tex`(2, 10)`}, et {tex`(5, -11)`}.
        </p>
      }
      tests={(expect) => ({
        'La figure contient les points demandés': expect.matplotlib.line([-1, 2, 5], [4, 10, -11]),
      })}
      mistakes={(expect) => ({
        '`plt.plot` reçoit d’abord la liste des abscisses, puis celle des ordonnées\u00a0: `plt.plot([-1, 2, 5], [4, 10, -11])`.':
          expect.matplotlib.line([-1, 4], [2, 10]),
        '`plt.scatter` place des points isolés\u00a0: `plt.plot` les relie par des segments.':
          expect.matplotlib.scatter([-1, 2, 5], [4, 10, -11]),
      })}
      solution={{
        code: dedent /* python */ `
          import matplotlib.pyplot as plt

          plt.plot([-1, 2, 5], [4, 10, -11])
        `,
      }}
    />
  </Sequence>
)

export const Polynomials = () => (
  <Sequence id="polynomials">
    <Matplotlib
      skill="python/plotting"
      prompt={
        <p>
          Tracez le graphe de {tex`f(x) = x^2 - 5x + 3`} sur {tex`[-4, 4]`}.
        </p>
      }
      tests={(expect) => ({
        'La figure contient la courbe demandée': expect.matplotlib.plot('x**2 - 5*x + 3', -4, 4),
      })}
      solution={{
        code: dedent /* python */ `
          import numpy as np
          import matplotlib.pyplot as plt

          x = np.linspace(-4, 4, 100)
          plt.plot(x, x**2 - 5*x + 3)
        `,
      }}
    />
    <Matplotlib
      skill="python/plotting"
      prompt={
        <p>
          Tracez le graphe de {tex`f(x) = 1 / (x^2 + 1)`} sur {tex`[-1, 1]`}.
        </p>
      }
      tests={(expect) => ({
        'La figure contient la courbe demandée': expect.matplotlib.plot('1 / (x**2 + 1)', -1, 1),
      })}
      solution={{
        code: dedent /* python */ `
          import numpy as np
          import matplotlib.pyplot as plt

          x = np.linspace(-1, 1, 100)
          plt.plot(x, 1 / (x**2 + 1))
        `,
      }}
    />
    <Matplotlib
      skill="python/plotting"
      prompt={
        <p>
          Tracez le graphe de {tex`f(x) = x^3 - 3x^2 + 5x - 1`} sur {tex`[0, 7]`}.
        </p>
      }
      tests={(expect) => ({
        'La figure contient la courbe demandée': expect.matplotlib.plot(
          'x**3 - 3*x**2 + 5*x - 1',
          0,
          7,
        ),
      })}
      solution={{
        code: dedent /* python */ `
          import numpy as np
          import matplotlib.pyplot as plt

          x = np.linspace(0, 7, 100)
          plt.plot(x, x**3 - 3*x**2 + 5*x - 1)
        `,
      }}
    />
  </Sequence>
)

export const Vectorization = () => (
  <Sequence id="vectorization">
    <Matplotlib
      skill="python/plotting"
      prompt={
        <p>
          Tracez le graphe de {tex`f(x) = \ln x`} sur {tex`[3, 7]`}.
        </p>
      }
      tests={(expect) => ({
        'La figure contient la courbe demandée': expect.matplotlib.plot('np.log(x)', 3, 7),
      })}
      mistakes={(expect) => ({
        '`np.log` est le logarithme naturel ln\u00a0: `np.log10` est celui en base 10.':
          expect.matplotlib.plot('np.log10(x)', 3, 7),
      })}
      solution={{
        code: dedent /* python */ `
          import numpy as np
          import matplotlib.pyplot as plt

          x = np.linspace(3, 7, 100)
          plt.plot(x, np.log(x))
        `,
      }}
    />
    <Matplotlib
      skill="python/plotting"
      prompt={
        <p>
          Tracez le graphe de {tex`f(x) = \sqrt x`} sur {tex`[0, 9]`}.
        </p>
      }
      tests={(expect) => ({
        'La figure contient la courbe demandée': expect.matplotlib.plot('np.sqrt(x)', 0, 9),
      })}
      solution={{
        code: dedent /* python */ `
          import numpy as np
          import matplotlib.pyplot as plt

          x = np.linspace(0, 9, 100)
          plt.plot(x, np.sqrt(x))
        `,
      }}
    />
  </Sequence>
)

export const PrettyPlots = () => (
  <Sequence id="pretty-plots">
    <Matplotlib
      skill="python/plotting"
      prompt={
        <p>
          Tracez le graphe de {tex`f(x) = x^3`} sur {tex`[-1, 1]`}. Assurez-vous que les axes sont
          affichés et correctement nommés.
        </p>
      }
      tests={(expect) => ({
        'La figure contient les axes demandés': expect.code.toSatisfy(
          (code) =>
            /\baxhline\s*\(\s*0\s*[,)]/.test(code) && /\baxvline\s*\(\s*0\s*[,)]/.test(code),
        ),
        "L'axe x est nommé": expect.matplotlib.xLabel().toMatch(/x/i),
        "L'axe y est nommé": expect.matplotlib.yLabel().toMatch(/y/i),
        'La courbe de x³ est tracée': expect.matplotlib.plot('x**3', -1, 1),
      })}
      mistakes={(expect) => ({
        'Tracer les axes, c’est tracer les droites `y = 0` et `x = 0`\u00a0: `plt.axhline(0)` et `plt.axvline(0)`.':
          expect.code.not.toMatch(/\bax[hv]line\s*\(\s*0\s*[,)]/),
      })}
      solution={{
        code: dedent /* python */ `
          import numpy as np
          import matplotlib.pyplot as plt

          x = np.linspace(-1, 1, 100)
          plt.plot(x, x**3)
          plt.axhline(0, color="black")
          plt.axvline(0, color="black")
          plt.xlabel("x")
          plt.ylabel("y")
        `,
      }}
    />
    <Matplotlib
      skill="python/plotting"
      prompt={
        <p>
          Tracez le graphe de {tex`f(x) = x^2`} sur {tex`[-2, 2]`}. Assurez-vous que les axes sont
          affichés et correctement nommés.
        </p>
      }
      tests={(expect) => ({
        'La figure contient les axes demandés': expect.code.toSatisfy(
          (code) =>
            /\baxhline\s*\(\s*0\s*[,)]/.test(code) && /\baxvline\s*\(\s*0\s*[,)]/.test(code),
        ),
        "L'axe x est nommé": expect.matplotlib.xLabel().toMatch(/x/i),
        "L'axe y est nommé": expect.matplotlib.yLabel().toMatch(/y/i),
        'La courbe de x² est tracée': expect.matplotlib.plot('x**2', -2, 2),
      })}
      mistakes={(expect) => ({
        'Tracer les axes, c’est tracer les droites `y = 0` et `x = 0`\u00a0: `plt.axhline(0)` et `plt.axvline(0)`.':
          expect.code.not.toMatch(/\bax[hv]line\s*\(\s*0\s*[,)]/),
      })}
      solution={{
        code: dedent /* python */ `
          import numpy as np
          import matplotlib.pyplot as plt

          x = np.linspace(-2, 2, 100)
          plt.plot(x, x**2)
          plt.axhline(0, color="black")
          plt.axvline(0, color="black")
          plt.xlabel("x")
          plt.ylabel("y")
        `,
      }}
    />
    <Matplotlib
      skill="python/plotting"
      prompt={
        <p>
          Tracez le graphe de {tex`f(x) = \cos x`} sur {tex`[-\pi, \pi]`}. Assurez-vous que les axes
          sont affichés, correctement nommés et que la grille est affichée. Le titre de la figure
          doit être {tex`\cos x`}.
        </p>
      }
      tests={(expect) => ({
        'La figure contient les axes demandés': expect.code.toSatisfy(
          (code) =>
            /\baxhline\s*\(\s*0\s*[,)]/.test(code) && /\baxvline\s*\(\s*0\s*[,)]/.test(code),
        ),
        "L'axe x est nommé": expect.matplotlib.xLabel().toMatch(/x/i),
        "L'axe y est nommé": expect.matplotlib.yLabel().toMatch(/y/i),
        'La figure contient la grille': expect.matplotlib.grid(),
        'Le titre de la figure est cos x': expect.matplotlib.title().toMatch(/cos\s*\(?\s*x/i),
        'La courbe de cos x est tracée': expect.matplotlib.plot('np.cos(x)', -Math.PI, Math.PI),
      })}
      mistakes={(expect) => ({
        'Tracer les axes, c’est tracer les droites `y = 0` et `x = 0`\u00a0: `plt.axhline(0)` et `plt.axvline(0)`.':
          expect.code.not.toMatch(/\bax[hv]line\s*\(\s*0\s*[,)]/),
      })}
      solution={{
        code: dedent /* python */ `
          import numpy as np
          import matplotlib.pyplot as plt

          x = np.linspace(-np.pi, np.pi, 100)
          plt.plot(x, np.cos(x))
          plt.axhline(0, color="black")
          plt.axvline(0, color="black")
          plt.xlabel("x")
          plt.ylabel("y")
          plt.grid()
          plt.title("cos x")
        `,
      }}
    />
  </Sequence>
)

export const MultiplePlots = () => (
  <Sequence id="multiple-plots">
    <Matplotlib
      skill="python/plotting"
      prompt={
        <p>
          Tracez les graphes de {tex`f(x) = x^2`}, {tex`g(x) = \sqrt x`} et {tex`h(x) = x`} sur{' '}
          {tex`[0, 1]`}. Assurez-vous que les axes sont affichés, correctement nommés, que la grille
          est affichée, et que vous employez la <strong>même échelle</strong> pour {tex`x`} et{' '}
          {tex`y`}.
        </p>
      }
      tests={(expect) => ({
        'La figure contient les axes demandés': expect.code.toSatisfy(
          (code) =>
            /\baxhline\s*\(\s*0\s*[,)]/.test(code) && /\baxvline\s*\(\s*0\s*[,)]/.test(code),
        ),
        "L'axe x est nommé": expect.matplotlib.xLabel().toMatch(/x/i),
        "L'axe y est nommé": expect.matplotlib.yLabel().toMatch(/y/i),
        'La figure contient la grille': expect.matplotlib.grid(),
        'La figure contient 5 courbes, axes compris': expect.matplotlib.lineCount().toBe(5),
        "L'échelle est la même pour les deux axes": expect.matplotlib.sameScale().toBe(true),
        'La courbe de x² est tracée': expect.matplotlib.plot('x**2', 0, 1),
        'La courbe de x est tracée': expect.matplotlib.plot('x', 0, 1),
        'La courbe de √x est tracée': expect.matplotlib.plot('np.sqrt(x)', 0, 1),
      })}
      mistakes={(expect) => ({
        'Tracer les axes, c’est tracer les droites `y = 0` et `x = 0`\u00a0: `plt.axhline(0)` et `plt.axvline(0)`.':
          expect.code.not.toMatch(/\bax[hv]line\s*\(\s*0\s*[,)]/),
        'Pour la même échelle sur les deux axes, appelle `plt.axis("equal")`.': expect.matplotlib
          .sameScale()
          .toBe(false),
        'La droite `h(x) = x` se trace aussi\u00a0: `plt.plot(x, x)`.': expect.matplotlib
          .lineCount()
          .toBe(4),
      })}
      solution={{
        code: dedent /* python */ `
          import numpy as np
          import matplotlib.pyplot as plt

          x = np.linspace(0, 1, 100)
          plt.plot(x, x**2)
          plt.plot(x, np.sqrt(x))
          plt.plot(x, x)
          plt.axhline(0, color="black")
          plt.axvline(0, color="black")
          plt.xlabel("x")
          plt.ylabel("y")
          plt.grid()
          plt.axis("equal")
        `,
      }}
    >
      <Remark>
        <p>
          Observez que les graphes sont symétriques par rapport à la droite {tex`y = x`}. Ceci n'est
          pas accidentel. Ceci se produit lorsque {tex`f(x)`} et {tex`g(x)`} sont{' '}
          <strong>réciproques</strong>.
        </p>
      </Remark>
    </Matplotlib>
    <Matplotlib
      skill="python/plotting"
      prompt={
        <p>
          Tracez les graphes de {tex`f(x) = \sin x`} et{' '}
          {tex`g(x) = x - \frac{x^3} 6 + \frac{x^5} {120}`} sur {tex`[-\pi, \pi]`}. Assurez-vous que
          les axes sont correctement nommés et que la grille est affichée. Le titre de la figure
          doit être <Code>Approximation polynomiale</Code>.
        </p>
      }
      tests={(expect) => ({
        'La figure contient les axes demandés': expect.code.toSatisfy(
          (code) =>
            /\baxhline\s*\(\s*0\s*[,)]/.test(code) && /\baxvline\s*\(\s*0\s*[,)]/.test(code),
        ),
        "L'axe x est nommé": expect.matplotlib.xLabel().toMatch(/x/i),
        "L'axe y est nommé": expect.matplotlib.yLabel().toMatch(/y/i),
        'La figure contient la grille': expect.matplotlib.grid(),
        'La figure contient 4 courbes, axes compris': expect.matplotlib.lineCount().toBe(4),
        'Le titre de la figure est Approximation polynomiale': expect.matplotlib
          .title()
          .toMatch(/Approximation polynomiale/i),
        'La courbe de sin x est tracée': expect.matplotlib.plot('np.sin(x)', -Math.PI, Math.PI),
        'La courbe de g est tracée': expect.matplotlib.plot(
          'x - x**3/6 + x**5/120',
          -Math.PI,
          Math.PI,
        ),
      })}
      mistakes={(expect) => ({
        'Tracer les axes, c’est tracer les droites `y = 0` et `x = 0`\u00a0: `plt.axhline(0)` et `plt.axvline(0)`.':
          expect.code.not.toMatch(/\bax[hv]line\s*\(\s*0\s*[,)]/),
        '`x**3 / 6` et `x**5 / 120` sont soustrait et ajouté\u00a0: vérifie les signes de `g`.':
          expect.matplotlib.plot('x + x**3/6 + x**5/120', -Math.PI, Math.PI),
      })}
      solution={{
        code: dedent /* python */ `
          import numpy as np
          import matplotlib.pyplot as plt

          x = np.linspace(-np.pi, np.pi, 100)
          plt.plot(x, np.sin(x))
          plt.plot(x, x - x**3 / 6 + x**5 / 120)
          plt.axhline(0, color="black")
          plt.axvline(0, color="black")
          plt.xlabel("x")
          plt.ylabel("y")
          plt.grid()
          plt.title("Approximation polynomiale")
        `,
      }}
    >
      <Remark>
        <p>
          Remarquez que les deux graphes sont très proches autour de {tex`0`}. Ceci n'est pas une
          coïncidence, et nous verrons plus tard que {tex`g(x)`} un <em>développement de Taylor</em>{' '}
          de {tex`\sin x`}.
        </p>
        <p>
          En pratique, pour une valeur {tex`x`} proche de {tex`0`}, on peut donc utiliser{' '}
          {tex`g(x)`} au lieu de {tex`\sin x`}. En pratique, c'est exactement ce que fait
          l'ordinateur.
        </p>
        {tex`
          \sin x \approx x - \frac{x^3} {3 \cdot 2 \cdot 1}
          + \frac{x^5} {5 \cdot 4 \cdot 3 \cdot 2 \cdot 1}
          - \frac{x^7} {7 \cdot 6 \cdot 5 \cdot 4 \cdot 3 \cdot 2 \cdot 1}
          + \frac{x^9} {9 \cdot 8 \cdot 7 \cdot 6 \cdot 5 \cdot 4 \cdot 3 \cdot 2 \cdot 1}
        `}
      </Remark>
    </Matplotlib>
  </Sequence>
)
