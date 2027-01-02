/**
 * Whole `.step` files, or a page's blocks, that use every keyword, for `keywords.test.ts`: each compiles,
 * holds the example a keyword's hover gives, and compiles that example to the code the hover shows.
 */
export const examples = {
  /** A page's sequence, its options and its exercises, each the exercise it is and its values below it. */
  sequence: `import { Calculator } from '@learning/exercises/numerical/Calculator'
import { DiffAtPoint } from '@learning/exercises/numerical/AutomaticDifferentiation'

\`\`\`sequence python-as-calculator
options { allowResubmissions: false }

Calculator
  prompt $\\sqrt{67}$
  answer Math.sqrt(67)

DiffAtPoint
  expr $x^3$
  a 2
  prop check
\`\`\`
`,
  /** An exercise with its data, its grading and its feedback: the most common shape. */
  length: `step Length
  name math/geometry/Length
  skill geometry/distance
  data
    a: number
    b: number
    require a != b
      The two points must be different
  inputs
    attempt: exact
    require attempt.isNumber()
      Écris un nombre.
  expected = Math.abs(b - a)

  prompt
    Sur une droite graduée, $A$ est en $#a$ et $B$ en $#b$.
    Calcule la longueur $AB$.
    attempt $AB =$ [attempt]

  help
    say Compte les graduations de $A$ à $B$.

  grade attempt == expected

  feedback
    answer { attempt: expected }
    accept { a: 1, b: 4, attempt: $\\sqrt{9}$ }
    exampleData { a: 1, b: 4 }
    question Tu avais d'abord trouvé $#attempt$. D'où venait cette réponse ?

    if [reversed] attempt == a - b
      example { attempt: $-3$ }
      say Une longueur peut-elle être négative ?
      mistake
        description J'ai soustrait dans le mauvais ordre
        tip Soustrais toujours la plus petite valeur de la plus grande.

    else [on-the-line]
      example { attempt: $5$ }
      say $A$ est en $#a$ et $B$ en $#b$ : compte les graduations entre les deux.
      ask Difference { from: a, to: b } as difference
      go back

    correct
      say Bravo : $AB = #expected$.
  migration rename length to attempt
`,
  /** An exercise whose grading and texts depend on its data, and whose coach names mistakes at once. */
  rounding: `step AngleFromCosine
  name math/geometry/AngleFromCosine
  skill geometry/trigonometry/ratios
  data
    adjacent: number
    hypotenuse: number
    exact: boolean = false
    decimals: number = 1
  inputs
    attempt: number

  expected = Math.acos(adjacent / hypotenuse) * 180 / Math.PI

  options { video: 'https://www.youtube.com/embed/32u4Pr0-XDk' }

  prompt
    Le côté adjacent mesure #adjacent cm et l'hypoténuse #hypotenuse cm.
    if exact
      Donne la valeur exacte de l'angle.
    else
      Donne l'angle arrondi à #decimals décimale.
    attempt $\\alpha =$ [attempt]

  grade
    if exact
      attempt.isExact() and attempt == expected
    else
      attempt.isRoundingOf(expected, decimals)

  feedback
    answer { attempt: expected }
    exampleData { adjacent: 3, hypotenuse: 5 }

    if [too-large] attempt.N() > 90
      example { attempt: $127$ }
      say Un angle aigu d'un triangle rectangle est plus petit que 90°.

    if [too-precise] attempt == expected ± 0.01
      example { attempt: $53.13$ }
      if previous is not too-precise
        say
          if exact
            C'est une valeur approchée : il faut la valeur exacte.
          else
            Il faut l'arrondir à #decimals décimale.
      else
        say Arrondis à #decimals décimale : 53,13 devient 53,1.
      go back

    else if [radians] attempt.isEqual(Math.acos(adjacent / hypotenuse), 0.01)
      possible if not exact
      example { attempt: $0.9$ }
      say Ta réponse est en radians : passe ta calculatrice en degrés.
      mistake
        description J'ai calculé l'angle en radians
        tip Vérifie le mode de ta calculatrice avant de calculer un angle.

    else
      say L'angle dont le cosinus vaut $\\frac{#adjacent}{#hypotenuse}$ s'obtient avec $\\arccos$.
      go back

    correct
      if not exact
        say Sa valeur exacte est $\\arccos\\left(\\frac{#adjacent}{#hypotenuse}\\right)$.
`,
  /** Guidance that several cases share, written once. */
  chains: `import { type Expr } from '@learning/core'
import { Derivative } from './Derivative.step'

data FunctionData
  f: expr
  variable: variable of f
  figure?: boolean

step Antiderivative
  name math/calculus/Antiderivative
  skill calculus/antiderivatives
  data
    ...FunctionData
    default figure = f.isPolynomial()
    complete simplifyFunction
  inputs
    attempt: expr

  prompt
    Trouve une primitive de $#f$.
    attempt $F(#variable) =$ [attempt]

  grade attempt.derivative(variable) == f

  feedback
    terms = f.terms()
    answer { attempt: f.integrate(variable) }

    if [stuck] mistake again
      example { f: $x^2$, attempt: $2x$, previous: 'derivative-instead' }
      use checkByDifferentiating { attempt, variable }
      move on

    else if [derivative-instead] attempt == f.derivative(variable)
      example { f: $x^2$, attempt: $2x$ }
      say Dérive ta réponse : retrouves-tu $#f$ ?
      mistake
        description J'ai dérivé au lieu de chercher une primitive
        tip #checkTip

    else if [first-term] terms.length > 1 and previous is sum
      example { f: $x^2 + x$, attempt: $x^3$, previous: 'sum' }
      ask Antiderivative { f: terms[0], variable }
      go back

    else if [sum] terms.length > 1
      example { f: $x^2 + x$, attempt: $x^3$ }
      say Cherchons une primitive de chaque terme.
      use eachTerm { terms, variable }
      if figure
        use drawArea
      else
        say Additionne ces primitives.
      go back

    else [one-term]
      example { f: $x^2$, attempt: $x$ }
      use checkByDifferentiating { attempt, variable }
      move on

    fragment drawArea
      show <AreaFigure f={f} />

/** The antiderivative of each term, asked one after the other; other files use it too, hence its type. */
fragment eachTerm { terms, variable }: FunctionTerms
  each term in terms
    ask Antiderivative { f: term, variable }

fragment checkByDifferentiating { attempt, variable }
  say Vérifions ta réponse en la dérivant.
  ask Derivative { f: attempt, variable }

text checkTip
  Dérive ta primitive : tu dois retrouver la fonction de départ.

helpers

/** The terms of the function and its variable: what \`eachTerm\` reads. */
export type FunctionTerms = { terms: Expr[]; variable: string }

/** The area under \`f\`, drawn. */
export const AreaFigure = (props: { f: unknown }) => null

/** The data with its function simplified, as the question shows it. */
export const simplifyFunction = <T extends { f: { simplify(): unknown } }>(data: T) => ({
  ...data,
  f: data.f.simplify(),
})
`,
  /** An exercise whose frequent mistakes a diagnosis recognises. */
  diagnosis: `import { diagnoseDerivative } from '@learning/core'

step DifferentiateSine
  prompt
    Dérive $\\sin(3x)$.
  grade attempt == $3\\cos(3x)$
  feedback
    answer { attempt: $3\\cos(3x)$ }

    with { part } from diagnoseDerivative($\\sin(3x)$, attempt, 'x')
      case trig-sign
        example { attempt: $-3\\cos(3x)$ }
        say Regarde le signe de $#part$.
        mistake
          description Je me suis trompé·e de signe
          tip La dérivée de $\\sin(x)$ est $\\cos(x)$, sans signe moins.

      case chain-inner-forgotten
        example { attempt: $\\cos(3x)$ }
        say As-tu dérivé l'intérieur, $#part$ ?
        mistake
          description J'ai oublié de dériver l'intérieur

    else
      say Quelle est la dérivée du sinus ?
      go back
`,
  /** An existing exercise, a multiple choice, asked about data of its own. */
  derived: `import { MultipleChoice } from '@learning/core'

step OppositeSide from MultipleChoice
  name math/geometry/OppositeSide
  skill geometry/trigonometry/sides
  data
    vertex: string
    side: string
  prompt
    Quel côté est opposé à l'angle $#vertex$ ?
  choices ['AB', 'BC', 'AC']
  answer side
  feedback
    say Le côté opposé à $#vertex$ ne touche pas l'angle.
    go back
    correct
      say Bravo !
      show $[#side]$ et $#vertex$ n'ont aucun point commun.
  next
    <LengthOfSide side={side} />
`,
  /** A Python exercise that appears once, with its data written in it. */
  python: `import { PythonCode } from '@learning/exercises/python/Code'

exercise Fibonacci from PythonCode
  id fibonacci
  skill algorithms/recursion
  math
  mode 'manual'
  layout 'side'
  explainErrors false
  prompt
    Écris \`fib(n)\`, le n-ième nombre de Fibonacci : \`fib(0)\` et \`fib(1)\` valent 1.
  initialCode
    def fib(n):
        pass
  given
    import numpy as np
  reference
    def fib(n):
        return 1 if n < 2 else fib(n - 1) + fib(n - 2)
  check Les premiers nombres
    fib(0)
    fib(5)
    mistake Tu commences à 0 : \`fib(0)\` vaut 1.
      8
  check Le nombre d'or
    output equals fib(20) / fib(19)
    within 1e-9
  check La courbe
    plots np.sin(x) on [0, 10]
    points 50
  mistake Une boucle suffit ici, sans récursion.
    when code doesn't use for
  solution
    def fib(n):
        a, b = 1, 1
        for _ in range(n):
            a, b = b, a + b
        return a
`,
  /** A Python exercise asked about data a page gives. */
  pythonStep: `import { PythonCode } from '@learning/exercises/python/Code'

step SumOfSquares from PythonCode
  name numerical/SumOfSquares
  skill algorithms/loops
  data { large: 'boolean', average: 'boolean' }
  prompt
    Écris \`total(n)\`, la somme des carrés de 1 à \`n\`, puis affiche :
    each n in [3, 10]
      - \`total(#n)\`
  initialCode
    def total(n):
        pass
  check total(n) est correct
    checker
      def check(total, n):
          if total(n) != n * (n + 1) * (2 * n + 1) // 6:
              return f"total({n}) donne {total(n)}"
    total(3)
  each n in [3, 10]
    check Le programme affiche total(#n)
      output equals #{n * (n + 1) * (2 * n + 1) / 6}
      if average
        mistake Tu affiches la moyenne au lieu de la somme.
          #{(n + 1) * (2 * n + 1) / 6}
  if large
    mistake Pour un grand n, la formule va plus vite qu'une boucle.
      when code uses for
  else
    mistake Une boucle \`for\` suffit.
      when code doesn't use for
      example
        def total(n):
            return 1 if n == 1 else n + total(n - 1)
  exampleData { large: false, average: false }
  accept
    def total(n):
        s = 0
        for k in range(1, n + 1):
            s += k**2
        return s

    print(total(3), total(10))
  refuse
    for k in range(3):
        print(k**2)
  refuse { average: true }
    for k in range(3):
        print(k)
`,
}

export type ExampleName = keyof typeof examples
