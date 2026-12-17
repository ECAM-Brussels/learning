import { dedent } from 'es-toolkit/string'
/* eslint-disable @typescript-eslint/no-deprecated -- Replacing these steps with PythonCode changes what they save: it waits for `next`. */
import { Sequence, tex } from '@learning/core'
import { PythonFunction } from '@learning/exercises/python/Function'
import { type JSX } from '@solidjs/web'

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
      tests={[
        {
          input: [],
          correct: (output) => output === 'Vive Python!\n'.repeat(3).trim(),
          type: 'stdout',
        },
        {
          desc: 'La fonction est bien appelée deux fois',
          test: null,
          check: ({ stdout }) => stdout === 'Vive Python!\nVive Python!\n',
        },
      ]}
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
      tests={[
        { test: null, desc: 'Affiche C', check: ({ stdout }) => stdout === 'C\nA\nB\n' },
        { input: [], correct: (output) => output === 'C\nA\nB\nA\nB', type: 'stdout' },
        { desc: '3 appels de print', test: (code) => code.match(/print/g)?.length === 3 },
      ]}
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
      tests={[
        { test: null, desc: 'Affiche 6', check: ({ stdout }) => stdout === '6\n' },
        { input: [2], correct: (output) => output === '6\n4', type: 'stdout' },
        { input: [5], correct: (output) => output === '6\n10', type: 'stdout' },
      ]}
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
      tests={[
        { test: null, desc: 'Affiche 15', check: ({ stdout }) => stdout === '15\n' },
        { input: [2, 2], correct: (output) => output === '15\n4', type: 'stdout' },
        { input: [15, 1], correct: (output) => output === '15\n15', type: 'stdout' },
      ]}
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
      tests={[
        { test: null, desc: 'Affiche 20', check: ({ result }) => result === '20' },
        ...[1, 2, 3, 7, 10].map((x) => ({
          input: [x],
          correct: (output?: string) => output === (4 * x).toString(),
        })),
      ]}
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
      tests={[1, 2, 3, 4, 5].map((x) => ({
        input: [x],
        correct: (output) => approx(output ?? 0, (x ** 2 * Math.sin(Math.PI / 3)) / 2),
      }))}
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
      tests={[
        {
          input: ['[1, 0]', '[0, 1]'],
          correct: (output) => output === '90',
        },
        {
          input: ['[1, 0]', '[1, 0]'],
          correct: (output) => output === '0',
        },
        {
          input: ['[0, 1]', '[0, 1]'],
          correct: (output) => output === '0',
        },
        {
          input: ['[1, 0]', '[-1, 0]'],
          correct: (output) => output === '180',
        },
      ]}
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
      tests={[
        {
          input: ['[0, 0]', '[1, 1]'],
          correct: (output) => output === Math.sqrt(2).toString(),
        },
        {
          input: ['[1, 2]', '[4, 6]'],
          correct: (output) => output === '5',
        },
        {
          input: ['[0, 0]', '[0, 0]'],
          correct: (output) => output === '0',
        },
      ]}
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

function approx(a: string | number, b: number, error = 1e-6) {
  const parse = (x: string | number) => (typeof x === 'string' ? Number.parseFloat(x) : x)
  return Math.abs(parse(a) - parse(b)) < error
}
