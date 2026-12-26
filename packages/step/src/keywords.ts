import { type Line, parseLines } from './parse'

/** The blocks a chain of steps holds, after which `say`, `ask` and `again` are steps of it. */
const chains = ['guide', 'branch', 'each', 'fragment', 'mistake', 'scaffold']

/** The clauses whose text, written alone on its line, `if` may choose below it. */
export const texts = ['tell', 'tell again', 'hint', 'choice', 'tip', 'say', 'show', 'ask']

/** Where `if` and `else` choose lines: a prompt, a text written below its clause, or another branch. */
const choosing = ['prompt', ...texts, 'if', 'else']

/**
 * A keyword of `.step` files: the blocks it may be written in (`top` for the file itself),
 * and what it does, in Markdown, with an example, as an editor shows it on hover.
 */
export type Keyword = { name: string; in: string[]; summary: string; example: string }

export const keywords: Keyword[] = [
  {
    name: 'step',
    in: ['top'],
    summary:
      'Un exercice, que les pages importent du fichier `.step.tsx` compilé à côté de celui-ci. Ses clauses suivent, en retrait : `name`, `skill`, `data`, `inputs`, `prompt`, `grade`, puis `feedback`. `step T from MultipleChoice` dérive un exercice d’un autre : ses clauses, après `data` et ses valeurs, sont les props de l’autre, une expression, ou un texte écrit en dessous comme un `prompt`.',
    example: "step AxisLength\n  data AxisLengthData\n  inputs { attempt: 'exact' }",
  },
  {
    name: 'fragment',
    in: ['top'],
    summary:
      'Une suite d’étapes de guidage que plusieurs exercices partagent, par `use`. Les accolades donnent le type de ce qu’elle lit.',
    example: "fragment sidesOfAngle: { angle: 'B' | 'C' }\n  say …",
  },
  {
    name: 'name',
    in: ['step'],
    summary:
      'Le nom permanent de l’exercice, enregistré avec chaque réponse : son chemin et son export. Ne le changez jamais.',
    example: 'name math/geometry/CoordinatePythagoras/AxisLength',
  },
  {
    name: 'skill',
    in: ['step'],
    summary:
      'La compétence que l’exercice travaille, un identifiant de `packages/skills`, ou, comme dans un texte, la valeur qui la trouve à partir des données : `skill #technique`, `skill #(vertices ? … : …)`.',
    example: 'skill geometry/distance',
  },
  {
    name: 'data',
    in: ['step'],
    summary:
      'Le schéma des données de l’exercice, que la page lui donne (valibot). Ses champs se lisent ensuite par leur nom.',
    example: 'data v.object({ expr: schemas.expr })',
  },
  {
    name: 'inputs',
    in: ['step'],
    summary:
      'Les réponses de l’étudiant·e et leur type : `exact`, `expr`, `number`… Chacune se lit par son nom, et `#fields.nom` place son champ.',
    example: "inputs { attempt: 'exact' }",
  },
  {
    name: 'prompt',
    in: ['step'],
    summary:
      'L’énoncé, en texte : une ligne par proposition, une ligne vide entre deux paragraphes, `$…$` pour une formule et `#nom` pour une valeur.',
    example: 'prompt\n  Calcule la longueur $#names$.\n  attempt $#names =$ #fields.length',
  },
  {
    name: 'attempt',
    in: ['prompt'],
    summary: 'La ligne de réponse, avec ses champs, `#fields.nom`.',
    example: 'attempt $#names =$ #fields.length',
  },
  {
    name: 'grade',
    in: ['step'],
    summary:
      'Si la réponse est juste : une expression qui lit les données, les réponses et les valeurs.',
    example: 'grade attempt.isEqual(expected)',
  },
  {
    name: 'options',
    in: ['step'],
    summary:
      'Les options que l’exercice prend par défaut, qu’une page peut changer : une vidéo proposée sous la question, `video`, par exemple.',
    example: "options { video: 'https://youtube.com/embed/32u4Pr0-XDk' }",
  },
  {
    name: 'migration',
    in: ['step'],
    summary:
      'Comment les réponses enregistrées par la version précédente se lisent dans celle-ci, quand un champ change de nom ou de sens. `migration rename length to attempt, x to attemptX` renomme des réponses.',
    example:
      'migration ({ data, state: { angle, ...state } }) => ({ data, state: { ...state, measure: angle } })',
  },
  {
    name: 'feedback',
    in: ['step'],
    summary:
      'Ce que fait le coach après une réponse, en cas : `answer`, puis les erreurs fréquentes (`mistake`), les explications (`explain`) et les guidages (`guide`). Chaque cas donne des réponses qui y mènent (`example`), que les tests rejouent.',
    example: 'feedback\n  answer { attempt: expected }\n  mistake added\n    …',
  },
  {
    name: 'answer',
    in: ['feedback'],
    summary:
      'La bonne réponse, sous la forme des réponses : le coach la donne, et les tests vérifient que l’exercice l’accepte.',
    example: 'answer { attempt: expected }',
  },
  {
    name: 'accept',
    in: ['feedback'],
    summary:
      'Une autre réponse juste, écrite autrement, que les tests vérifient que l’exercice accepte. Elle donne aussi les données.',
    example: "accept { names: 'AC', P: ['1', '-2'], Q: ['4', '-2'], attempt: '3' }",
  },
  {
    name: 'ask',
    in: ['feedback'],
    summary:
      'La question finale, posée une fois la bonne réponse trouvée après une erreur : d’où venait la première réponse ? Ses choix sont les `choice` des erreurs. Sans elle, le compilateur l’écrit à partir de la ligne de réponse, quand elle a un champ : « Tu avais d’abord trouvé $AB = …$. D’où venait cette réponse ? ».',
    example: 'ask Tu avais d’abord écrit $#attempt$. D’où venait cette réponse ?',
  },
  {
    name: 'ask',
    in: chains,
    summary:
      'Pose un autre exercice, sur les données entre accolades ; `as nom` donne ses réponses et ses valeurs aux étapes suivantes.',
    example: 'ask Root { expr: f } as root',
  },
  {
    name: 'given',
    in: ['feedback'],
    summary:
      'Les données des exemples (`example`, `accept`) de ce `feedback` qui n’écrivent que la réponse. Un exemple qui écrit une donnée les écrit toutes : il ne prend rien de `given`.',
    example: "given { names: 'AC', P: ['1', '-2'], Q: ['4', '-2'] }\n…\nexample { attempt: '5' }",
  },
  {
    name: 'scaffold',
    in: ['feedback'],
    summary:
      'La construction d’une erreur sans étapes à elle, plutôt que le premier guidage qui s’applique : quand la plupart des erreurs mènent à la même, comme la réponse vérifiée en la dérivant.',
    example: 'scaffold\n  use checkByDifferentiating',
  },
  {
    name: 'explain',
    in: ['feedback'],
    summary:
      'Une explication, qui s’affiche chaque fois que son `when` est vrai, juste ou faux, avant le reste.',
    example: 'explain zero\n  when y.isZero()\n  say Zéro n’a pas de signe.',
  },
  {
    name: 'mistake',
    in: ['feedback'],
    summary:
      'Une erreur fréquente, la plus fréquente d’abord : `when` reconnaît la réponse qui en vient. Le coach la nomme (`tell`), la suggère (`hint`), ou guide sans la nommer puis la fait reconnaître parmi les autres (`choice`, `tip`). `mistake from …` ajoute celles que plusieurs exercices partagent, ou une seule, avec les clauses écrites en dessous, comme ses `example`. `mistake trig-sign from comesFrom` appelle `comesFrom` avec ce nom, que ses valeurs lisent sous le nom `name`. Une valeur, `target = at(…)`, se lit dans ses textes et ses étapes.',
    example:
      "mistake added\n  when attempt.isEqual(to.add(from).abs())\n  choice J'ai additionné les #axes[axis].coordinate\n  tip Compte les carreaux.\n  example { names: 'AC', P: ['1', '-2'], Q: ['4', '-2'], attempt: '5' }",
  },
  {
    name: 'guide',
    in: ['feedback'],
    summary:
      'Un guidage, une suite d’étapes après une réponse fausse qu’aucune erreur n’explique : le premier dont le `when` est vrai, ou le dernier, sans `when`. Il finit par la question posée à nouveau.',
    example: 'guide on-the-axis\n  say Sur #axes[axis].axis, …\n  example { … }',
  },
  {
    name: 'if',
    in: choosing,
    summary:
      'Les lignes écrites en dessous, seulement si la condition tient ; `else if` et `else` donnent les autres. Dans chaque branche, TypeScript sait ce que la condition a vérifié : sous `if components`, `#components` est défini. Sous une clause de texte (`tell`, `say`…), écrite seule sur sa ligne, ce sont ses mots.',
    example:
      "tell\n  if exact\n    Il faut sa valeur exacte.\n  else\n    Il faut l'arrondir #describeRounding(decimals).",
  },
  {
    name: 'else',
    in: choosing,
    summary:
      'Après les lignes d’un `if` : `else if condition` en choisit d’autres si la sienne tient, `else` celles qui restent.',
    example: 'if A\n  On donne les points $A$ et $B$.\nelse\n  On donne le vecteur $\\vec v$.',
  },
  {
    name: 'possible',
    in: ['mistake'],
    summary:
      'Si le cas peut se produire avec ces données : il est ignoré sinon, et son `when` ne s’évalue pas.',
    example: 'possible byPoints(scope)',
  },
  {
    name: 'when',
    in: ['mistake', 'explain', 'guide', 'branch'],
    summary:
      'Quand le cas s’applique : une expression des données, des réponses et des valeurs ; plusieurs `when` doivent tous tenir. Dans un guidage ou une branche, `when nom = …` calcule une valeur, et le cas ne s’applique que si elle existe (ni `null` ni `false`) : la suite la lit, précisée. `when nom` fait de même avec un nom des données ou des valeurs.',
    example: 'when attempt.isEqual(expected.negate())',
  },
  {
    name: 'example',
    in: ['mistake', 'explain', 'guide'],
    summary:
      'Des données et une réponse qui mènent à ce cas : les tests vérifient qu’elle y mène, puis rejouent la conversation. Le LaTeX s’y écrit comme dans une page, `\\frac{1}{2}`, une barre oblique inverse par commande.',
    example: "example { names: 'AC', P: ['1', '-2'], Q: ['4', '-2'], attempt: '-3' }",
  },
  {
    name: 'tell',
    in: ['mistake'],
    summary: 'Nomme l’erreur aussitôt, puis pose la question à nouveau.',
    example: 'tell Attention au signe : la longueur est positive.',
  },
  {
    name: 'tell again',
    in: ['mistake'],
    summary:
      'Ce que dit le coach si la même erreur revient juste après `tell`, plus concret, puisque `tell` n’a pas suffi.',
    example: 'tell again Toujours le signe.',
  },
  {
    name: 'again',
    in: ['guide', 'branch', 'each', 'fragment'],
    summary: 'Pose la question de l’exercice à nouveau, sur d’autres données, avant de continuer.',
    example: 'again { expr: factor }',
  },
  {
    name: 'hint',
    in: ['mistake'],
    summary:
      'Suggère l’erreur sans la nommer, puis pose la question à nouveau ; une erreur proche juste après mène au guidage.',
    example: 'hint <NegativeHint />',
  },
  {
    name: 'choice',
    in: ['mistake'],
    summary:
      'L’erreur, telle que l’étudiant·e la reconnaît parmi les choix de la question finale (`ask`).',
    example: "choice J'ai soustrait dans le mauvais ordre",
  },
  {
    name: 'tip',
    in: ['mistake'],
    summary: 'Le conseil que donne le coach une fois l’erreur reconnue dans la question finale.',
    example: 'tip Soustrais toujours la plus petite coordonnée de la plus grande.',
  },
  {
    name: 'say',
    in: ['explain'],
    summary: 'Ce que dit l’explication.',
    example: 'say Zéro n’a pas de signe.',
  },
  {
    name: 'say',
    in: chains,
    summary: 'Ce que dit le coach, à cette étape du guidage.',
    example: 'say Sur #axes[axis].axis, $#names[0]$ est en $#from$.',
  },
  {
    name: 'show',
    in: chains,
    summary: 'Montre une figure ou un composant, à cette étape du guidage.',
    example: 'show <AxesFigure points={[P, Q]} />',
  },
  {
    name: 'use',
    in: chains,
    summary: 'Poursuit par les étapes d’un `fragment`.',
    example: 'use rightTriangleScaffold',
  },
  {
    name: 'each',
    in: chains,
    summary: 'Les étapes en retrait, pour chaque élément d’une liste, nommé.',
    example: 'each term in terms\n  ask Antiderivative { f: term }',
  },
  {
    name: 'choose',
    in: chains,
    summary:
      'Le premier `branch` dont le `when` est vrai, ou le dernier, sans `when`, poursuit le guidage.',
    example: 'choose\n  branch product\n    when isProduct\n    …',
  },
  {
    name: 'branch',
    in: ['choose'],
    summary: 'Une suite d’étapes de `choose`, nommée.',
    example: 'branch product\n  when isProduct\n  say …',
  },
  {
    name: 'move',
    in: chains,
    summary:
      '`move on` termine le guidage par la suite de la page, plutôt que par la question posée à nouveau.',
    example: 'move on',
  },
]

