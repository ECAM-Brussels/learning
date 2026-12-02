import { TreeDiagram, type TreeNode } from '@learning/components'

const HEAP = [1, 3, 5, 7, 4, 8, 6, 9]

/** Pushing 2, then popping the root, from before the first move; `moving` is the index of the element that moves. */
const heapSteps = {
  push: [
    { values: HEAP },
    { values: [...HEAP, 2], moving: 8 },
    { values: [1, 3, 5, 2, 4, 8, 6, 9, 7], moving: 3 },
    { values: [1, 2, 5, 3, 4, 8, 6, 9, 7], moving: 1 },
  ],
  pop: [
    { values: [1, 2, 5, 3, 4, 8, 6, 9, 7], moving: 0 },
    { values: [7, 2, 5, 3, 4, 8, 6, 9], moving: 0 },
    { values: [2, 7, 5, 3, 4, 8, 6, 9], moving: 1 },
    { values: [2, 3, 5, 7, 4, 8, 6, 9], moving: 3 },
  ],
}

/** The subtree of a heap stored in a list, from index `i`, the moving element in orange. */
const heap = (values: number[], moving?: number, i = 0): TreeNode | undefined =>
  i < values.length
    ? {
        label: values[i]!,
        color: i === moving ? 'orange' : undefined,
        children: [heap(values, moving, 2 * i + 1), heap(values, moving, 2 * i + 2)],
      }
    : undefined

function HeapTree(props: { values: number[]; moving?: number }) {
  return (
    <TreeDiagram
      tree={heap(props.values, props.moving)!}
      complete
      spacing={[100, 85]}
      class="h-110"
    />
  )
}

export const HeapFigure = () => <HeapTree values={HEAP} />

/** The heap after `step` moves of pushing 2: 0 before, 1 when 2 is added at the end. */
export const HeapPush = (props: { step: number }) => <HeapTree {...heapSteps.push[props.step]!} />

/** The heap after `step` moves of popping the root: 0 before, 1 when the last element replaces it. */
export const HeapPop = (props: { step: number }) => <HeapTree {...heapSteps.pop[props.step]!} />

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
