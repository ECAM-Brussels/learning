import { TreeDiagram, type TreeNode } from '@learning/components'
import { Sequence, tex } from '@learning/core'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'
import { For } from 'solid-js'

type Tree = { id: number; weight?: number; letter?: string; children?: [Tree, Tree] }

/** The forests of Huffman's algorithm on "abracadabra", from the letters alone to a single tree. */
const huffmanSteps = (() => {
  let forest: Tree[] = (
    [
      ['a', 5],
      ['b', 2],
      ['r', 2],
      ['c', 1],
      ['d', 1],
    ] as const
  ).map(([letter, weight], id) => ({ letter, weight, id }))
  const steps = [forest]
  let id = forest.length
  while (forest.length > 1) {
    const [first, second] = forest.toSorted((p, q) => p.weight! - q.weight! || p.id - q.id)
    forest = [
      ...forest.filter((tree) => tree !== first && tree !== second),
      { weight: first!.weight! + second!.weight!, id: id++, children: [first!, second!] },
    ]
    steps.push(forest)
  }
  return steps
})()

const label = (tree: Tree) =>
  tree.letter === undefined
    ? (tree.weight ?? '')
    : tree.weight === undefined
      ? tree.letter
      : `${tree.letter}:${tree.weight}`

/** A tree to draw: letters in light grey, merged trees darker, the `highlighted` one in orange, bits on the edges. */
const toNode = (tree: Tree, highlighted?: Tree, bits = true, bit?: string): TreeNode => ({
  label: label(tree),
  color: tree === highlighted ? 'orange' : tree.letter ? undefined : 'gray',
  edge: bits ? bit : undefined,
  children: tree.children?.map((child, i) => toNode(child, highlighted, bits, `${i}`)),
})

const leaf = (letter: string, id: number, weight?: number): Tree => ({ letter, id, weight })
const join = (id: number, y: Tree, z: Tree): Tree => ({
  id,
  weight: y.weight === undefined ? undefined : y.weight + z.weight!,
  children: [y, z],
})

const binaryTree = join(0, leaf('a', 1), join(2, join(3, leaf('b', 4), leaf('c', 5)), leaf('d', 6)))

/** A binary tree whose leaves are letters, without bits on its edges. */
export const BinaryTreeFigure = () => <TreeDiagram tree={toNode(binaryTree, undefined, false)} />

const [a, b, c, d] = (['a', 'b', 'c', 'd'] as const).map((letter, i) =>
  leaf(letter, i + 1, i ? 4 : 5),
)

/** The shortest code to the most frequent letter, then the shortest code left to the next one. */
const combTree = join(0, a!, join(5, b!, join(6, c!, d!)))
export const CombTreeFigure = () => <TreeDiagram tree={toNode(combTree)} />

const balancedTree = join(0, join(5, a!, b!), join(6, c!, d!))
export const BalancedTreeFigure = () => <TreeDiagram tree={toNode(balancedTree)} />

const leaves = (tree: Tree): number =>
  tree.children ? leaves(tree.children[0]) + leaves(tree.children[1]) : 1

// The widest forest, in leaves, as TreeDiagram lays it out: 0.6 between trees.
const huffmanWidth = Math.max(
  ...huffmanSteps.map(
    (forest) => forest.reduce((sum, tree) => sum + leaves(tree), 0) + 0.6 * forest.length - 1.6,
  ),
)

/** The forest after `step` merges of Huffman's algorithm on "abracadabra", the newest tree in orange. */
export function HuffmanForest(props: { step: number }) {
  const highlighted = () => (props.step ? huffmanSteps[props.step]!.at(-1) : undefined)
  return (
    <TreeDiagram
      tree={huffmanSteps[props.step]!.map((tree) => toNode(tree, highlighted()))}
      width={huffmanWidth}
      depth={3}
    />
  )
}

