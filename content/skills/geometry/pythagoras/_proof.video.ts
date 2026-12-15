import { video, type Element, type Point } from '@learning/video'

const [a, b] = [2, 3]
const side = a + b
/** Where the copy goes: to the right, with a gap for the labels. */
const gap: Point = [side + 2, 0]
const toCopy = ([x, y]: Point): Point => [x + gap[0], y + gap[1]]
const square = (from: Point, size: number): Point[] => [
  from,
  [from[0] + size, from[1]],
  [from[0] + size, from[1] + size],
  [from[0], from[1] + size],
]

export default video('Une preuve du théorème de Pythagore', (v) => {
  const big = v.polygon(square([0, 0], side))
  // Each side, anticlockwise, is cut where two triangles meet: a, then b.
  const cut = (from: Point, to: Point) =>
    v.measure(from, to, [
      ['a', a],
      ['b', b],
    ])
  const sides = {
    bottom: cut([0, 0], [side, 0]),
    right: cut([side, 0], [side, side]),
    top: cut([side, side], [0, side]),
    left: cut([0, side], [0, 0]),
  }
  v.say`${big} Voici un carré, dont chaque côté mesure ${Object.values(sides)} a plus b.`

  const triangles = {
    bottomLeft: v.polygon(
      [
        [0, 0],
        [a, 0],
        [0, b],
      ],
      'blue',
    ),
    bottomRight: v.polygon(
      [
        [side, 0],
        [side, a],
        [a, 0],
      ],
      'blue',
    ),
    topRight: v.polygon(
      [
        [side, side],
        [b, side],
        [side, a],
      ],
      'blue',
    ),
    topLeft: v.polygon(
      [
        [0, side],
        [0, b],
        [b, side],
      ],
      'blue',
    ),
  }
  v.say`Plaçons dans ses coins ${Object.values(triangles)} quatre triangles rectangles identiques, de côtés a et b.`

  const c2 = [
    v.polygon(
      [
        [a, 0],
        [side, a],
        [b, side],
        [0, b],
      ],
      'yellow',
    ),
    v.label('c^2', [side / 2, side / 2]),
  ]
  v.say`Leurs hypoténuses, de longueur c, entourent ${c2} un carré, dont l'aire vaut c carré.`

  const copy = (element: Element) => element.copy(gap)
  const moved = {
    bottomLeft: copy(triangles.bottomLeft),
    topRight: copy(triangles.topRight),
    topLeft: copy(triangles.topLeft),
  }
  const copies = [
    copy(big),
    ...sides.bottom.map(copy),
    ...sides.right.map(copy),
    copy(triangles.bottomRight),
  ]
  const [copiedTop, copiedLeft] = [sides.top.map(copy), sides.left.map(copy)]
  v.say`Faisons ${[copies, copiedTop, copiedLeft, Object.values(moved)]} une copie du grand carré et de ses triangles.`
  v.say`Dans la copie, faisons glisser trois triangles : ${moved.topLeft.move([a, -b])} celui-ci descend, ${moved.bottomLeft.move([0, a])} celui-là monte, ${moved.topRight.move([-b, 0])} et le dernier va à gauche.`

  // Anticlockwise, the copy's top and left sides are now b, then a.
  const cutAgain = [
    v.measure(toCopy([side, side]), toCopy([0, side]), [
      ['b', b],
      ['a', a],
    ]),
    v.measure(toCopy([0, side]), toCopy([0, 0]), [
      ['b', b],
      ['a', a],
    ]),
  ]
  v.say`${[[...copiedTop, ...copiedLeft].map((element) => element.remove()), cutAgain]} En haut et à gauche, les côtés se découpent maintenant en a, puis b.`

  const a2 = [
    v.polygon(square(toCopy([0, 0]), a), 'yellow'),
    v.label('a^2', toCopy([a / 2, a / 2])),
  ]
  const b2 = [
    v.polygon(square(toCopy([a, a]), b), 'yellow'),
    v.label('b^2', toCopy([a + b / 2, a + b / 2])),
  ]
  v.say`Les triangles laissent libres deux carrés : ${a2} l'un de côté a, ${b2} l'autre de côté b.`
  v.say`Les deux grands carrés sont les mêmes, et les quatre triangles aussi : les parties jaunes ont donc la même aire.`
  v.say`${v.write('c^2 = a^2 + b^2')} Ainsi, c carré égale a carré plus b carré.`
  v.play(v.box())
})
