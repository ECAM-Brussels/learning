import { GraphDiagram } from '@learning/components'
import { Sequence, tex } from '@learning/core'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'
import { PythonCode } from '@learning/exercises/python/Code'
import { dedent } from 'es-toolkit/string'

/** A pentagon with two chords: no link goes both ways, and its PageRank is (4, 4, 2, 1, 4) / 15. */
const SMALL_WEB = {
  1: ['2'],
  2: ['3', '5'],
  3: ['4', '5'],
  4: ['5'],
  5: ['1'],
}

const positions: Record<string, [number, number]> = {
  1: [250, 30],
  2: [440, 160],
  3: [370, 360],
  4: [130, 360],
  5: [60, 160],
}

const SmallWeb = () => <GraphDiagram graph={SMALL_WEB} positions={positions} directed />

const MATRIX = dedent /* python */ `
  [
      [0, 0, 0, 0, 1],
      [1, 0, 0, 0, 0],
      [0, 1/2, 0, 0, 0],
      [0, 0, 1/2, 0, 0],
      [0, 1/2, 1/2, 1, 0],
  ]
`

const T = `T = ${MATRIX}`

const SMALL_T = [
  [0, 0, 0, 0, 1],
  [1, 0, 0, 0, 0],
  [0, 1 / 2, 0, 0, 0],
  [0, 0, 1 / 2, 0, 0],
  [0, 1 / 2, 1 / 2, 1, 0],
]

const STEP_MODEL = dedent /* python */ `
  def step(T, p):
      return [sum(T[i][j] * p[j] for j in range(len(p))) for i in range(len(T))]
`

const PAGERANK_MODEL = dedent /* python */ `
  import numpy as np

  def pagerank(T):
      T = np.array(T, dtype=float)
      p = np.full(len(T), 1 / len(T))
      while True:
          new = T @ p
          if np.abs(new - p).sum() < 1e-12:
              return new
          p = new
`

/** The slides' web, to test pagerank on a second matrix. */
const SLIDES_T = [
  [0, 0, 1 / 2, 1 / 3],
  [1 / 2, 0, 0, 1 / 3],
  [1 / 2, 1, 0, 1 / 3],
  [0, 0, 1 / 2, 0],
]