export const PrefixCode = () => (
  <MultipleChoice
    skill="algorithms/greedy/huffman"
    id="greedy-prefix-code"
    prompt={() => (
      <p>Which of these codes is a prefix code, where no code is the start of another?</p>
    )}
    choices={{
      A: () => <code>a = 0, b = 01, c = 11</code>,
      B: () => <code>a = 0, b = 10, c = 11</code>,
      C: () => <code>a = 1, b = 10, c = 0</code>,
      D: () => <code>a = 00, b = 0, c = 1</code>,
    }}
    answer={'B'}
  />
)

export const HuffmanEncode = () => (
  <MultipleChoice
    skill="algorithms/greedy/huffman"
    id="greedy-huffman-encode"
    prompt={() => (
      <p>
        With the code of <code>abracadabra</code>, <code>a = 0</code>, <code>c = 100</code>,{' '}
        <code>d = 101</code>, <code>b = 110</code> and <code>r = 111</code>, how is <code>cab</code>{' '}
        written?
      </p>
    )}
    choices={{
      A: () => <code>1001100</code>,
      B: () => <code>1000110</code>,
      C: () => <code>0100110</code>,
      D: () => <code>100110</code>,
    }}
    answer={'B'}
  />
)

export const HuffmanDecode = () => (
  <MultipleChoice
    skill="algorithms/greedy/huffman"
    id="greedy-huffman-decode"
    prompt={() => (
      <p>
        With the same code, which word is <code>1100111101</code>?
      </p>
    )}
    choices={{ A: 'brad', B: 'bard', C: 'abra', D: 'drab' }}
    answer={'B'}
  />
)

export const HuffmanMississippi = () => (
  <MultipleChoice
    skill="algorithms/greedy/huffman"
    id="greedy-huffman-mississippi"
    prompt={() => (
      <p>
        On paper, build Huffman's tree for <code>mississippi</code>. How many bits does the text
        take with its code?
      </p>
    )}
    choices={{ A: '11', B: '18', C: '21', D: '22' }}
    answer={'C'}
  />
)

export const HuffmanFrequencies = () => (
  <MultipleChoice
    skill="algorithms/greedy/huffman"
    id="greedy-huffman-frequencies"
    prompt={() => (
      <>
        <p>On paper, build Huffman's tree for a text of 20 letters, with these frequencies:</p>
        <table class="mx-auto">
          <tbody>
            <tr>
              <th class="px-3">Letter</th>
              <For each={['e', 't', 'a', 'o', 'n']}>
                {(letter) => <td class="px-3">{letter}</td>}
              </For>
            </tr>
            <tr>
              <th class="px-3">Frequency</th>
              <For each={[8, 5, 3, 2, 2]}>{(frequency) => <td class="px-3">{frequency}</td>}</For>
            </tr>
          </tbody>
        </table>
        <p>How many bits does the text take with its code?</p>
      </>
    )}
    choices={{ A: '40', B: '43', C: '47', D: '60' }}
    answer={'B'}
  />
)

/** The number of merges, then the time with and without a heap. */
export const HuffmanComplexity = () => (
  <Sequence id="greedy-huffman-complexity">
    <MultipleChoice
      skill="algorithms/complexity/iterative"
      prompt={() => (
        <p>
          With {tex`n`} distinct letters, how many times does the <code>while</code> loop of{' '}
          <code>huffman</code> run?
        </p>
      )}
      choices={{
        A: () => tex`\log_2 n`,
        B: () => tex`n - 1`,
        C: () => tex`n`,
        D: () => tex`2n`,
      }}
      answer={'B'}
    />
    <MultipleChoice
      skill="algorithms/complexity/iterative"
      prompt={() => (
        <p>
          How does the running time of <code>huffman</code> grow with the number {tex`n`} of
          distinct letters, leaving out the counting of the letters?
        </p>
      )}
      choices={{
        A: () => tex`O(n)`,
        B: () => tex`O(n \log n)`,
        C: () => tex`O(n^2)`,
        D: () => tex`O(2^n)`,
      }}
      answer={'B'}
    />
    <MultipleChoice
      skill="algorithms/complexity/iterative"
      prompt={() => (
        <p>
          Without a heap, the "letters" are kept in an ordinary list, and the two least frequent are
          found by going through it. How does the running time grow then?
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
