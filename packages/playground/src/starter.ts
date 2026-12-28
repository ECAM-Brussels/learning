import { dedent } from 'es-toolkit/string'

/**
 * The `.step` file of the template « Un exercice en fichier .step », to show the language at a glance:
 * a step whose feedback asks another step of the file, and that needs nothing but the platform.
 * The page of the template shows it: the file needs no `@example`.
 */
export const starterStep = dedent /* step */ `
  import { tex } from '@learning/core'

  step FactorQuadratic
    data
      expr: expr
      variable: variable of expr
    inputs
      attempt: polynomial
    equal = attempt.isEqual(expr)
    factored = attempt.isFactored()

    prompt
      Factorise <strong>complètement</strong> l'expression suivante\u00a0:
      attempt $#expr =$ [attempt]

    grade equal && factored

    feedback
      accept { expr: 'x^2 - 5x + 6', attempt: '(3 - x)(2 - x)' }

      explain not-equal
        when !equal
        example { expr: 'x^2 - 1', attempt: '(x - 1)^2' }
        say
          <p>Ta réponse n'est pas égale à $#expr$\u00a0: en la développant, on obtient</p>
          #(tex.steps(attempt.expand().steps()))

      guide from-a-root
        example { expr: 'x^2 - 5x + 6', attempt: 'x(x - 5) + 6' }
        say Il y a un lien entre la factorisation de $#expr$ et ses racines\u00a0: cherchons-en une.
        ask QuadraticRoot { expr, variable } as root
        say $#variable = #root.attempt$ annule $#expr$\u00a0: utilise cette racine pour trouver un premier facteur.

  step QuadraticRoot
    data
      expr: expr
      variable: variable of expr
    inputs
      attempt: expr

    prompt
      Détermine une racine de $#expr$.
      attempt $#variable =$ [attempt]

    grade expr.checkRoot(attempt, variable)

    feedback
      guide value
        example { expr: 'x^2 - 5x + 6', attempt: '1' }
        say
          <p>En remplaçant $#variable$ par $#attempt$ dans $#expr$, on obtient</p>
          #(tex.steps(expr.subs({ [variable]: attempt }).steps(), '\\\\neq 0'))
`