/** The transition matrix of a small web, three clicks by hand in Python, then NumPy, and the PageRank itself. */
export const SmallWebPractice = () => (
  <Sequence id="pagerank-small-web">
    <PythonCode
      skill="algorithms/graphs/pagerank"
      prompt={() => (
        <>
          <SmallWeb />
          <p>
            Write the transition matrix <code>T</code> of this web as a list of lists. Python counts
            from 0: <code>T[0][1]</code> is the probability that the monkey goes from page 2 to page
            1.
          </p>
        </>
      )}
      initialCode={dedent /* python */ `
        T = [
            [0, 0, 0, 0, 0],
            [0, 0, 0, 0, 0],
            [0, 0, 0, 0, 0],
            [0, 0, 0, 0, 0],
            [0, 0, 0, 0, 0],
        ]
      `}
      tests={(expect) => ({
        'Each column sums to 1': expect
          .with('[sum(row[j] for row in T) for j in range(5)]')
          .toEqual('[1, 1, 1, 1, 1]', 1e-9),
        '`T` is the transition matrix': expect.with('T').toEqual(MATRIX, 1e-9),
      })}
      solution={{
        code: dedent /* python */ `
          links = {1: [2], 2: [3, 5], 3: [4, 5], 4: [5], 5: [1]}
          T = [[0] * 5 for _ in range(5)]
          for page, targets in links.items():
              for target in targets:
                  T[target - 1][page - 1] = 1 / len(targets)
        `,
      }}
    />
    <PythonCode
      skill="algorithms/graphs/pagerank"
      prompt={() => (
        <>
          <p>
            Write <code>step(T, p)</code>, which returns the list {tex`T \vec p`}, with loops: the
            probabilities after one more click. Then, starting from{' '}
            {tex`\vec p_0 = \begin{pmatrix} 1/5 \\ 1/5 \\ 1/5 \\ 1/5 \\ 1/5 \end{pmatrix}`}, print{' '}
            {tex`\vec p_3`}.
          </p>
        </>
      )}
      initialCode={dedent /* python */ `
        ${T}

        def step(T, p):
            pass

        p = [1/5] * 5
      `}
      tests={(expect) => ({
        '`step` multiplies `T` by `p`': expect.function('step').toBehaveLike(
          STEP_MODEL,
          [
            [SLIDES_T, [1, 0, 0, 0]],
            [SLIDES_T, [0.25, 0.25, 0.25, 0.25]],
          ],
          1e-9,
        ),
        'p₃ is printed': expect.output().toEqualThatOf(
          dedent /* python */ `
            ${STEP_MODEL}
            ${T}
            p = [1/5] * 5
            for _ in range(3):
                p = step(T, p)
            p
          `,
          1e-9,
        ),
      })}
      solution={{
        code: dedent /* python */ `
          links = {1: [2], 2: [3, 5], 3: [4, 5], 4: [5], 5: [1]}
          T = [[0] * 5 for _ in range(5)]
          for page, targets in links.items():
              for target in targets:
                  T[target - 1][page - 1] = 1 / len(targets)

          def step(T, p):
              return [sum(T[i][j] * p[j] for j in range(len(p))) for i in range(len(T))]

          p = [1/5] * 5
          for _ in range(3):
              p = step(T, p)
          print(p)
        `,
      }}
    />
    <PythonCode
      skill="algorithms/graphs/pagerank"
      math
      prompt={() => (
        <>
          <p>
            NumPy does the same in one line: with <code>T = np.array(T)</code> and{' '}
            <code>p = np.array(p)</code>, <code>T @ p</code> is the product {tex`T \vec p`}. Print{' '}
            {tex`\vec p_{50}`}, starting from {tex`\vec p_0`} as before.
          </p>
        </>
      )}
      initialCode={dedent /* python */ `
        import numpy as np

        ${T}

        p = [1/5] * 5
      `}
      tests={(expect) => ({
        'NumPy is imported': expect.code.toImport('numpy'),
        'p₅₀ is printed': expect.output().toEqualThatOf(
          dedent /* python */ `
            import numpy as np
            ${T}
            T = np.array(T)
            p = np.full(5, 1/5)
            for _ in range(50):
                p = T @ p
            p
          `,
          1e-9,
        ),
      })}
      solution={{
        code: dedent /* python */ `
          import numpy as np

          links = {1: [2], 2: [3, 5], 3: [4, 5], 4: [5], 5: [1]}
          T = [[0] * 5 for _ in range(5)]
          for page, targets in links.items():
              for target in targets:
                  T[target - 1][page - 1] = 1 / len(targets)

          T = np.array(T)
          p = np.array([1/5] * 5)
          for _ in range(50):
              p = T @ p
          print(p)
        `,
      }}
    />
    <PythonCode
      skill="algorithms/graphs/pagerank"
      math
      prompt={() => (
        <>
          <p>
            Write <code>pagerank(T)</code>, which starts from equal probabilities and multiplies by{' '}
            <code>T</code> until the probabilities change by less than {tex`10^{-12}`} in all, the
            sum of the changes, then returns them. <code>T</code> is a list of lists: turn it into
            an array first.
          </p>
        </>
      )}
      initialCode={dedent /* python */ `
        import numpy as np

        def pagerank(T):
            pass

        ${T}
        print(pagerank(T))
      `}
      tests={(expect) => ({
        'The small web': expect
          .function('pagerank')
          .toBehaveLike(PAGERANK_MODEL, [[SMALL_T]], 1e-9),
        'The web of the slides': expect
          .function('pagerank')
          .toBehaveLike(PAGERANK_MODEL, [[SLIDES_T]], 1e-9),
      })}
      solution={{
        code: dedent /* python */ `
          import numpy as np

          def pagerank(T):
              T = np.array(T, dtype=float)
              p = np.full(len(T), 1 / len(T))
              while True:
                  following = T @ p
                  if np.sum(np.abs(following - p)) < 1e-12:
                      return following
                  p = following
        `,
      }}
    />
    <MultipleChoice
      skill="algorithms/graphs/pagerank"
      prompt={() => <p>Which page of the small web has the lowest PageRank?</p>}
      choices={{ 1: '1', 2: '2', 3: '3', 4: '4', 5: '5' }}
      answer={'4'}
    />
    <MultipleChoice
      skill="algorithms/complexity/iterative"
      prompt={() => (
        <p>
          With {tex`n`} pages, how many operations does one product <code>T @ p</code> take?
        </p>
      )}
      choices={{
        A: () => tex`O(n)`,
        B: () => tex`O(n \log n)`,
        C: () => tex`O(n^2)`,
        D: () => tex`O(n^3)`,
      }}
      answer={'C'}
    />
  </Sequence>
)
