import { findHelpers, type Line, parseLines } from './parse'

/** The blocks a chain of steps holds, after which `say`, `ask` and `again` are steps of it. */
const chains = ['guide', 'each', 'fragment', 'mistake', 'scaffold']

/** The clauses whose text, written alone on its line, `if` may choose below it. */
export const texts = ['tell', 'tell again', 'hint', 'description', 'tip', 'say', 'show', 'ask']

/** Where `if` and `else` choose lines: a prompt, a text written below its clause, or another branch; in a chain, steps. */
const choosing = ['prompt', ...texts, 'if', 'else', 'text']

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
      "Un exercice : ce que la page affiche (`prompt`), ce que l'étudiant·e répond (`inputs`), comment c'est corrigé (`grade`) et ce que fait le coach après une réponse fausse (`feedback`).\n\nSes clauses suivent, en retrait, dans cet ordre : `name`, `skill`, `data`, `inputs`, des valeurs calculées (`expected = …`), `prompt`, `grade`, `feedback`, `migration`. Une page l'utilise comme un composant, `<AxisLength id=\"ac\" names=\"AC\" … />`, importé de ce fichier `.step`.\n\n`step T from MultipleChoice` pose un exercice existant sur des données propres : après `data` et ses valeurs, chaque clause est une prop de l'exercice de base (`prompt`, `choices`, `answer`…), une expression sur sa ligne ou un texte écrit en dessous.\n\n**Pourquoi** : un exercice écrit une fois sert sur plusieurs pages et dans les guidages d'autres exercices, avec ses données à lui ; chaque réponse est enregistrée avec ces données, si bien qu'on retrouve la question exacte que l'étudiant·e a vue.",
    example:
      "step AxisLength\n  name math/geometry/CoordinatePythagoras/AxisLength\n  skill geometry/distance\n  data AxisLengthData\n  inputs { attempt: 'exact' }",
  },
  {
    name: 'helpers',
    in: ['top'],
    summary:
      "La fin de ce que fait l'exercice : en dessous, du code TypeScript qu'il utilise, comme le calcul d'une valeur ou un dessin.\n\nPassez la souris sur le nom d'une de ces fonctions, là où l'exercice l'utilise : son commentaire dit ce qu'elle calcule.\n\n**Pourquoi** : l'exercice se lit sans ce code, tout en restant dans le même fichier.",
    example:
      '  grade attempt.isEqual(expected)\n\nhelpers\n\n/** La forme canonique a(x - h)^2 + k du polynôme. */\nexport async function findCanonicalForm(…) { … }',
  },
  {
    name: 'fragment',
    in: ['top'],
    summary:
      "Une suite d'étapes de guidage que plusieurs cas partagent : un guidage ou une erreur la déroule par `use`. Écrivez-la après les exercices du fichier.\n\nElle lit les noms de l'exercice qui l'utilise : survolez son nom pour voir lesquels, avec leur type. Seul un fragment qu'un autre fichier utilise, ou qui pose un exercice qui l'utilise, nomme le type de ce qu'il lit, `fragment sidesOfAngle: AngleTriangleData`, et l'éditeur vérifie que chaque exercice qui l'utilise l'a.\n\n**Pourquoi** : un même raisonnement (revenir au théorème, vérifier une primitive en la dérivant) se guide de la même façon partout ; l'écrire une fois garde les explications cohérentes d'un exercice à l'autre.",
    example:
      'fragment checkByDifferentiating\n  say Vérifions ta réponse en la dérivant.\n  ask Derivative { f: attempt, variable }',
  },
  {
    name: 'text',
    in: ['top'],
    summary:
      "Ce que dit le coach dans plusieurs cas, écrit une fois : une erreur ou un guidage le dit par `#nom`, seul sur sa ligne, `tip #markHypotenuse`.\n\nIl peut prendre des valeurs, `text squareHint(side)`, que chaque cas donne, `hint #squareHint(missingSide)` : elles se lisent comme les autres, `$#side^2$`. Il lit aussi les noms de l'exercice qui le dit. Écrivez-le après les exercices du fichier.\n\n**Pourquoi** : un même conseil, dit par plusieurs erreurs, reste le même partout ; et il s'écrit en prose, comme le reste, plutôt qu'en code sous `helpers`.",
    example: 'text squareHint(side)\n  Ta réponse est-elle $#side$, ou $#side^2$ ?',
  },
  {
    name: 'name',
    in: ['step'],
    summary:
      "Le nom permanent de l'exercice, enregistré avec chaque réponse : le chemin de son fichier et son nom, `math/geometry/Pythagoras`.\n\n**Ne le changez jamais**, même si le fichier change de place : une réponse enregistrée sous un autre nom est la réponse à un autre exercice. L'étudiant·e retrouverait la question vide, et ses réponses seraient mises de côté.",
    example: 'name math/geometry/CoordinatePythagoras/AxisLength',
  },
  {
    name: 'skill',
    in: ['step'],
    summary:
      "La compétence que l'exercice travaille, un identifiant du graphe des compétences (`packages/skills`) : chaque réponse compte pour la maîtrise de cette compétence, que l'étudiant·e et l'enseignant·e suivent.\n\nQuand elle dépend des données, une valeur la trouve, écrite comme dans un texte : `skill #technique`, ou `skill #(vertices ? 'geometry/trigonometry/ratios' : 'geometry/pythagoras')`. Un mot seul, sans `#`, est un identifiant.\n\n**Pourquoi** : une compétence est une notion, pas une question ; plusieurs exercices la partagent. Elle ne se découpe que là où un·e étudiant·e peut maîtriser une partie sans l'autre.",
    example: 'skill geometry/distance',
  },
  {
    name: 'data',
    in: ['step', 'top'],
    summary:
      "Les données que la page donne à l'exercice, comme ses props, un champ par ligne en dessous : son nom, puis sa sorte, `A: point`, `f: expr`, `unit: 'degrees' | 'radians'`, `names: string[]`. Un commentaire `/** … */` au-dessus d'un champ le décrit au survol.\n\n`?` le rend facultatif, `figure?: boolean` ; `= valeur` le remplit quand la page l'omet, `decimals: number = 1`, et cette valeur peut lire les autres champs, `figure: boolean = [A, B].every(drawable)`. `variable: variable of f` est la variable de l'expression `f` : celle que la page donne, ou sa seule lettre. `unsaved calculate: jsx` est donné par la page mais pas enregistré.\n\n`require` refuse des données qui n'ont pas de sens, avec un message pour l'enseignant·e, et `complete` les complète par une fonction. Chaque champ se lit ensuite par son nom, dans l'énoncé (`#names`), la correction et le coach. Ce qui se calcule à partir d'elles, comme la réponse attendue, va dans une valeur de l'exercice : `expected = Q.subtract(P).abs()`.\n\nÉcrit hors d'un exercice, `data Triangle` nomme des données que plusieurs exercices partagent : `...Triangle`, en première ligne, les reprend avec leurs vérifications. `data PythagorasData` reprend des données définies ailleurs, et `as triangle` les nomme ensemble, pour les donner d'un coup à une fonction ou à un exercice du guidage : `computeSquare(triangle)`.\n\n**Pourquoi** : elles sont enregistrées avec chaque réponse, pour retrouver la question telle qu'elle a été posée ; les vérifier dès la page évite une question qui n'a pas de sens.",
    example:
      '  data\n    /** Les noms des deux points, comme `AC`. */\n    names: string\n    P: point\n    Q: point\n    require findDiffering(P, Q).length === 1\n      The two points are on a parallel to an axis',
  },
  {
    name: 'require',
    in: ['data', 'inputs'],
    summary:
      "Une condition que les données, ou une réponse, doivent remplir, et en dessous, en retrait, le message lu quand elle ne l'est pas. Sous `data`, l'enseignant·e le lit, et la condition lit les champs une fois remplis ceux que la page omet. Sous `inputs`, l'étudiant·e le lit tant que sa réponse ne la remplit pas : la réponse n'est pas soumise, et ne compte pas comme une erreur ; la condition ne lit que cette réponse, et peut interroger le CAS, `require !attempt.isEqual(0)`.\n\n**Pourquoi** : une page qui donne des données sans sens, comme deux points confondus, est refusée à l'écriture plutôt que de poser une question fausse aux étudiant·es.",
    example:
      'require A.N().every((a, i) => a !== B.N()[i])\n  A and B on a parallel to an axis make no triangle: change a coordinate',
  },
  {
    name: 'complete',
    in: ['data'],
    summary:
      "Une fonction qui complète les données de ce qui en découle, comme les noms des côtés d'un triangle : elle rend les données complétées, ou un message qui les refuse. `complete nameSides` lui donne toutes les données, `complete nameSides(vertices)` ce qu'elle lit.\n\nCe que l'exercice calcule pour sa question, comme la réponse attendue, est plutôt une valeur de l'exercice.",
    example: 'complete completeAngle',
  },
  {
    name: 'default',
    in: ['data'],
    summary:
      "Remplit un champ des données reprises (`...Scaffolding`) quand la page l'omet, à partir des autres champs. Un champ de ces données-ci prend sa valeur sur sa ligne : `figure: boolean = false`.",
    example: 'default figure = [A, B].every(drawable)',
  },
  {
    name: 'inputs',
    in: ['step'],
    summary:
      "Les réponses de l'étudiant·e, une par ligne en dessous, comme les données : son nom, puis sa forme, `attempt: exact` (une valeur exacte, un décimal approché est refusé), `expr` (une expression), `number`, `polynomial`, `[number, number]` (un point à placer)… Chaque forme a son champ, que `[attempt]` place sur la ligne de réponse.\n\n`technique: choice`, avec en dessous une option par ligne, `parts: Une intégration par parties`, fait choisir parmi des boutons ; la clé de l'option choisie est enregistrée. `attempt?: expr` peut rester vide, et `code: string = initialCode` commence avec une valeur tirée des données.\n\n`require`, sous une réponse, refuse une réponse qui n'a pas la forme demandée, avec en dessous le message que lit l'étudiant·e tant qu'elle ne l'a pas : elle n'est pas soumise, et ne compte pas comme une erreur. Il ne lit que cette réponse. Ce que la correction évalue, comme une factorisation incomplète, reste dans `grade`, pour être guidé.\n\nNommez une réponse comme ce que l'étudiant·e a donné, qui peut être faux : `attempt` pour une seule, `attemptX`, `attemptY` pour plusieurs, jamais `length` ou `norm`, qu'on lirait comme la bonne valeur. Un champ propre à l'énoncé, comme un point à faire glisser, s'y relie par `bind=\"attempt\"`.",
    example:
      '  inputs\n    attempt: expr\n    require attempt.isEquation()\n      Écris une égalité, avec le signe =.',
  },
  {
    name: 'prompt',
    in: ['step'],
    summary:
      "L'énoncé, écrit comme un texte : une ligne par proposition, une ligne vide entre deux paragraphes, `$…$` pour une formule, `$$…$$` pour une formule centrée, `#nom` pour une valeur (`#names`, `#P.coordinates()`), `*…*` pour l'italique, `**…**` pour le gras, `` `code` `` pour du code et `[texte](adresse)` pour un lien, comme en Markdown, une balise pour un composant (`<TriangleOf triangle={triangle} />`).\n\n`attempt` écrit la ligne de réponse, et `if` / `else` une partie qui dépend des données. Le compilateur vérifie la typographie (espaces insécables avant `?`, `:`…) et l'écriture inclusive, comme ailleurs sur le site.",
    example:
      'prompt\n  On donne $#names[0] #P.coordinates()$ et $#names[1] #Q.coordinates()$.\n  Calcule la longueur $#names$.\n  attempt $#names =$ [attempt]',
  },
  {
    name: 'attempt',
    in: ['prompt'],
    summary:
      "La ligne de réponse de l'énoncé : du texte et des formules autour des champs, chacun le nom d'une réponse entre crochets, `[attempt]`.\n\nElle sert aussi à la question finale : sans `ask`, le coach rappelle la première réponse telle que cette ligne l'écrit, « Tu avais d'abord trouvé $AB = 5$. D'où venait cette réponse ? ».",
    example: 'attempt $#names =$ [attempt]',
  },
  {
    name: 'grade',
    in: ['step'],
    summary:
      "Si la réponse est juste : une expression qui lit les données, les réponses et les valeurs, vraie ou fausse.\n\nComparez par le calcul formel, `attempt.isEqual(expected)`, qui accepte toute écriture égale ($\\sqrt{25}$ pour $5$), plutôt que le texte. Ce qu'on évalue vraiment, comme une forme factorisée, va ici ; une forme sans laquelle la réponse ne se lit pas (une fraction là où un polynôme est demandé) se refuse dans `inputs`.",
    example: 'grade attempt.isEqual(expected)',
  },
  {
    name: 'options',
    in: ['step'],
    summary:
      "Les options de l'exercice, qu'une page peut changer pour un exercice donné : par exemple une vidéo proposée sous la question (`video`).",
    example: "options { video: 'https://youtube.com/embed/32u4Pr0-XDk' }",
  },
  {
    name: 'migration',
    in: ['step'],
    summary:
      "Comment les réponses enregistrées par la version précédente de l'exercice se lisent dans celle-ci, quand une réponse ou une donnée change de nom ou de sens. Chaque réponse garde sa version, et se migre chaque fois qu'elle est lue.\n\n`migration rename length to attempt, x to attemptX` renomme des réponses ; une fonction fait le reste. Une migration qui change ce qui est juste demande aux enseignant·es de recorriger les réponses.\n\n**Pourquoi** : les réponses des étudiant·es restent lisibles et corrigées de la même façon quand l'exercice évolue.",
    example: 'migration rename length to attempt',
  },
  {
    name: 'then',
    in: ['step'],
    summary:
      "Ce qu'un exercice dérivé (`step T from MultipleChoice`) affiche une fois répondu, écrit comme un énoncé : une explication, une figure complétée.",
    example: 'then\n  Le côté opposé à $#vertex$ est $#side$.',
  },
  {
    name: 'feedback',
    in: ['step'],
    summary:
      "Ce que fait le coach après une réponse fausse, écrit comme ses cas. Dans l'ordre :\n\n1. chaque explication (`explain`) dont le `when` est vrai est dite ;\n2. la première erreur fréquente (`mistake`) dont vient la réponse décide de la suite : la nommer (`tell`), la suggérer (`hint`), ou guider ;\n3. sinon, le premier guidage (`guide`) qui s'applique se déroule, puis la question est posée à nouveau ;\n4. une fois juste, après un guidage, la question finale (`ask`) demande d'où venait la première réponse, puis donne le conseil (`tip`) de l'erreur reconnue.\n\nChaque cas donne des exemples de réponses qui y mènent (`example`) : les tests vérifient qu'elles y mènent et rejouent la conversation, si bien qu'aucun cas n'est écrit pour rien.",
    example:
      'feedback\n  answer { attempt: expected }\n  mistake reversed\n    …\n  guide on-the-axis\n    …',
  },
  {
    name: 'answer',
    in: ['feedback'],
    summary:
      "La bonne réponse, écrite comme les réponses (`{ attempt: … }`), pour les erreurs fréquentes (`mistake`) : sans elles, ne l'écrivez pas.\n\n**Pourquoi** : une erreur fréquente qui donnerait aussi la bonne réponse avec ces données n'en est pas une ici, et la question finale ne la propose pas. Les autres bonnes réponses que les tests vérifient être acceptées sont les `accept`.",
    example: 'answer { attempt: expected }',
  },
  {
    name: 'accept',
    in: ['feedback'],
    summary:
      "Une autre bonne réponse, écrite autrement que la réponse attendue ($\\sqrt{25}$ pour $5$, une constante $K$ plutôt que $C$), avec ses données : les tests vérifient que l'exercice l'accepte.\n\n**Pourquoi** : refuser une réponse juste décourage plus qu'accepter une réponse fausse ; chaque écriture juste qu'on attend des étudiant·es mérite son `accept`.",
    example: "accept { a: '3', b: '4', attempt: '\\sqrt{25}' }",
  },
  {
    name: 'ask',
    in: ['feedback'],
    summary:
      "La question finale : une fois la bonne réponse trouvée après un guidage, le coach demande d'où venait la première réponse, parmi les descriptions (`description`) des erreurs fréquentes, puis donne le conseil (`tip`) de celle que l'étudiant·e reconnaît.\n\nSans `ask`, le compilateur l'écrit à partir de la ligne de réponse : « Tu avais d'abord trouvé $AB = …$. D'où venait cette réponse ? ».\n\n**Pourquoi** : reconnaître soi-même son erreur, après l'avoir corrigée, aide à ne plus la refaire ; elle n'est posée qu'une fois par exercice, pas dans les exercices d'un guidage.",
    example: "ask Tu avais d'abord écrit $#attempt$. D'où venait cette réponse ?",
  },
  {
    name: 'ask',
    in: chains,
    summary:
      "Une étape de guidage : pose un autre exercice, sur les données entre accolades, que l'étudiant·e doit réussir pour continuer. Cet exercice a son propre coach : une erreur y est corrigée à son tour.\n\n`as nom` donne ses réponses et ses valeurs aux étapes suivantes : après `ask Root { expr } as root`, `#root.root` est la racine trouvée.\n\n**Pourquoi** : on décompose la question en étapes plus simples, que l'étudiant·e résout plutôt que de lire la solution.",
    example: 'ask Root { expr: f } as root',
  },
  {
    name: 'exampleData',
    in: ['feedback'],
    summary:
      "Les données des exemples (`example`, `accept`) de ce `feedback` qui n'écrivent que la réponse : chacun n'écrit alors que ce qui le distingue, `example { attempt: '5' }`.\n\nUn exemple qui écrit une donnée les écrit toutes, et ne prend rien de `exampleData` : on lit chaque exemple tel qu'il est, sans deviner ce qu'il complète.",
    example: "exampleData { names: 'AC', P: ['1', '-2'], Q: ['4', '-2'] }",
  },
  {
    name: 'scaffold',
    in: ['feedback'],
    summary:
      "Le guidage des erreurs fréquentes qui n'ont pas d'étapes à elles, quand la plupart mènent au même : vérifier une primitive en la dérivant, par exemple. Il devient celui de chacune, avec ses valeurs, sauf de celles que le coach nomme (`tell`).\n\nUne réponse fausse qu'aucune erreur n'explique va toujours au premier `guide` qui s'applique.",
    example: 'scaffold\n  use checkByDifferentiating',
  },
  {
    name: 'explain',
    in: ['feedback'],
    summary:
      "Une explication, dite après chaque réponse fausse pour laquelle son `when` est vrai, ou après toute réponse fausse sans `when`, avant l'erreur ou le guidage qui suit.\n\nPar exemple, quand une factorisation n'est pas égale à l'expression, montrer son développement, puis guider vers la technique qui convient : l'explication dit ce qui est faux, le guidage comment s'y prendre.",
    example:
      "explain not-equal\n  when !equal\n  say Ta réponse n'est pas égale à $#expr$ : en la développant, on obtient …",
  },
  {
    name: 'correct',
    in: ['feedback'],
    summary:
      "Ce que dit le coach après une réponse juste, quand son `when` est vrai, ou toujours sans `when` : par exemple une figure dessinée avec les valeurs de l'étudiant·e, que seule une réponse juste permet de dessiner.\n\nIl ne lit que les données, les réponses et les valeurs de l'exercice : celles du `feedback` ne se calculent qu'après une réponse fausse.",
    example:
      "correct\n  when figureOfAnswer !== null\n  say D'où vient cette identité : <DrawIdentity figure={figureOfAnswer} />",
  },
  {
    name: 'mistake',
    in: ['feedback'],
    summary:
      "Une erreur fréquente, et ce que fait le coach quand la réponse en vient. Écrivez-les de la plus fréquente à la moins fréquente : la première dont vient la réponse décide.\n\nSelon ce qu'elle donne :\n- `tell` : le coach la nomme aussitôt, puis repose la question. Pour une erreur de forme que l'étudiant·e ne verrait pas seul·e (un arrondi, la calculatrice en radians) : qui arrondit n'y voit rien de faux.\n- `hint` : un indice qui la montre sans la nommer, puis la question à nouveau. Pour une réponse presque juste (la racine oubliée, un signe) ; une deuxième erreur proche mène au guidage.\n- ni l'un ni l'autre : un guidage, ses propres étapes ou le premier `guide` qui s'applique, puis la question à nouveau.\n\nUne erreur guidée donne sa description (`description`) à la question finale, et son conseil (`tip`).\n\n`mistake from distanceMistakes(…)` ajoute des erreurs que plusieurs exercices partagent ; `mistake trig-sign from diagnosis` en fait une d'une fonction qui la reconnaît d'après son nom : elle dit quand l'erreur est possible et quand la réponse en vient, et peut donner des valeurs que ses textes et ses étapes lisent, comme `part`, l'endroit de l'erreur (voyez sa description au survol de son nom).",
    example:
      "mistake reversed\n  description J'ai soustrait dans le mauvais ordre\n  when attempt.isEqual(expected.negate())\n  example { attempt: '-3' }\n  hint <NegativeHint />\n  tip Soustrais toujours la plus petite coordonnée de la plus grande.",
  },
  {
    name: 'guide',
    in: ['feedback'],
    summary:
      "Un guidage : une suite d'étapes (`say`, `ask`, `use`…) après une réponse fausse qu'aucune erreur fréquente n'explique, puis la question posée à nouveau.\n\nLe premier dont le `when` est vrai s'applique ; mettez en dernier un guidage sans `when`, qui s'applique toujours.\n\n**Pourquoi** : une aide va là où est l'erreur, et demande ce que l'étudiant·e a manqué, pas ce qui précède ; elle ne descend à une partie qu'après une erreur sur cette partie.",
    example:
      "guide on-the-axis\n  example { attempt: '4' }\n  say Sur #axis.name, $#names[0]$ est en $#coordinateP$ et $#names[1]$ en $#coordinateQ$.",
  },
  {
    name: 'if',
    in: ['grade'],
    summary:
      'Une correction qui dépend des données ou de la réponse : sous `if condition`, le verdict quand elle tient ; `else if` et `else` donnent les autres, et `else` finit, car une correction décide de toute réponse.\n\n**Pourquoi** : une suite de cas se lit ligne à ligne, là où des `? :` imbriqués demandent de compter les parenthèses.',
    example:
      'grade\n  if exact\n    attempt.isExact() && attempt.isEqual(expected)\n  else\n    attempt.isRoundingOf(expected, decimals)',
  },
  {
    name: 'else',
    in: ['grade'],
    summary:
      'Le verdict quand les conditions des `if` au-dessus ne tiennent pas : `else if condition` en pose une autre, `else` seul finit la correction.',
    example:
      'grade\n  if exact\n    attempt.isEqual(expected)\n  else\n    attempt.isRoundingOf(expected, decimals)',
  },
  {
    name: 'if',
    in: choosing,
    summary:
      "Les lignes écrites en dessous, seulement si la condition est vraie ; `else if` et `else` donnent les autres. Pour un énoncé ou un texte qui dépend des données : des sommets nommés ou non, une valeur exacte ou arrondie.\n\nDans chaque branche, l'éditeur sait ce que la condition a vérifié : sous `if vertices`, `#vertices` existe.",
    example:
      "tell\n  if exact\n    Il faut sa valeur exacte.\n  else\n    Il faut l'arrondir #describeRounding(decimals).",
  },
  {
    name: 'else',
    in: choosing,
    summary:
      "Après les lignes d'un `if` : `else if condition` en choisit d'autres si la sienne est vraie, `else` celles qui restent.",
    example: 'if A\n  On donne les points $A$ et $B$.\nelse\n  On donne le vecteur $\\vec v$.',
  },
  {
    name: 'possible if',
    in: ['mistake'],
    summary:
      "Si l'erreur peut se produire avec ces données, qu'elle lit seules : sinon, le coach ne la cherche pas, et la question finale ne la propose pas.\n\nPar exemple, additionner les coordonnées de deux points n'est possible que si l'exercice donne des points.",
    example: 'possible if byPoints',
  },
  {
    name: 'when',
    in: ['mistake', 'explain', 'guide', 'correct'],
    summary:
      "Quand le cas s'applique : une expression vraie ou fausse des données, des réponses et des valeurs ; plusieurs `when` doivent tous être vrais. Un calcul qui demande du temps, `attempt.isEqual(expected)`, s'y attend seul, sans `await`.\n\nLe `when` d'une erreur ne lit que les données, les réponses et les valeurs calculées avant la réponse : il est aussi essayé sur la bonne réponse, pour écarter une erreur qui la donnerait.\n\nDans un guidage, `when nom = …` calcule une valeur, et le cas ne s'applique que si elle existe (ni `null` ni `false`) ; ses étapes la lisent.\n\nDans un exercice Python, le `when` d'une erreur lit le code de l'étudiant·e : `when code calls np.arange`, `when code doesn't use for`, `when code matches /range\\(len/`, sans ses commentaires ni ses textes.",
    example: 'when attempt.isEqual(expected.negate())',
  },
  {
    name: 'example',
    in: ['mistake', 'explain', 'guide'],
    summary:
      "Une réponse, avec ses données, qui doit mener à ce cas, telle que l'étudiant·e la tape. Les tests vérifient qu'elle y mène, puis rejouent la conversation sur la page.\n\nLe LaTeX s'y écrit comme dans une page, une barre oblique inverse par commande : `'\\frac{1}{2}'`. Avec `exampleData`, un exemple n'écrit que la réponse.\n\n**Pourquoi** : chaque cas a au moins une réponse réelle qui y mène ; un cas qu'une autre condition masquerait est signalé.",
    example: "example { names: 'AC', P: ['1', '-2'], Q: ['4', '-2'], attempt: '-3' }",
  },
  {
    name: 'tell',
    in: ['mistake'],
    summary:
      "Ce que dit le coach : il nomme l'erreur aussitôt, puis pose la question à nouveau, sans guidage ni question finale.\n\nPour une erreur que l'étudiant·e ne verrait pas seul·e, souvent de forme : un arrondi trop tôt, une valeur approchée au lieu de la valeur exacte, la calculatrice dans l'autre unité.",
    example: 'tell Ta réponse est en #otherUnit : vérifie le mode de ta calculatrice.',
  },
  {
    name: 'tell again',
    in: ['mistake'],
    summary:
      "Ce que dit le coach si la même erreur revient juste après `tell` : plus concret, puisque `tell` n'a pas suffi, par exemple la touche à utiliser.",
    example:
      'tell again Ta calculatrice est toujours en #otherUnit : passe-la en mode DEG, puis calcule à nouveau.',
  },
  {
    name: 'again',
    in: ['guide', 'each', 'fragment'],
    summary:
      "Une étape de guidage : pose la question de l'exercice à nouveau, sur d'autres données, avant de continuer ; par exemple, factoriser d'abord le facteur qui peut encore l'être.\n\nCe n'est pas la question posée à nouveau à la fin du guidage, que le compilateur écrit seul.",
    example: 'again { expr: reducible, variable }',
  },
  {
    name: 'hint',
    in: ['mistake'],
    summary:
      "Un indice qui montre l'erreur sans la nommer, puis la question à nouveau : « Une longueur peut-elle être négative ? ».\n\nPour une réponse presque juste. Si une erreur proche suit aussitôt, l'indice n'a pas suffi : le guidage prend le relais.\n\n**Pourquoi** : l'étudiant·e qui trouve seul·e son erreur la retient mieux que celle ou celui à qui on la dit.",
    example: 'hint <NegativeHint />',
  },
  {
    name: 'description',
    in: ['mistake'],
    summary:
      "L'erreur décrite comme l'étudiant·e la dirait, à la première personne : « J'ai oublié la racine carrée ». La question finale la propose parmi les descriptions des autres erreurs.\n\nUne erreur décrite mais sans `hint` mène directement au guidage.",
    example: "description J'ai soustrait dans le mauvais ordre",
  },
  {
    name: 'tip',
    in: ['mistake'],
    summary:
      "Le conseil que donne le coach quand l'étudiant·e reconnaît cette erreur dans la question finale : une façon de faire qui l'évite la prochaine fois, plutôt que la correction répétée.\n\nPar exemple, regarder le triangle plutôt que la formule, ou compter les carreaux sur la figure.",
    example: 'tip Soustrais toujours la plus petite coordonnée de la plus grande.',
  },
  {
    name: 'say',
    in: ['explain', 'correct'],
    summary:
      'Ce que dit le coach, écrit comme un texte : formules `$…$`, valeurs `#nom`, composants.',
    example: "say Ta réponse n'est pas égale à $#expr$.",
  },
  {
    name: 'say',
    in: chains,
    summary:
      "Une étape de guidage : le coach dit ce texte. Gardez-le court, et laissez l'étudiant·e faire : une question (`ask`) vaut mieux qu'une explication.",
    example: 'say Sur #axis.name, $#names[0]$ est en $#coordinateP$.',
  },
  {
    name: 'show',
    in: chains,
    summary:
      "Une étape de guidage : affiche ce qui n'est ni le coach ni un exercice, comme une figure à manipuler.",
    example: 'show <AxesFigure points={[P, Q]} />',
  },
  {
    name: 'use',
    in: chains,
    summary:
      "Une étape de guidage : déroule une suite d'étapes partagée par plusieurs exercices (`fragment`), puis continue.",
    example: 'use backToTheorem',
  },
  {
    name: 'each',
    in: chains,
    summary:
      "Une étape de guidage : déroule les étapes écrites en dessous pour chaque élément de la liste, sous le nom donné, puis continue. Par exemple, une primitive pour chaque terme d'une somme.",
    example: 'each term in terms\n  ask Antiderivative { expr: term, variable }',
  },
  {
    name: 'if',
    in: chains,
    summary:
      "Une étape de guidage : les étapes écrites en dessous, seulement si la condition est vraie, puis le guidage continue ; `else if` et `else` donnent les autres. Plusieurs conditions se joignent par `&&`.\n\n`if nom = …` calcule une valeur, et ne s'applique que si elle existe (ni `null` ni `false`) ; `if nom` vérifie qu'une donnée existe. Les étapes en dessous la lisent.\n\nPar exemple, faire écrire le théorème quand les côtés ont des noms, ou le faire choisir sinon.",
    example:
      'if vertices === undefined && names\n  ask PythagorasEquation { a, b, c, names, rotation }\nelse\n  ask PythagorasTheorem sameTriangle(triangle)',
  },
  {
    name: 'else',
    in: chains,
    summary:
      "Après les étapes d'un `if` : `else if condition` en donne d'autres si la sienne est vraie, `else` celles qui restent ; puis le guidage continue.",
    example:
      'if inside = findWrongInside(expr, attempt, variable)\n  ask LinearInside { f: formula(inside), variable }\nelse\n  use checkByDifferentiating',
  },
  {
    name: 'move',
    in: chains,
    summary:
      "`move on` termine le guidage par la suite de la page, plutôt que par la question posée à nouveau, et sans question finale.\n\nPour une correction que l'étudiant·e n'a qu'à lire, comme un choix corrigé : la reposer n'apprendrait rien.",
    example: 'move on',
  },
  {
    name: 'exercise',
    in: ['top'],
    summary:
      "Un exercice qui n'apparaît qu'une fois, avec ses données écrites ici : un exercice Python (`exercise Knapsack from PythonCode`), son énoncé, ses vérifications et la solution modèle. Une page l'utilise comme un composant sans props, `<Knapsack />`, importé de ce fichier `.step`.\n\nSes clauses sont les props de l'exercice de base : `id`, `skill`, `prompt`, `initialCode`, puis `reference` et les `check`, les `mistake` lus dans le code et `solution`.\n\n**Pourquoi** : un exercice posé une seule fois n'a pas besoin de données à part ; l'écrire ici, sous la forme qu'un·e enseignant·e relit, garde l'énoncé, ce qui est vérifié et les erreurs reconnues côte à côte. Ses réponses sont enregistrées comme celles de l'exercice de base, sous son `id`.",
    example:
      'exercise MinCoins from PythonCode\n  skill algorithms/dynamic-programming/recurrence\n  prompt\n    Write `min_coins(coins, amount)`.\n  reference\n    def min_coins(coins, amount): …\n  check The example\n    min_coins([1, 3, 4], 6)',
  },
  {
    name: 'id',
    in: ['exercise'],
    summary:
      "L'identifiant de l'exercice dans sa page, enregistré avec chaque réponse : il retrouve la réponse de l'étudiant·e quand la page se recharge, et sert d'ancre (`#knapsack`).\n\n**Ne le changez jamais** une fois l'exercice publié : les réponses déjà données seraient perdues pour l'étudiant·e.",
    example: 'id dp-fib-calls',
  },
  {
    name: 'skill',
    in: ['exercise'],
    summary:
      "La compétence que l'exercice travaille, un identifiant du graphe des compétences (`packages/skills`) : chaque réponse compte pour la maîtrise de cette compétence.\n\n**Pourquoi** : une compétence est une notion, pas une question ; plusieurs exercices la partagent.",
    example: 'skill algorithms/dynamic-programming/memoization',
  },
  {
    name: 'prompt',
    in: ['exercise'],
    summary:
      "L'énoncé, écrit comme un texte : une ligne par proposition, une ligne vide entre deux paragraphes, `*…*` pour l'italique, `**…**` pour le gras, `` `code` `` pour du code, `[texte](adresse)` pour un lien, comme en Markdown, `$…$` pour une formule, `#nom` pour une valeur de la page, une balise pour un composant (`<SmallWeb />`).\n\nLe compilateur vérifie la typographie française (espaces insécables avant `?`, `:`…) et l'écriture inclusive, sauf dans un cours en anglais (`lang=\"en\"` dans son `_layout.tsx`).",
    example:
      'prompt\n  Write `knapsack(weights, values, capacity)`.\n\n  **Example**: `knapsack([1, 3], [1, 4], 3)` is 4.',
  },
  {
    name: 'math',
    in: ['exercise'],
    summary:
      "Ajoute NumPy et les nombres duaux au Python de l'exercice, et affiche les graphiques de Matplotlib.",
    example: 'math',
  },
  {
    name: 'mode',
    in: ['exercise', 'step'],
    summary:
      "Quand le code de l'étudiant·e s'exécute : à chaque modification par défaut, ou `'manual'`, seulement quand il ou elle clique sur Exécuter, pour un programme long à tourner (une optimisation, une boucle de milliers de pas).",
    example: "mode 'manual'",
  },
  {
    name: 'layout',
    in: ['exercise'],
    summary:
      "`'side'` place le graphique et la console à droite de l'éditeur, comme dans un bac à sable.",
    example: "layout 'side'",
  },
  {
    name: 'explainErrors',
    in: ['exercise'],
    summary:
      "`false` n'affiche que le message d'erreur de Python, sans l'explication du coach : quand l'exercice porte justement sur la lecture d'une erreur.",
    example: 'explainErrors false',
  },
  {
    name: 'initialCode',
    in: ['exercise', 'step'],
    summary:
      "Le code que l'éditeur affiche au départ, en Python, en dessous. Il s'exécute dès qu'il apparaît : mettez `pass` dans une fonction encore vide.\n\n`#{expression}` y insère une valeur de la page, `#{n}` ; `\\#{` écrit le signe tel quel.",
    example: 'initialCode\n  def fib(n):\n      pass',
  },
  {
    name: 'reference',
    in: ['exercise', 'step', 'check'],
    summary:
      "Une solution juste, en Python, en dessous, à laquelle les `check` comparent le programme de l'étudiant·e : chaque appel écrit dans un `check` est fait aux deux fonctions, et les résultats doivent être égaux.\n\nÉcrit au niveau de l'exercice, il sert à tous ses `check` ; écrit dans un `check`, à lui seul.\n\n**Pourquoi** : comparer à une solution évite d'écrire à la main la valeur attendue de chaque appel, et l'étudiant·e voit, pour un appel qui échoue, ce que son programme donne et ce qui était attendu. La référence n'est jamais montrée.",
    example: 'reference\n  def fib(n):\n      return 1 if n < 2 else fib(n - 1) + fib(n - 2)',
  },
  {
    name: 'checker',
    in: ['exercise', 'step', 'check'],
    summary:
      "Une fonction Python, `check(f, *arguments)`, qui juge un appel quand plusieurs réponses sont justes (un ordre topologique, un chemin parmi d'autres) : elle appelle la fonction de l'étudiant·e et renvoie un message qui explique ce qui ne va pas, ou rien si c'est juste.\n\nComme `reference`, elle sert à tous les `check` de l'exercice, ou au seul `check` où elle est écrite.",
    example:
      'checker\n  def check(knapsack_items, weights, values, capacity):\n      …\n      if weight > capacity:\n          return f"the items weigh {weight}, more than {capacity}"',
  },
  {
    name: 'given',
    in: ['exercise', 'step', 'check'],
    summary:
      "Du code Python, en dessous, exécuté avant la référence, comme le programme de l'étudiant·e l'exécute avant sa réponse : les imports et les variables que l'énoncé donne (`import numpy as np`, `x = 1`).",
    example: 'given\n  import numpy as np\n  f = lambda x: np.sin(x)',
  },
  {
    name: 'check',
    in: ['exercise', 'step', 'each', 'if', 'else'],
    summary:
      "Une vérification, que l'étudiant·e voit dans la liste, avec son texte, cochée ou non. En dessous, ce qu'elle vérifie :\n\n- des appels de la fonction écrite, un par ligne, en Python, `knapsack([1, 3], [1, 4], 3)`, comparés à la `reference` (ou jugés par le `checker`) ; `prim with NETWORK` l'appelle avec une valeur de la page ;\n- `f(2) returns 4`, `f(0) raises ValueError`, `x equals np.pi` ;\n- `shows 21` ou `prints 21`, ce que le programme affiche ;\n- `output equals …` (ou `result of f(2) equals …`) : la dernière valeur calculée, comparée à celle d'un code Python écrit sur la ligne ou en dessous ;\n- `plots np.sin(x) on [0, 2 * np.pi]`, `axes named` ;\n- `f exists` ;\n- `code calls np.arange`, `code doesn't use for` : ce que le code contient, sans ses commentaires ni ses textes.\n\n`within 1e-9` accepte une erreur d'arrondi, et `mistake …` reconnaît une réponse fausse fréquente.\n\n**Pourquoi** : une vérification par idée (le cas simple, les cas limites, la rapidité) dit à l'étudiant·e ce qui marche déjà et ce qui reste à corriger.",
    example:
      'check The example\n  knapsack([1, 3, 4, 5], [1, 4, 5, 7], 7)\ncheck The number of calls\n  shows 21891',
  },
  {
    name: 'within',
    in: ['check'],
    summary:
      "L'erreur acceptée sur un nombre : `within 1e-9` accepte un résultat à $10^{-9}$ près.\n\n**Pourquoi** : un calcul en virgule flottante juste ne donne pas toujours exactement la valeur attendue, `0.1 + 0.2` par exemple.",
    example: 'within 1e-9',
  },
  {
    name: 'points',
    in: ['check'],
    summary: 'Le nombre de points où une courbe tracée (`plots …`) est comparée à celle attendue.',
    example: 'points 50',
  },
  {
    name: 'mistake',
    in: ['check'],
    summary:
      "Une réponse fausse fréquente et ce que le coach dit quand le programme la donne : le texte sur la ligne, la valeur fausse en dessous, écrite comme la bonne (en Python pour `equals` et les appels comparés à la référence, en TypeScript pour `returns` et `shows`).\n\n`mistake from orderMistake(100)` prend celles qu'une fonction de la page donne.\n\nLa plus fréquente d'abord : la première reconnue est celle que l'étudiant·e lit.\n\n**Pourquoi** : « le résultat est faux » n'aide pas ; nommer l'erreur (l'intervalle ouvert, le nombre d'intervalles au lieu du nombre de points) dit où regarder.",
    example: 'mistake You print fib(7), not fib(8).\n  13',
  },
  {
    name: 'mistake',
    in: ['exercise', 'step', 'each', 'if', 'else'],
    summary:
      "Une erreur lue dans le code de l'étudiant·e, et ce que le coach en dit : le texte sur la ligne, et en dessous `when` suivi de ce que le code contient, `when code calls np.arange`, `when code doesn't use for`, ou d'une condition en TypeScript.\n\n`mistake from dualMistakes` prend celles qu'une fonction partagée donne.\n\n**Pourquoi** : certaines erreurs se voient avant même de lancer le programme (une fonction interdite, une boucle oubliée) ; le dire tôt évite de chercher dans les résultats.",
    example:
      'mistake `np.arange` stops before its end: `np.linspace` includes it.\n  when code calls np.arange',
  },
  {
    name: 'solution',
    in: ['exercise'],
    summary:
      "Une réponse juste, en Python, en dessous, écrite comme un·e étudiant·e l'écrirait : `bun run test:solutions` la donne à l'exercice et échoue si une vérification la refuse. Elle n'est ni enregistrée ni envoyée au navigateur.\n\n**Pourquoi** : elle prouve que l'exercice est faisable tel qu'il est posé, et que ses vérifications acceptent une réponse juste qui n'est pas la référence.",
    example: 'solution\n  def fib(n):\n      return 1 if n < 2 else fib(n - 1) + fib(n - 2)',
  },
  {
    name: 'if',
    in: ['exercise', 'step', 'check'],
    summary:
      'Les vérifications, les erreurs ou les lignes écrites en dessous, seulement si la condition, en TypeScript, est vraie ; `else if` et `else` donnent les autres. Pour un exercice dont les vérifications dépendent de ses données : une méthode ou une autre, une moyenne demandée ou non.',
    example: "if method === 'newton'\n  check The minimum\n    …\nelse\n  check …",
  },
  {
    name: 'else',
    in: ['exercise', 'step', 'check'],
    summary:
      'Les lignes écrites en dessous, quand la condition du `if` qui précède est fausse ; `else if` en pose une autre.',
    example: 'if average\n  mistake …\nelse\n  mistake …',
  },
  {
    name: 'each',
    in: ['exercise', 'step', 'check'],
    summary:
      "Les vérifications ou les erreurs écrites en dessous, une fois pour chaque élément d'une liste, sous le nom donné : `each n in range(-5, 6)`, ou `each [variable, value] in Object.entries(vars)` pour des paires.",
    example: 'each other in listOtherMethods(method)\n  mistake You used the #other method.\n    …',
  },
]

