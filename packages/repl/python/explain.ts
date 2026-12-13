/**
 * What a student is told about a Python error: the line it happened on, if any,
 * and a short explanation in French, with what to try, where code is written between backticks.
 */
export type ErrorExplanation = { line?: number; text: string }

const TYPES: Record<string, string> = {
  int: 'un nombre entier (`int`)',
  float: 'un nombre décimal (`float`)',
  complex: 'un nombre complexe (`complex`)',
  str: 'un texte (`str`)',
  list: 'une liste (`list`)',
  tuple: 'un tuple (`tuple`)',
  dict: 'un dictionnaire (`dict`)',
  set: 'un ensemble (`set`)',
  bool: 'un booléen (`bool`)',
  range: 'un `range`',
  function: 'une fonction',
  builtin_function_or_method: 'une fonction',
  method: 'une méthode',
  NoneType: '`None`',
  module: 'un module',
}

const type = (name: string) => TYPES[name] ?? `une valeur de type \`${name}\``
/** `de` and the type, elided before `un` and `une`. */
const ofType = (name: string) =>
  type(name).startsWith('u') ? `d’${type(name)}` : `de ${type(name)}`

const NONE =
  ' Une valeur vaut `None` : c’est souvent le résultat d’une fonction sans `return`,' +
  ' ou d’une méthode comme `.append(…)` ou `.sort()`, qui modifie la liste et ne renvoie rien.'

const INPUT =
  ' Si la valeur vient de `input()`, c’est toujours un texte : convertis-la avec `int(…)` ou `float(…)`.'

/** What a type gets as a hint: why a value may have it without the student knowing. */
const hint = (...types: string[]) =>
  (types.includes('NoneType') ? NONE : '') + (types.includes('str') ? INPUT : '')

const suggestion = (message: string) => {
  const name = /Did you mean: '(.+?)'\?$/.exec(message)?.[1]
  return name ? ` Voulais-tu écrire \`${name}\` ?` : ''
}

const CLOSING: Record<string, string> = { '(': ')', '[': ']', '{': '}' }

/** The import that defines a module's usual name in a lesson. */
const IMPORTS: Record<string, string> = {
  math: 'import math',
  random: 'import random',
  statistics: 'import statistics',
  time: 'import time',
  numpy: 'import numpy as np',
  np: 'import numpy as np',
  plt: 'import matplotlib.pyplot as plt',
  matplotlib: 'import matplotlib.pyplot as plt',
  sympy: 'import sympy as sp',
  sp: 'import sympy as sp',
  pd: 'import pandas as pd',
  pandas: 'import pandas as pd',
}

/**
 * The names `math` and `random` define, which students write without their module:
 * all of them, from Python 3.13, but for `pow`, a built-in, and `random`, the module's name.
 */
const FROM_MATH =
  `acos acosh asin asinh atan atan2 atanh cbrt ceil comb copysign cos cosh degrees dist e erf
  erfc exp exp2 expm1 fabs factorial floor fma fmod frexp fsum gamma gcd hypot inf isclose isfinite isinf isnan
  isqrt lcm ldexp lgamma log log10 log1p log2 modf nan nextafter perm pi prod radians remainder sin sinh sqrt
  sumprod tan tanh tau trunc ulp`.split(/\s+/)
const FROM_RANDOM =
  `betavariate binomialvariate choice choices expovariate gammavariate gauss getrandbits
  lognormvariate normalvariate paretovariate randbytes randint randrange sample seed shuffle triangular uniform
  vonmisesvariate weibullvariate`.split(/\s+/)

/**
 * The explanations, tried in order on the error's last line, `Type: message`:
 * the first whose pattern matches gives the text.
 */