/** The block a line is written in: its parent's keyword, or `top`. */
function findParents(
  lines: Line[],
  offset: number,
  parents: string[] = ['top'],
): [Line, string] | undefined {
  for (const line of lines) {
    const end = line.children.length > 0 ? findLastEnd(line) : line.end
    if (offset < line.start || offset > end) continue
    if (offset <= line.end) return [line, parents.at(-1)!]
    return findParents(line.children, offset, [...parents, line.keyword])
  }
  return undefined
}

function findLastEnd(line: Line): number {
  const last = line.children.at(-1)
  return last ? findLastEnd(last) : line.end
}

/** What the keyword at `offset` of a `.step` file does, where it is written, or `undefined` elsewhere. */
export function describeKeyword(source: string, offset: number) {
  const found = findParents(parseLines(source), offset)
  if (!found) return undefined
  const [line, parent] = found
  if (offset > line.start + line.keyword.length) return undefined
  const keyword = keywords.find((k) => k.name === line.keyword && k.in.includes(parent))
  if (!keyword) return undefined
  return {
    start: line.start,
    end: line.start + line.keyword.length,
    text: `${keyword.summary}\n\n\`\`\`step\n${keyword.example}\n\`\`\``,
  }
}

/** The keywords a line may start with, in the block that its indentation, at `offset`, puts it in. */
export function listKeywords(source: string, offset: number) {
  const lineStart = source.lastIndexOf('\n', offset - 1) + 1
  const indent = /^[ \t]*/.exec(source.slice(lineStart))![0].length
  // The block is the last line before this one indented less.
  const before = parseLines(source.slice(0, lineStart))
  let parents = ['top']
  let level = before
  for (;;) {
    const last = level.at(-1)
    if (!last || last.indent >= indent) break
    parents = [...parents, last.keyword]
    level = last.children
  }
  const parent = parents.at(-1)!
  const seen = new Set<string>()
  return keywords.filter((k) => k.in.includes(parent) && !seen.has(k.name) && seen.add(k.name))
}