/**
 * The block whose keywords a line may start with, from the blocks it is written in:
 * in a chain's `if` or `else`, the steps of the chain, and elsewhere, the lines that `if` chooses.
 */
function resolveParent(parents: string[]) {
  const block = parents.findLast((parent) => parent !== 'if' && parent !== 'else')!
  return chains.includes(block) ? block : parents.at(-1)!
}

/** The block a line is written in: its parent's keyword, or `top`. */
function findParents(
  lines: Line[],
  offset: number,
  parents: string[] = ['top'],
): [Line, string] | undefined {
  for (const line of lines) {
    const end = line.children.length > 0 ? findLastEnd(line) : line.end
    if (offset < line.start || offset > end) continue
    if (offset <= line.end) return [line, resolveParent(parents)]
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
  const helpers = findHelpers(source)
  if (helpers && offset >= helpers.start) return undefined
  const found = findParents(parseLines(source.slice(0, helpers?.start)), offset)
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
  const helpers = findHelpers(source)
  // Below `helpers`, TypeScript completes the code.
  if (helpers && lineStart >= helpers.start) return []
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
  const parent = resolveParent(parents)
  const seen = new Set<string>()
  return keywords.filter((k) => k.in.includes(parent) && !seen.has(k.name) && seen.add(k.name))
}

/** The texts a `.step` file shares, `text squareHint(side)`, with what they say and the doc comment above them. */
export function listTexts(source: string) {
  const helpers = findHelpers(source)
  const body = source.slice(0, helpers?.start)
  return parseLines(body)
    .filter((line) => line.keyword === 'text')
    .map((line) => {
      const [, name = '', params] = /^(\w+)(?:\(([^)]*)\))?/.exec(line.rest) ?? []
      const comment = /\/\*\*([\s\S]*?)\*\/\s*$/.exec(body.slice(0, line.start))?.[1]
      const last = line.children.at(-1)
      return {
        name,
        signature: params === undefined ? name : `${name}(${params})`,
        doc: comment?.replace(/^\s*\* ?/gm, '').trim(),
        said: last
          ? source.slice(line.children[0]!.start, findLastEnd(last)).replace(/^[ \t]+/gm, '')
          : '',
      }
    })
}

/** What the shared text named at `offset`, `#markHypotenuse`, says, or `undefined` elsewhere. */
export function describeText(source: string, offset: number) {
  const at = source.lastIndexOf('#', offset)
  const name = /^#(\w+)/.exec(source.slice(at))?.[1]
  if (at < 0 || !name || offset > at + name.length) return undefined
  const text = listTexts(source).find((t) => t.name === name)
  if (!text) return undefined
  return {
    start: at,
    end: at + 1 + name.length,
    text: `${text.doc ? `${text.doc}\n\n` : ''}\`\`\`step\ntext ${text.signature}\n${text.said.replace(/^/gm, '  ')}\n\`\`\``,
  }
}