const RULES: [RegExp, (match: RegExpExecArray) => string][] = [
  // Syntax
  [
    /^SyntaxError: '(.)' was never closed/,
    ([, open = '(']) =>
      `Le \`${open}\` ouvert ici n’est jamais fermé : ajoute \`${CLOSING[open] ?? ')'}\` là où l’expression se termine.`,
  ],
  [
    /^SyntaxError: unmatched '(.)'/,
    ([, close]) =>
      `Ce \`${close}\` ferme quelque chose qui n’a pas été ouvert : il y en a un de trop, ou il manque celui qui l’ouvre.`,
  ],
  [
    /^SyntaxError: closing parenthesis '(.)' does not match opening parenthesis '(.)'/,
    ([, close, open = '(']) =>
      `Ce \`${close}\` ferme un \`${open}\`, qui se ferme avec \`${CLOSING[open] ?? ')'}\`.`,
  ],
  [
    /^SyntaxError: expected ':'/,
    () =>
      'Il manque `:` à la fin de la ligne : une ligne qui commence par `if`, `elif`, `else`, `for`, `while` ou `def` se termine par deux-points.',
  ],
  [
    /^SyntaxError: unterminated (triple-quoted )?string literal/,
    () =>
      'Un texte commence par un guillemet qui n’est jamais refermé : termine-le par le même guillemet, `"` ou `\'`.',
  ],
  [
    /^SyntaxError: Missing parentheses in call to '(.+?)'/,
    ([, name]) => `\`${name}\` s’écrit avec des parenthèses : \`${name}(…)\`.`,
  ],
  [
    /^SyntaxError: .*Maybe you meant '==' .*instead of '='/,
    () => 'Pour comparer deux valeurs, écris `==` : un seul `=` donne une valeur à une variable.',
  ],
  [
    /^SyntaxError: cannot assign to/,
    () =>
      'À gauche d’un `=`, il faut le nom de la variable qui reçoit la valeur : pour comparer, écris `==`.',
  ],
  [
    /^SyntaxError: '(return|yield)' outside function/,
    ([, word]) =>
      `\`${word}\` ne s’écrit que dans une fonction, décalé sous sa ligne \`def\` : vérifie le décalage de la ligne.`,
  ],
  [
    /^SyntaxError: '(break|continue)' (not properly in|outside) loop/,
    ([, word]) =>
      `\`${word}\` ne s’écrit que dans une boucle \`for\` ou \`while\`, décalé sous elle.`,
  ],
  [
    /^SyntaxError: invalid character '(.)'/,
    ([, char]) =>
      `Le caractère \`${char}\` n’existe pas en Python : les guillemets s’écrivent \`"\` ou \`'\`, la multiplication \`*\`, la puissance \`**\`.`,
  ],
  [
    /^SyntaxError: invalid decimal literal/,
    () =>
      'Un nombre est collé à un nom, comme dans `2x` : écris la multiplication, `2 * x`. Un nom de variable ne commence pas par un chiffre.',
  ],
  [
    /^SyntaxError: invalid syntax\. Perhaps you forgot a comma\?/,
    () =>
      'Il manque sans doute une virgule entre deux éléments, ou un opérateur entre deux valeurs.',
  ],
  [
    /^SyntaxError: invalid syntax/,
    () =>
      'Python ne comprend pas cette ligne, à l’endroit marqué par `^`. Regarde aussi la ligne d’avant : il manque souvent une parenthèse, un `:` ou un opérateur.',
  ],
  // Indentation
  [
    /^IndentationError: expected an indented block after '(\w+)' statement on line (\d+)/,
    ([, word, line]) =>
      `Les lignes qui suivent le \`${word}\` de la ligne ${line} forment son bloc : décale-les vers la droite, de 4 espaces.`,
  ],
  [
    /^IndentationError: expected an indented block after function definition on line (\d+)/,
    ([, line]) =>
      `Le corps de la fonction définie à la ligne ${line} est décalé vers la droite, de 4 espaces. S’il est encore vide, écris \`pass\`.`,
  ],
  [
    /^IndentationError: unexpected indent/,
    () =>
      'Cette ligne est décalée vers la droite, alors qu’elle n’est dans aucun bloc nouveau : aligne-la sur la ligne du dessus.',
  ],
  [
    /^IndentationError: unindent does not match any outer indentation level/,
    () =>
      'Le décalage de cette ligne ne correspond à aucune des lignes du dessus : aligne-la exactement sur le bloc dont elle fait partie.',
  ],
  [
    /^TabError/,
    () =>
      'Ce bloc mélange espaces et tabulations pour décaler ses lignes : décale-les toutes de la même façon, avec 4 espaces.',
  ],
  // Names
  [
    new RegExp(`^NameError: name '(${Object.keys(IMPORTS).join('|')})' is not defined`),
    ([, name = '']) =>
      `\`${name}\` n’est pas encore importé\u00a0: ajoute \`${IMPORTS[name]}\` en haut du programme.`,
  ],
  [
    new RegExp(`^NameError: name '(${[...FROM_MATH, ...FROM_RANDOM].join('|')})' is not defined`),
    ([, name = '']) => {
      const module = FROM_RANDOM.includes(name) ? 'random' : 'math'
      return `\`${name}\` vient du module \`${module}\`\u00a0: ajoute \`import ${module}\` en haut du programme et écris \`${module}.${name}\`, ou ajoute \`from ${module} import ${name}\`.`
    },
  ],
  [
    /^NameError: name '(.+?)' is not defined/,
    (match) =>
      `Python ne connaît pas \`${match[1]}\` : donne-lui une valeur avant de l’utiliser, ou vérifie l’orthographe de son nom, majuscules comprises. Si c’est un texte, mets-le entre guillemets.` +
      suggestion(match.input),
  ],
  [
    /^UnboundLocalError: cannot access local variable '(.+?)'/,
    ([, name]) =>
      `Dans la fonction, \`${name}\` reçoit une valeur plus bas : c’est donc une variable de la fonction, qui n’a pas encore de valeur ici. Si elle vient de l’extérieur, donne-la en paramètre à la fonction et renvoie le nouveau résultat avec \`return\`.`,
  ],
  // Types
  [
    /^TypeError: can only concatenate str \(not "(.+?)"\) to str/,
    ([, other = '']) =>
      `\`+\` ne colle pas un texte et ${type(other)} : convertis le nombre en texte avec \`str(…)\`, ou affiche les deux avec \`print(a, b)\`.`,
  ],
  [
    /^TypeError: can only concatenate list \(not "(.+?)"\) to list/,
    ([, other = '']) =>
      `\`+\` met deux listes bout à bout, pas une liste et ${type(other)} : pour ajouter un élément, écris \`liste.append(x)\`.` +
      hint(other),
  ],
  [
    /^TypeError: unsupported operand type\(s\) for (.+?): '(.+?)' and '(.+?)'/,
    ([, op, a = '', b = '']) =>
      `\`${op}\` ne s’applique pas à ${type(a)} et ${type(b)}.` + hint(a, b),
  ],
  [
    /^TypeError: bad operand type for unary (.+?): '(.+?)'/,
    ([, op, a = '']) => `\`${op}\` ne s’applique pas à ${type(a)}.` + hint(a),
  ],
  [
    /^TypeError: '(.+?)' not supported between instances of '(.+?)' and '(.+?)'/,
    ([, op, a = '', b = '']) => `\`${op}\` ne compare pas ${type(a)} et ${type(b)}.` + hint(a, b),
  ],
  [
    /^TypeError: object of type '(.+?)' has no len\(\)/,
    ([, a = '']) =>
      `\`len\` donne la longueur d’une liste ou d’un texte, pas ${ofType(a)}.` + hint(a),
  ],
  [
    /^TypeError: (\w+)\(\) missing (\d+) required positional arguments?: (.+)/,
    ([, f, n, names = '']) =>
      `La fonction \`${f}\` attend encore ${n === '1' ? 'une valeur' : `${n} valeurs`}, pour ${names.replaceAll("'", '`').replace(' and ', ' et ')} : donne-${n === '1' ? 'la' : 'les'} entre les parenthèses de l’appel.`,
  ],
  [
    /^TypeError: (\w+)\(\) takes (\d+) positional arguments? but (\d+) (?:was|were) given/,
    ([, f, expected, given]) =>
      `La fonction \`${f}\` attend ${expected} valeur${expected === '1' ? '' : 's'}, mais l’appel en donne ${given}.`,
  ],
  [
    /^TypeError: (\w+)\(\) got an unexpected keyword argument '(.+?)'/,
    ([, f, name]) => `La fonction \`${f}\` n’a pas de paramètre nommé \`${name}\`.`,
  ],
  [
    /^TypeError: '(.+?)' object is not callable/,
    ([, a = '']) =>
      `Des parenthèses après ${type(a)} l’appellent comme une fonction. Il manque peut-être \`*\` pour multiplier, comme dans \`2(x + 1)\`, ou une variable a pris le nom d’une fonction, comme \`max = …\`.`,
  ],
  [
    /^TypeError: '(.+?)' object is not subscriptable/,
    ([, a = '']) =>
      `Les crochets \`[…]\` lisent un élément d’une liste, d’un texte ou d’un dictionnaire, pas ${ofType(a)}.` +
      hint(a),
  ],
  [
    /^TypeError: '(.+?)' object is not iterable/,
    ([, a = '']) =>
      `\`for\` parcourt une liste, un texte ou un \`range(…)\`, pas ${type(a)}. Pour répéter \`n\` fois, écris \`for i in range(n):\`.` +
      hint(a),
  ],
  [
    /^TypeError: '(.+?)' object does not support item assignment/,
    ([, a = '']) =>
      a === 'str'
        ? 'Un texte ne se modifie pas lettre par lettre : construis-en un nouveau, par exemple avec `+`.'
        : `On ne modifie pas un élément ${ofType(a)} avec \`[…] =\`.`,
  ],
  [
    /^TypeError: (?:list|string|tuple) indices must be integers(?: or slices)?, not (.+)/,
    ([, a = '']) =>
      `La position d’un élément est un nombre entier, pas ${type(a)}.` +
      (a === 'float' ? ' `/` donne toujours un nombre décimal : `//` divise en entiers.' : '') +
      hint(a),
  ],
  [
    /^TypeError: .*not '(.+?)'$/,
    ([, a = '']) => `Une fonction reçoit ${type(a)}, qu’elle n’accepte pas.` + hint(a),
  ],
  // Values
  [
    /^IndexError: (list|string|tuple) index out of range/,
    ([, kind]) =>
      `Il n’y a pas d’élément à cette position dans ${kind === 'string' ? 'le texte' : kind === 'tuple' ? 'le tuple' : 'la liste'} : les positions vont de \`0\` à \`len(…) - 1\`. Dans une boucle, vérifie la dernière valeur prise par la position.`,
  ],
  [
    /^IndexError: list assignment index out of range/,
    () =>
      'On ne remplace avec `liste[i] = …` qu’un élément qui existe déjà : pour en ajouter un, écris `liste.append(…)`.',
  ],
  [
    /^IndexError: pop from empty list/,
    () => '`pop` retire un élément d’une liste vide : vérifie qu’elle en contient avant.',
  ],
  [
    /^KeyError: (.+)/,
    ([, key]) =>
      `Le dictionnaire n’a pas de clé \`${key}\` : vérifie son orthographe, ou demande d’abord \`if ${key} in dico:\`.`,
  ],
  [
    /^ValueError: invalid literal for int\(\) with base 10: '(.*)'/,
    ([, text = '']) =>
      /^\s*-?\d*[.,]\d+\s*$/.test(text)
        ? `\`int(…)\` ne convertit que l’écriture d’un nombre entier, et \`'${text}'\` a des décimales : convertis-le avec \`float(…)\`${text.includes(',') ? ', en écrivant les décimales après un point' : ''}.`
        : `\`int(…)\` ne convertit que l’écriture d’un nombre entier, et \`'${text}'\` n’en est pas une.`,
  ],
  [
    /^ValueError: could not convert string to float: '(.*)'/,
    ([, text = '']) =>
      text.includes(',')
        ? `En Python, les décimales s’écrivent après un point, pas une virgule : \`2.5\` plutôt que \`2,5\`.`
        : `\`float(…)\` ne convertit que l’écriture d’un nombre, et \`'${text}'\` n’en est pas une.`,
  ],
  [
    // Python 3.14 names the domain for most functions, and keeps "math domain error" for the others.
    /^ValueError: (?:math domain error|expected (?:a nonnegative input|a positive input|a number in range|argument value))/,
    () =>
      'Une fonction de `math` reçoit une valeur où elle n’est pas définie : la racine d’un nombre négatif, ou le logarithme d’un nombre négatif ou nul.',
  ],
  [
    /^ValueError: too many values to unpack \(expected (\d+)(?:, got (\d+))?\)/,
    ([, expected, got]) =>
      `À gauche du \`=\`, il y a ${expected} variable${expected === '1' ? '' : 's'}, mais à droite plus de valeurs${got ? ` (${got})` : ''} : il en faut autant de chaque côté.`,
  ],
  [
    /^ValueError: not enough values to unpack \(expected (\d+), got (\d+)\)/,
    ([, expected, got]) =>
      `À gauche du \`=\`, il y a ${expected} variables, mais à droite seulement ${got} valeur${got === '1' ? '' : 's'} : il en faut autant de chaque côté.`,
  ],
  [
    /^ValueError: list\.remove\(x\): x not in list|^ValueError: .* is not in list/,
    () => 'La valeur cherchée n’est pas dans la liste : demande d’abord `if x in liste:`.',
  ],
  [
    /^ZeroDivisionError/,
    () =>
      'Le code divise par zéro : le diviseur vaut `0` ici. Affiche sa valeur avec `print` pour voir d’où il vient, ou vérifie qu’il n’est pas nul avant de diviser.',
  ],
  [
    /^AttributeError: module '(.+?)' has no attribute '(.+?)'/,
    (match) =>
      `Le module \`${match[1]}\` n’a rien qui s’appelle \`${match[2]}\`.` + suggestion(match.input),
  ],
  [
    /^AttributeError: '(.+?)' object has no attribute '(.+?)'/,
    (match) =>
      `${capitalize(type(match[1] ?? ''))} n’a pas de \`.${match[2]}\`.` +
      suggestion(match.input) +
      hint(match[1] ?? ''),
  ],
  [
    /^ModuleNotFoundError: No module named '(.+?)'/,
    ([, name]) =>
      `Il n’y a pas de module \`${name}\` : vérifie l’orthographe de son nom, comme \`math\` ou \`random\`.`,
  ],
  [
    /^ImportError: cannot import name '(.+?)' from '(.+?)'/,
    ([, name, module]) => `Le module \`${module}\` n’a rien qui s’appelle \`${name}\`.`,
  ],
  [
    /^RecursionError/,
    () =>
      'La fonction s’appelle elle-même sans jamais s’arrêter : il lui faut un cas de base, où elle renvoie une valeur sans s’appeler, et chaque appel doit s’en approcher.',
  ],
  [
    /^EOFError: le programme demande plus d'entrées/,
    () =>
      'Le programme appelle `input()` plus de fois qu’il n’y a de lignes dans les entrées du programme : écris une ligne pour chaque appel.',
  ],
  [
    /^OverflowError/,
    () => 'Le nombre calculé est trop grand pour Python : vérifie le calcul, ou ses valeurs.',
  ],
]

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

