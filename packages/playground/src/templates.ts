import { starterStep } from './starter'
import type { StepFile } from './tree'

/** The pages the playground starts from, as « Nouvelle page » offers them. */
export const templates: { name: string; source: string; files?: StepFile[] }[] = [
  {
    name: 'Découvrir le bac à sable',
    source: `# Bienvenue dans le bac à sable

Écrivez à gauche,
la page s'affiche à droite.
Le texte s'écrit en **Markdown**,
les formules entre dollars, comme $f(x) = x^2$,
ou sur une ligne à part :

$$
\\int_0^1 x^2 \\, \\mathrm{d}x = \\frac{1}{3}
$$

:::definition[Dérivée]
La dérivée de $f$ en $a$ est la limite de son taux d'accroissement,
si elle existe.
:::

## Un exercice

Chaque exercice a un \`id\`, qui nomme ses réponses dans la page.
Répondez-y : votre réponse reste dans ce navigateur.

<Factor id="factoriser" expr="x^2 - 5x + 6" />

## Une figure

<Figure fit={[[0, 0], [4, 3]]} margin={1} wholeUnits label="Un triangle rectangle">
  <Figure.Grid />
  <Figure.Polygon points={[[0, 0], [4, 0], [4, 3]]} names={["A", "B", "C"]} />
  <Figure.RightAngle at={[4, 0]} towards={[[0, 0], [4, 3]]} />
</Figure>

Tapez \`<\` pour voir les composants disponibles,
ou choisissez-en un dans le menu « Insérer ».
`,
  },
  {
    name: "Une série d'exercices",
    source: `# Factoriser un trinôme

Une série se fait dans l'ordre,
un exercice à la fois.

<Sequence id="factorisations">
  <Factor expr="x^2 - 9" />
  <Factor expr="x^2 + 6x + 9" />
  <Factor expr="x^2 - 5x + 6" />
</Sequence>

:::info[Après une erreur]
L'exercice guide l'étudiant·e selon son erreur,
puis lui repose la question.
:::
`,
  },
  {
    name: 'Une présentation',
    source: `:::::deck[title="Les dérivées" subtitle="Analyse 1"]

# Définition

## Taux d'accroissement

La dérivée de $f$ en $a$ est la limite

$$
f'(a) = \\lim_{h \\to 0} \\frac{f(a + h) - f(a)}{h}
$$

. . .

si cette limite existe.

# Exercice

## À vous

<Derivative id="derivee" f="x^3 - 2x" />

<Deck.Standout>Des questions ?</Deck.Standout>

:::::
`,
  },
  {
    name: 'Un exercice dans la page',
    source: `# Un exercice dans la page

Un bloc \`step\` est l'exercice qu'il nomme,
que la page montre à sa place.
Sans \`data\`, il pose toujours la même question ;
sans \`inputs\`, il demande une expression,
dont le champ suit l'énoncé.
Une formule entre \`$\` y est une valeur.

\`\`\`step SineDerivative
expected = $3\\cos(3x)$
prompt
  Dérive $f(x) = \\sin(3x)$.
grade attempt.isEqual(expected)

feedback
  answer { attempt: expected }
  if [chain-rule] attempt.isEqual($\\cos(3x)$)
    example { attempt: $\\cos(3x)$ }
    say Tu as oublié de dériver l'intérieur du sinus, $3x$.
    mistake
      description J'ai oublié de dériver l'intérieur du sinus
  else
    again
\`\`\`

Répondez $\\cos(3x)$ pour voir le coach.
`,
  },
  {
    name: 'Un exercice en fichier .step',
    source: `import { FactorQuadratic } from './FactorQuadratic.step'

# Un exercice en fichier \`.step\`

L'exercice est écrit dans l'onglet \`FactorQuadratic.step\`,
que la page importe comme une page de cours importe le sien.
Modifiez-le :
la page le montre aussitôt.

<FactorQuadratic id="factorisation" expr="x^2 - 5x + 6" />
`,
    files: [{ name: 'FactorQuadratic.step', source: starterStep }],
  },
  {
    name: 'Une page vide',
    source: `# Nouvelle page

`,
  },
]

/**
 * What « Insérer » writes besides the components, in Monaco's snippet syntax:
 * `$1` is where the cursor goes, and a dollar of the page is written `\\$`.
 */
export const markdownSnippets = [
  {
    name: 'Une formule',
    snippet: `\\$\\$
\${1:x^2}
\\$\\$
`,
  },
  {
    name: 'Une définition',
    snippet: `:::definition[\${1:Titre}]
\${2:La définition.}
:::
`,
  },
  {
    name: 'Un exemple',
    snippet: `:::example[\${1:Titre}]
\${2:L'exemple.}
:::
`,
  },
  {
    name: 'Deux colonnes',
    snippet: `:::div[grid grid-cols-1 gap-8 md:grid-cols-2]

\${1:À gauche.}

\${2:À droite.}

:::
`,
  },
  {
    name: 'Des étapes, une à la fois',
    snippet: `:::steps

1. \${1:Première étape.}
2. \${2:Deuxième étape.}

:::
`,
  },
]
