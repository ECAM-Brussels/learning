/* eslint-disable @typescript-eslint/no-deprecated -- PythonFunction keeps the answers saved under its name. */
import { Sequence, tex } from '@learning/core'
import { PythonFunction } from '@learning/exercises/python/Function'
import { printsInsteadOfReturning } from '@learning/exercises/python/mistakes'
import { type JSX } from '@solidjs/web'
import { dedent } from 'es-toolkit/string'

export function Code(props: { children: JSX.Element }) {
  return <code class="font-semibold">{props.children}</code>
}

export const FirstFunctions = () => (
  <Sequence id="first-functions">
    <PythonFunction
      skill="python/functions"
      fnName="ma_premiere_fonction"
      prompt={() => (
        <p>
          Définissez une fonction <Code>ma_premiere_fonction</Code> qui affiche le texte{' '}
          <Code>Vive Python!</Code>. Ensuite, appelez cette fonction <strong>deux fois</strong>.
        </p>
      )}
      tests={(expect) => ({
        '`ma_premiere_fonction()` affiche `Vive Python!`': expect
          .with('ma_premiere_fonction()')
          .stdout()
          .toBe('Vive Python!\nVive Python!\nVive Python!'),
        'La fonction est bien appelée deux fois': expect
          .stdout()
          .toBe('Vive Python!\nVive Python!', {
            mistakes: {
              'Définir la fonction ne l’exécute pas\u00a0: appelle-la ensuite, `ma_premiere_fonction()`, hors de la fonction.':
                '',
              'La fonction n’est appelée qu’une fois\u00a0: écris son appel, `ma_premiere_fonction()`, sur deux lignes.':
                'Vive Python!',
            },
          }),
      })}
      mistakes={(code) => ({
        'Sans parenthèses, `ma_premiere_fonction` ne fait que nommer la fonction\u00a0: appelle-la avec `ma_premiere_fonction()`.':
          code.toMatch(/^ma_premiere_fonction\s*$/m),
        'Le texte affiché doit être exactement `Vive Python!`, majuscules et espaces compris.':
          code.toSatisfy((text) =>
            [...text.matchAll(/["']([^"'\n]*)["']/g)].some(
              ([, shown = '']) => /vive\s*python/i.test(shown) && shown !== 'Vive Python!',
            ),
          ),
      })}
      solution={{
        code: dedent /* python */ `
          def ma_premiere_fonction():
              print("Vive Python!")

          ma_premiere_fonction()
          ma_premiere_fonction()
        `,
      }}
    />
    <PythonFunction
      skill="python/functions"
      fnName="test"
      prompt={() => (
        <p>
          Définissez une fonction <Code>test</Code> qui affiche le texte <Code>A</Code>, puis{' '}
          <Code>B</Code> à la ligne suivante, en deux instructions. N'appelez{' '}
          <strong>pas encore</strong> cette fonction. Ensuite, affichez le texte <Code>C</Code> à
          l'écran, <strong>hors de la fonction</strong>. Enfin, appelez la fonction{' '}
          <Code>test</Code> une seule fois.
        </p>
      )}
      tests={(expect) => ({
        'Affiche `C`': expect.stdout().toBe('C\nA\nB', {
          mistakes: {
            'Python exécute les lignes dans l’ordre\u00a0: affiche `C` avant d’appeler `test()`.':
              'A\nB\nC',
            'Définir la fonction ne l’exécute pas\u00a0: appelle-la une fois, `test()`, après avoir affiché `C`.':
              'C',
          },
        }),
        '`test()` affiche `A` puis `B`': expect.with('test()').stdout().toBe('C\nA\nB\nA\nB'),
        '3 appels de `print`': expect.code.toSatisfy((code) => code.match(/print/g)?.length === 3),
      })}
      mistakes={(code) => ({
        '`print("C")` est décalé sous `def`, dans la fonction\u00a0: aligne-le sur `def` pour l’écrire hors de la fonction.':
          // The text of the string counts, which `toMatch` leaves out.
          code.toSatisfy((text) => /^[ \t]+print\([ \t]*['"]C/m.test(text)),
        'Affiche `A` et `B` en deux instructions, un `print` pour chacun.': code.toSatisfy(
          (text) => (text.match(/print/g)?.length ?? 0) < 3 && /\\n|sep\s*=/.test(text),
        ),
      })}
      solution={{
        code: dedent /* python */ `
          def test():
              print("A")
              print("B")

          print("C")
          test()
        `,
      }}
    />
  </Sequence>
)

export const Parameters = () => (
  <Sequence id="parameters">
    <PythonFunction
      skill="python/functions"
      fnName="double"
      prompt={() => (
        <p>
          Définissez une fonction <Code>double</Code>, qui prend un paramètre et affiche le double
          de cette valeur à l'écran. Appelez ensuite cette fonction avec la valeur {tex`3`}.
        </p>
      )}
      tests={(expect) => ({
        'Affiche `6`': expect.stdout().toBe('6', {
          mistakes: {
            'Appelle la fonction avec la valeur 3, hors de la fonction\u00a0: `double(3)`.': '',
          },
        }),
        '`double(2)` affiche `4`': expect
          .with('double(2)')
          .stdout()
          .toBe('6\n4', {
            mistakes: {
              'La fonction affiche toujours `6`\u00a0: calcule le double de son paramètre, plutôt que de `3`.':
                '6\n6',
            },
          }),
        '`double(5)` affiche `10`': expect.with('double(5)').stdout().toBe('6\n10'),
      })}
      mistakes={(code) => ({
        '`return` renvoie le double sans l’afficher\u00a0: ici, la fonction l’affiche, avec `print(…)`.':
          code.toSatisfy((text) => /\breturn\b/.test(text) && !/\bprint\s*\(/.test(text)),
      })}
      solution={{
        code: dedent /* python */ `
          def double(x):
              print(2 * x)

          double(3)
        `,
      }}
    />
    <PythonFunction
      skill="python/functions"
      fnName="produit"
      prompt={() => (
        <p>
          Définissez une fonction <Code>produit</Code>, qui prend deux paramètres et affiche leur
          produit à l'écran. Appelez ensuite cette fonction avec les valeurs {tex`5`} et {tex`3`}.
        </p>
      )}
      tests={(expect) => ({
        'Affiche `15`': expect.stdout().toBe('15', {
          mistakes: {
            'Appelle la fonction avec les valeurs 5 et 3, hors de la fonction\u00a0: `produit(5, 3)`.':
              '',
          },
        }),
        '`produit(2, 2)` affiche `4`': expect
          .with('produit(2, 2)')
          .stdout()
          .toBe('15\n4', {
            mistakes: {
              'La fonction affiche toujours `15`\u00a0: calcule le produit de ses deux paramètres, plutôt que de `5` et `3`.':
                '15\n15',
            },
          }),
        '`produit(15, 1)` affiche `15`': expect.with('produit(15, 1)').stdout().toBe('15\n15'),
      })}
      mistakes={(code) => ({
        '`return` renvoie le produit sans l’afficher\u00a0: ici, la fonction l’affiche, avec `print(…)`.':
          code.toSatisfy((text) => /\breturn\b/.test(text) && !/\bprint\s*\(/.test(text)),
      })}
      solution={{
        code: dedent /* python */ `
          def produit(a, b):
              print(a * b)

          produit(5, 3)
        `,
      }}
    />
  </Sequence>
)

export const Functions = () => (
  <Sequence id="functions">
    <PythonFunction
      skill="python/functions"
      fnName="perimetre_carre"
      prompt={() => (
        <p>
          Définissez une fonction <Code>perimetre_carre</Code> qui prend en entrée la longueur du
          côté d'un carré et qui retourne son périmètre. Appelez-la ensuite avec la valeur {tex`5`}.
        </p>
      )}
      tests={(expect) => ({
        '`perimetre_carre(5)` vaut `20`': expect.result().toBe(20),
        '`perimetre_carre` est correcte': expect.function('perimetre_carre').toBehaveLike(
          dedent /* python */ `
            def perimetre_carre(c):
                return 4 * c
          `,
          [
            'perimetre_carre(1)',
            'perimetre_carre(2)',
            'perimetre_carre(3)',
            'perimetre_carre(7)',
            'perimetre_carre(10)',
          ],
          {
            mistakes: {
              'Tu calcules l’aire du carré\u00a0: son périmètre est la longueur de ses quatre côtés mis bout à bout.': dedent /* python */ `
                def perimetre_carre(c):
                    return c**2
              `,
            },
          },
        ),
      })}
      mistakes={printsInsteadOfReturning}
      solution={{
        code: dedent /* python */ `
          def perimetre_carre(cote):
              return 4 * cote

          perimetre_carre(5)
        `,
      }}
    />
    <PythonFunction
      skill="python/functions"
      fnName="aire_triangle"
      prompt={() => (
        <p>
          Définissez une fonction <Code>aire_triangle</Code> qui prend en entrée la longueur du côté
          d'un <strong>triangle équilatéral</strong> et qui retourne son aire. Vous pouvez appeler
          la fonction pour la tester.
        </p>
      )}
      tests={(expect) => ({
        '`aire_triangle` est correcte': expect.function('aire_triangle').toBehaveLike(
          dedent /* python */ `
            import math
            def aire_triangle(c):
                return c**2 * math.sin(math.pi / 3) / 2
          `,
          [
            'aire_triangle(1)',
            'aire_triangle(2)',
            'aire_triangle(3)',
            'aire_triangle(4)',
            'aire_triangle(5)',
          ],
          {
            error: 1e-6,
            mistakes: {
              '`math.sin` attend un angle en radians\u00a0: 60° s’écrit `math.pi / 3`.': dedent /* python */ `
                import math
                def aire_triangle(c):
                    return c**2 * math.sin(60) / 2
              `,
              'Tu as calculé la base fois la hauteur\u00a0: l’aire d’un triangle en est la moitié.': dedent /* python */ `
                import math
                def aire_triangle(c):
                    return c**2 * math.sqrt(3) / 2
              `,
              'Tu as pris la hauteur égale au côté\u00a0: dans un triangle équilatéral, elle est plus courte que le côté.': dedent /* python */ `
                def aire_triangle(c):
                    return c**2 / 2
              `,
            },
          },
        ),
      })}
      mistakes={printsInsteadOfReturning}
      solution={{
        code: dedent /* python */ `
          import math

          def aire_triangle(cote):
              return math.sqrt(3) / 4 * cote**2
        `,
      }}
    />
    <PythonFunction
      skill="python/functions"
      fnName="angle_vecteurs"
      prompt={() => (
        <p>
          Définissez une fonction <Code>angle_vecteurs</Code> qui prend en entrée deux listes et qui
          retourne l'angle <strong>en degrés</strong> entre les vecteurs associés à ces listes. Vous
          pouvez appeler la fonction pour la tester.
        </p>
      )}
      tests={(expect) => ({
        '`angle_vecteurs` est correcte': expect.function('angle_vecteurs').toBehaveLike(
          dedent /* python */ `
            import numpy as np
            def angle_vecteurs(u, v):
                return np.degrees(np.arccos(np.dot(u, v) / (np.linalg.norm(u) * np.linalg.norm(v))))
          `,
          [
            'angle_vecteurs([1, 0], [0, 1])',
            'angle_vecteurs([1, 0], [1, 0])',
            'angle_vecteurs([0, 1], [0, 1])',
            'angle_vecteurs([1, 0], [-1, 0])',
          ],
          {
            error: 1e-6,
            mistakes: {
              'Ton angle est en radians\u00a0: convertis-le en degrés avec `np.degrees(…)`.': dedent /* python */ `
                import numpy as np
                def angle_vecteurs(u, v):
                    return np.arccos(np.dot(u, v) / (np.linalg.norm(u) * np.linalg.norm(v)))
              `,
            },
          },
        ),
      })}
      mistakes={printsInsteadOfReturning}
      solution={{
        code: dedent /* python */ `
          import numpy as np

          def angle_vecteurs(u, v):
              u = np.array(u)
              v = np.array(v)
              cosinus = u @ v / (np.linalg.norm(u) * np.linalg.norm(v))
              return np.degrees(np.arccos(cosinus))
        `,
      }}
    />
    <PythonFunction
      skill="python/functions"
      fnName="distance"
      prompt={() => (
        <p>
          Définissez une fonction <Code>distance</Code> qui prend en entrée deux listes et qui
          retourne la distance entre les points associés à ces listes. Vous pouvez appeler la
          fonction pour la tester.
        </p>
      )}
      tests={(expect) => ({
        '`distance` est correcte': expect.function('distance').toBehaveLike(
          dedent /* python */ `
            import math
            def distance(a, b):
                return math.dist(a, b)
          `,
          ['distance([0, 0], [1, 1])', 'distance([1, 2], [4, 6])', 'distance([0, 0], [0, 0])'],
          {
            mistakes: {
              'Tu donnes le carré de la distance\u00a0: il manque la racine carrée.': dedent /* python */ `
                import math
                def distance(a, b):
                    return math.dist(a, b)**2
              `,
            },
          },
        ),
      })}
      mistakes={printsInsteadOfReturning}
      solution={{
        code: dedent /* python */ `
          import numpy as np

          def distance(a, b):
              return np.linalg.norm(np.array(b) - np.array(a))
        `,
      }}
    />
  </Sequence>
)