/**
 * Explains a Python error, as `formatError` writes it, for a student who doesn't read English:
 * what went wrong, and what to try, from the error's last line, and the line of the code it happened on.
 * Gives nothing for an error it doesn't know, or for a message that isn't a Python traceback.
 *
 * @example
 * explainError('Traceback (most recent call last):\n  File "<exec>", line 1, in <module>\n    print(y)\nNameError: name \'y\' is not defined')
 * // { line: 1, text: 'Python ne connaît pas `y`…' }
 */
export function explainError(error: string): ErrorExplanation | undefined {
  if (!error.startsWith('Traceback')) return undefined
  const last = error.trimEnd().split('\n').at(-1) ?? ''
  const line = errorLine(error)
  for (const [pattern, explain] of RULES) {
    const match = pattern.exec(last)
    if (match) return { ...(line ? { line } : {}), text: explain(match) }
  }
  return undefined
}

/**
 * The line of the student's code a Python error, as `formatError` writes it, happened on:
 * the innermost frame of the code, which is in a function rather than at its call.
 * Undefined for a message that isn't a traceback, or an error in code the page hides.
 */
export function errorLine(error: string): number | undefined {
  const frames = [...error.matchAll(/^ {2}File "<exec>", line (\d+)/gm)]
  const line = frames.at(-1)?.[1]
  return line ? Number(line) : undefined
}
