/* eslint-disable @typescript-eslint/no-deprecated -- PythonFunction keeps the answers saved under its name. */
import { Sequence, tex } from '@learning/core'
import { PythonFunction } from '@learning/exercises/python/Function'
import { all, listsAsVectors, printsInsteadOfReturning } from '@learning/exercises/python/mistakes'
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
      prompt={
        <p>
          Définissez une fonction <Code>ma_premiere_fonction</Code> qui affiche le texte{' '}
          <Code>Vive Python!</Code>. Ensuite, appelez cette fonction <strong>deux fois</strong>.
        </p>
      }
      tests={(expect) => ({
        'ma_premiere_fonction() affiche Vive Python!': expect
          .with('ma_premiere_fonction()')
          .stdout()
          .toBe('Vive Python!\nVive Python!\nVive Python!'),
        'La fonction est bien appelée deux fois': expect
          .stdout()
          .toBe('Vive Python!\nVive Python!'),
      })}
      mistakes={(expect) => ({
        'Sans parenthèses, `ma_premiere_fonction` ne fait que nommer la fonction\u00a0: appelle-la avec `ma_premiere_fonction()`.':
          expect.code.toMatch(/^ma_premiere_fonction\s*$/m),
        'Définir la fonction ne l’exécute pas\u00a0: appelle-la ensuite, `ma_premiere_fonction()`, hors de la fonction.':
          expect.not().stdout().toMatch(/\S/),
        'La fonction n’est appelée qu’une fois\u00a0: écris son appel, `ma_premiere_fonction()`, sur deux lignes.':
          expect.stdout().toBe('Vive Python!'),
        'Le texte affiché doit être exactement `Vive Python!`, majuscules et espaces compris.':
          expect.stdout().toSatisfy((out) =>
            out
              .split('\n')
              .filter(Boolean)
              .some((line) => /vive\s*python/i.test(line) && line !== 'Vive Python!'),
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
      prompt={
        <p>
          Définissez une fonction <Code>test</Code> qui affiche le texte <Code>A</Code>, puis{' '}
          <Code>B</Code> à la ligne suivante, en deux instructions. N'appelez{' '}
          <strong>pas encore</strong> cette fonction. Ensuite, affichez le texte <Code>C</Code> à
          l'écran, <strong>hors de la fonction</strong>. Enfin, appelez la fonction{' '}
          <Code>test</Code> une seule fois.
        </p>
      }
      tests={(expect) => ({
        'Affiche C': expect.stdout().toBe('C\nA\nB'),
        'test() affiche A puis B': expect.with('test()').stdout().toBe('C\nA\nB\nA\nB'),
        '3 appels de print': expect.code.toSatisfy((code) => code.match(/print/g)?.length === 3),
      })}
      mistakes={(expect) => ({
        '`print("C")` est décalé sous `def`, dans la fonction\u00a0: aligne-le sur `def` pour l’écrire hors de la fonction.':
          expect.code.toMatch(/^\s+print\(\s*['"]C/m),
        'Python exécute les lignes dans l’ordre\u00a0: affiche `C` avant d’appeler `test()`.':
          expect.stdout().toBe('A\nB\nC'),
        'Définir la fonction ne l’exécute pas\u00a0: appelle-la une fois, `test()`, après avoir affiché `C`.':
          expect.stdout().toBe('C'),
        'Affiche `A` et `B` en deux instructions, un `print` pour chacun.': all(
          expect.stdout().toBe('C\nA\nB'),
          expect.code.toSatisfy((code) => code.match(/print/g)?.length !== 3),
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
      prompt={
        <p>
          Définissez une fonction <Code>double</Code>, qui prend un paramètre et affiche le double
          de cette valeur à l'écran. Appelez ensuite cette fonction avec la valeur {tex`3`}.
        </p>
      }
      tests={(expect) => ({
        'Affiche 6': expect.stdout().toBe('6'),
        'double(2) affiche 4': expect.with('double(2)').stdout().toBe('6\n4'),
        'double(5) affiche 10': expect.with('double(5)').stdout().toBe('6\n10'),
      })}
      mistakes={(expect) => ({
        '`return` renvoie le double sans l’afficher\u00a0: ici, la fonction l’affiche, avec `print(…)`.':
          expect.code.toSatisfy((code) => /\breturn\b/.test(code) && !/\bprint\s*\(/.test(code)),
        'La fonction affiche toujours `6`\u00a0: calcule le double de son paramètre, plutôt que de `3`.':
          expect.with('double(2)').stdout().toBe('6\n6'),
        'Appelle la fonction avec la valeur 3, hors de la fonction\u00a0: `double(3)`.': expect
          .not()
          .stdout()
          .toMatch(/\S/),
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
      prompt={
        <p>
          Définissez une fonction <Code>produit</Code>, qui prend deux paramètres et affiche leur
          produit à l'écran. Appelez ensuite cette fonction avec les valeurs {tex`5`} et {tex`3`}.
        </p>
      }
      tests={(expect) => ({
        'Affiche 15': expect.stdout().toBe('15'),
        'produit(2, 2) affiche 4': expect.with('produit(2, 2)').stdout().toBe('15\n4'),
        'produit(15, 1) affiche 15': expect.with('produit(15, 1)').stdout().toBe('15\n15'),
      })}
      mistakes={(expect) => ({
        '`return` renvoie le produit sans l’afficher\u00a0: ici, la fonction l’affiche, avec `print(…)`.':
          expect.code.toSatisfy((code) => /\breturn\b/.test(code) && !/\bprint\s*\(/.test(code)),
        'La fonction affiche toujours `15`\u00a0: calcule le produit de ses deux paramètres, plutôt que de `5` et `3`.':
          expect.with('produit(2, 2)').stdout().toBe('15\n15'),
        'La fonction prend deux paramètres, séparés par une virgule\u00a0: `def produit(a, b):`.':
          expect
            .with('produit(2, 2)')
            .error()
            .toMatch(/TypeError: produit\(\) takes/),
        'Appelle la fonction avec les valeurs 5 et 3, hors de la fonction\u00a0: `produit(5, 3)`.':
          expect.not().stdout().toMatch(/\S/),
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
      prompt={
        <p>
          Définissez une fonction <Code>perimetre_carre</Code> qui prend en entrée la longueur du
          côté d'un carré et qui retourne son périmètre. Appelez-la ensuite avec la valeur {tex`5`}.
        </p>
      }
      tests={(expect) => ({
        'perimetre_carre(5) vaut 20': expect.result().toBe(20),
        'perimetre_carre est correcte': expect.function('perimetre_carre').toBehaveLike(
          dedent /* python */ `
            def perimetre_carre(c):
                return 4 * c
          `,
          [[1], [2], [3], [7], [10]],
        ),
      })}
      mistakes={(expect) => ({
        ...printsInsteadOfReturning(expect),
        'Tu calcules l’aire du carré\u00a0: son périmètre est la longueur de ses quatre côtés mis bout à bout.':
          expect.function('perimetre_carre').toBehaveLike(
            dedent /* python */ `
              def perimetre_carre(c):
                  return c**2
            `,
            [[1], [3], [7]],
          ),
        'La fonction est juste\u00a0: appelle-la avec 5 sur la dernière ligne, `perimetre_carre(5)`.':
          all(
            expect.function('perimetre_carre').toBehaveLike(
              dedent /* python */ `
              def perimetre_carre(c):
                  return 4 * c
            `,
              [[1], [3], [7]],
            ),
            expect.not().result().toBe(20),
          ),
      })}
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
      prompt={
        <p>
          Définissez une fonction <Code>aire_triangle</Code> qui prend en entrée la longueur du côté
          d'un <strong>triangle équilatéral</strong> et qui retourne son aire. Vous pouvez appeler
          la fonction pour la tester.
        </p>
      }
      tests={(expect) => ({
        'aire_triangle est correcte': expect.function('aire_triangle').toBehaveLike(
          dedent /* python */ `
            import math
            def aire_triangle(c):
                return c**2 * math.sin(math.pi / 3) / 2
          `,
          [[1], [2], [3], [4], [5]],
          1e-6,
        ),
      })}
      mistakes={(expect) => ({
        ...printsInsteadOfReturning(expect),
        '`math.sin` attend un angle en radians\u00a0: 60° s’écrit `math.pi / 3`.': expect
          .function('aire_triangle')
          .toBehaveLike(
            dedent /* python */ `
              import math
              def aire_triangle(c):
                  return c**2 * math.sin(60) / 2
            `,
            [[1], [2]],
            1e-6,
          ),
        'Tu as calculé la base fois la hauteur\u00a0: l’aire d’un triangle en est la moitié.':
          expect.function('aire_triangle').toBehaveLike(
            dedent /* python */ `
              import math
              def aire_triangle(c):
                  return c**2 * math.sqrt(3) / 2
            `,
            [[1], [2]],
            1e-6,
          ),
        'Tu as pris la hauteur égale au côté\u00a0: dans un triangle équilatéral, elle est plus courte que le côté.':
          expect.function('aire_triangle').toBehaveLike(
            dedent /* python */ `
              def aire_triangle(c):
                  return c**2 / 2
            `,
            [[1], [2]],
            1e-6,
          ),
      })}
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
      prompt={
        <p>
          Définissez une fonction <Code>angle_vecteurs</Code> qui prend en entrée deux listes et qui
          retourne l'angle <strong>en degrés</strong> entre les vecteurs associés à ces listes. Vous
          pouvez appeler la fonction pour la tester.
        </p>
      }
      tests={(expect) => ({
        'angle_vecteurs est correcte': expect.function('angle_vecteurs').toBehaveLike(
          dedent /* python */ `
            import numpy as np
            def angle_vecteurs(u, v):
                return np.degrees(np.arccos(np.dot(u, v) / (np.linalg.norm(u) * np.linalg.norm(v))))
          `,
          ['[1, 0], [0, 1]', '[1, 0], [1, 0]', '[0, 1], [0, 1]', '[1, 0], [-1, 0]'],
          1e-6,
        ),
      })}
      mistakes={(expect) => ({
        ...printsInsteadOfReturning(expect),
        ...listsAsVectors(expect, 'angle_vecteurs([1, 0], [0, 1])'),
        'Ton angle est en radians\u00a0: convertis-le en degrés avec `np.degrees(…)`.': expect
          .function('angle_vecteurs')
          .toBehaveLike(
            dedent /* python */ `
              import numpy as np
              def angle_vecteurs(u, v):
                  return np.arccos(np.dot(u, v) / (np.linalg.norm(u) * np.linalg.norm(v)))
            `,
            ['[1, 0], [0, 1]', '[1, 0], [-1, 0]'],
            1e-6,
          ),
      })}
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
      prompt={
        <p>
          Définissez une fonction <Code>distance</Code> qui prend en entrée deux listes et qui
          retourne la distance entre les points associés à ces listes. Vous pouvez appeler la
          fonction pour la tester.
        </p>
      }
      tests={(expect) => ({
        'distance est correcte': expect.function('distance').toBehaveLike(
          dedent /* python */ `
            import math
            def distance(a, b):
                return math.dist(a, b)
          `,
          ['[0, 0], [1, 1]', '[1, 2], [4, 6]', '[0, 0], [0, 0]'],
        ),
      })}
      mistakes={(expect) => ({
        ...printsInsteadOfReturning(expect),
        ...listsAsVectors(expect, 'distance([1, 2], [4, 6])'),
        'Tu donnes le carré de la distance\u00a0: il manque la racine carrée.': expect
          .with('distance([1, 2], [4, 6])')
          .result()
          .toBe(25),
      })}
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
