import { Figure, type FigurePoint } from '@learning/components'

const [A, B, C]: FigurePoint[] = [
  [0, 3],
  [4, 0],
  [0, 0],
]

export const Triangle = () => (
  <Figure
    fit={[A!, B!, C!]}
    unit={36}
    padding={28}
    label="Triangle rectangle de côtés a, b et c, où a = 4 et b = 3"
  >
    <Figure.Polygon points={[A!, B!, C!]} fill="#eff6ff" sides={['c', 'a = 4', 'b = 3']} />
    <Figure.RightAngle at={C!} towards={[A!, B!]} />
  </Figure>
)
