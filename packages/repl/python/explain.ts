/**
 * What a student is told about a Python error: the line it happened on, if any,
 * and a short explanation in French, with what to try, where code is written between backticks.
 */
export type ErrorExplanation = { line?: number; text: string }

/**
 * What an explanation reads to name a single cause rather than list possible ones:
 * the line the error happened on, as the traceback shows it, without its indentation,
 * the part a syntax error marks with `^` and where it starts, and the whole code when the page gives it.
 */
type Source = { line: string; marked: string; column: number; code: string }

function readSource(error: string, code: string): Source {
  const traceback = error.trimEnd().split('\n')
  const frame = traceback.findLastIndex((line) => line.startsWith('  File "<exec>"'))
  const line = frame >= 0 && traceback[frame + 1]?.startsWith('    ') ? traceback[frame + 1] : ''
  const carets = /^ {4}( *)(\^+)\s*$/.exec(traceback[frame + 2] ?? '')
  const column = carets ? (carets[1]?.length ?? 0) : -1
  const text = line?.slice(4) ?? ''
  return {
    line: text,
    column,
    marked: carets ? text.slice(column, column + (carets[2]?.length ?? 0)) : '',
    code,
  }
}

/** The words that open a block, and end their line with `:`. */
const HEADER = /^(if|elif|else|for|while|def|class|try|except|finally|with)\b/

/** The innermost bracket open before a column of a line, skipping strings. */
function enclosing(line: string, column: number) {
  const open: string[] = []
  let quote = ''
  for (const char of line.slice(0, column)) {
    if (quote) quote = char === quote ? '' : quote
    else if (char === '"' || char === "'") quote = char
    else if ('([{'.includes(char)) open.push(char)
    else if (')]}'.includes(char)) open.pop()
  }
  return open.at(-1)
}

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

/** A method that changes a list in place and gives `None`, whose result the code keeps. */
const IN_PLACE = /=[^=\n#]*\.(append|sort|reverse|extend|insert|remove|clear)\(/

/** Where a `None` comes from: an in-place method's result kept in a variable, or else a function without `return`. */
const none = (code: string) => {
  const method = IN_PLACE.exec(code)?.[1]
  return method
    ? ` Une valeur vaut \`None\` : \`.${method}(${['sort', 'reverse', 'clear'].includes(method) ? '' : '…'})\` modifie la liste et ne renvoie rien, donc n’en garde pas le résultat dans une variable.`
    : ' Une valeur vaut `None` : c’est le résultat d’une fonction qui ne renvoie rien, faute de `return`.'
}

const INPUT =
  ' Si la valeur vient de `input()`, c’est toujours un texte : convertis-la avec `int(…)` ou `float(…)`.'

/** What a type gets as a hint: why a value may have it without the student knowing. */
const hint = (code: string, ...types: string[]) =>
  (types.includes('NoneType') ? none(code) : '') + (types.includes('str') ? INPUT : '')

const suggestion = (message: string) => {
  const name = /Did you mean: '(.+?)'\?$/.exec(message)?.[1]
  return name ? ` Voulais-tu écrire \`${name}\` ?` : ''
}

const CLOSING: Record<string, string> = { '(': ')', '[': ']', '{': '}' }
const OPENING: Record<string, string> = { ')': '(', ']': '[', '}': '{' }

/** What to type instead of a character that isn't Python's, from a word processor or a math course. */
const CHARACTERS: Record<string, string> = {
  '“”«»„': '"',
  '‘’‚': "'",
  '×·∙': '*',
  '÷': '/',
  '²': '** 2',
  '³': '** 3',
  '−–—': '-',
  '≤': '<=',
  '≥': '>=',
  '≠': '!=',
}

const OPERATORS = '+-*/%<>=!&|^'

/** The characters that end a text and that `test` accepts, the longest such run. */
function takeLastWhile(text: string, test: (char: string) => boolean) {
  let start = text.length
  while (start > 0 && test(text[start - 1]!)) start--
  return text.slice(start)
}

/** The single cause a plain `invalid syntax` has on a beginner's line, read from where Python marks it. */
function invalidSyntax({ line, column, marked }: Source) {
  const header = HEADER.exec(line)?.[1]
  if (header && header !== 'else' && !line.includes(':'))
    return `Il manque \`:\` à la fin de la ligne du \`${header}\`, et ce qui doit se faire va sur la ligne suivante, décalé de 4 espaces.`
  const before = line.slice(0, column).trimEnd()
  const last = before.at(-1) ?? ''
  if (column >= line.trimEnd().length && OPERATORS.includes(last))
    return `La ligne se termine par \`${takeLastWhile(before, (char) => !/[\w\s()[\]{}'"]/.test(char)) || last}\` : il manque la valeur qui suit.`
  if (OPERATORS.includes(last) && OPERATORS.includes(marked.charAt(0)))
    return `Deux opérateurs se suivent, \`${last}\` et \`${marked.charAt(0)}\` : retire celui de trop.`
  if (/^[A-Za-z_]\w*(\s+[A-Za-z_]\w*)+\s*=(?!=)/.test(line) && column < line.indexOf('='))
    return `Un nom de variable ne contient pas d’espace : écris \`${line.slice(0, line.indexOf('=')).trim().replace(/\s+/g, '_')}\`.`
  return 'Python ne comprend pas cette ligne, à l’endroit marqué par `^`.'
}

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
const RULES: [RegExp, (match: RegExpExecArray, source: Source) => string][] = [
  // Syntax
  [
    /^SyntaxError: '(.)' was never closed/,
    ([, open = '(']) =>
      `Le \`${open}\` ouvert ici n’est jamais fermé : ajoute \`${CLOSING[open] ?? ')'}\` là où l’expression se termine.`,
  ],
  [
    /^SyntaxError: unmatched '(.)'/,
    ([, close = ')'], { line, column }) =>
      line.slice(0, column).includes(OPENING[close] ?? '(')
        ? `Ce \`${close}\` est de trop : la ligne en ferme plus qu’elle n’en ouvre.`
        : `Ce \`${close}\` ferme quelque chose qui n’a pas été ouvert : ajoute le \`${OPENING[close] ?? '('}\` qui l’ouvre.`,
  ],
  [
    /^SyntaxError: closing parenthesis '(.)' does not match opening parenthesis '(.)'/,
    ([, close, open = '(']) =>
      `Ce \`${close}\` ferme un \`${open}\`, qui se ferme avec \`${CLOSING[open] ?? ')'}\`.`,
  ],
  [
    /^SyntaxError: expected ':'/,
    (_, { line }) => {
      const word = HEADER.exec(line)?.[1]
      return word
        ? `Il manque \`:\` à la fin de la ligne : une ligne qui commence par \`${word}\` se termine par deux-points.`
        : 'Il manque `:` à la fin de la ligne.'
    },
  ],
  [
    /^SyntaxError: unterminated (triple-quoted )?string literal/,
    (_, { marked }) => {
      const quote = marked.startsWith("'") ? "'" : '"'
      return `Ce texte commence par \`${quote}\`, qui n’est jamais refermé : termine-le par le même guillemet, \`${quote}\`.`
    },
  ],
  [
    /^SyntaxError: Missing parentheses in call to '(.+?)'/,
    ([, name]) => `\`${name}\` s’écrit avec des parenthèses : \`${name}(…)\`.`,
  ],
  [
    /^SyntaxError: (?:cannot assign to|.*Maybe you meant '==' .*instead of '=')/,
    (_, { line, column }) =>
      /^(if|elif|while)\b/.test(line) || enclosing(line, column)
        ? 'Pour comparer deux valeurs, écris `==` : un seul `=` donne une valeur à une variable.'
        : 'À gauche d’un `=`, il faut seulement le nom de la variable qui reçoit la valeur, comme dans `x = 3`.',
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
    ([, char = '']) => {
      const replacement = Object.entries(CHARACTERS).find(([chars]) => chars.includes(char))?.[1]
      return replacement
        ? `Le caractère \`${char}\` n’existe pas en Python : écris \`${replacement}\` à sa place.`
        : `Le caractère \`${char}\` n’existe pas en Python : retire-le, ou remplace-le par un caractère du clavier.`
    },
  ],
  [
    /^SyntaxError: invalid decimal literal/,
    (_, { line, column }) => {
      // Python marks the decimals of `2.5x`: the number starts before.
      const start =
        column - takeLastWhile(line.slice(0, column), (char) => /[\d.]/.test(char)).length
      const [token = '', number, name] =
        /^(\d+(?:\.\d+)?|\.\d+)([A-Za-z_]\w*)/.exec(line.slice(start)) ?? []
      if (/^\s*=(?!=)/.test(line.slice(start + token.length)))
        return `Un nom de variable ne commence pas par un chiffre : renomme \`${token}\`, par exemple en mettant le chiffre à la fin.`
      if (name === 'i')
        return `Si \`${token}\` est un nombre imaginaire, Python l’écrit avec \`j\`, collé au nombre : \`${number}j\`. Sinon, écris la multiplication, \`${number} * i\`.`
      return number
        ? `\`${token}\` colle un nombre à un nom : écris la multiplication, \`${number} * ${name}\`.`
        : 'Un nombre est collé à un nom : écris la multiplication avec `*`, comme dans `2 * x`.'
    },
  ],
  [
    /^SyntaxError: invalid syntax\. Perhaps you forgot a comma\?/,
    (_, { line, column, marked }) => {
      const words = marked.split(/\s+/)
      const [left, right] =
        words.length > 1 && words[0] && words.at(-1) ? [words[0], words.at(-1)!] : ['', '']
      const bracket = enclosing(line, column)
      const open = line.lastIndexOf('(', column)
      const call =
        open < 0
          ? undefined
          : takeLastWhile(line.slice(0, open), (char) => /\w/.test(char)) || undefined
      if (bracket === '(' && !call)
        return `Il manque un opérateur entre \`${left}\` et \`${right}\`.`
      if (bracket === '(' && call !== 'print' && /^\d/.test(left) && /^[A-Za-z_(]/.test(right))
        return `Il manque \`*\` entre \`${left}\` et \`${right}\` : la multiplication s’écrit toujours.`
      if (call === 'print' && /^[A-Za-zÀ-ÿ\s]+$/.test(marked))
        return `Un texte s’écrit entre guillemets : \`print("${marked}")\`. Si ce sont des variables, sépare-les par des virgules.`
      return `Il manque une virgule entre \`${left}\` et \`${right}\` : ${
        bracket === '(' ? `les valeurs données à \`${call}\`` : 'les éléments'
      } se séparent par des virgules.`
    },
  ],
  [/^SyntaxError: invalid syntax/, (_, source) => invalidSyntax(source)],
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
    (match) => {
      const name = match[1] ?? ''
      if (suggestion(match.input))
        return `Python ne connaît pas \`${name}\`.` + suggestion(match.input)
      return /^[A-ZÀ-Ý]/.test(name)
        ? `Python ne connaît pas \`${name}\` : si c’est un texte, mets-le entre guillemets, \`"${name}"\`.`
        : `Python ne connaît pas \`${name}\` : donne-lui une valeur, \`${name} = …\`, plus haut que cette ligne.`
    },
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
    ([, other = ''], source) =>
      `\`+\` met deux listes bout à bout, pas une liste et ${type(other)} : pour ajouter un élément, écris \`liste.append(x)\`.` +
      hint(source.code, other),
  ],
  [
    /^TypeError: unsupported operand type\(s\) for .+?: '(?:list|range)' and '(?:list|range|int|float)'|^TypeError: unsupported operand type\(s\) for .+?: '(?:int|float)' and '(?:list|range)'|^TypeError: can't multiply sequence by non-int of type '(?:float|list)'/,
    () =>
      'Python ne calcule pas avec des listes comme avec des vecteurs\u00a0: convertis-les d’abord en vecteurs NumPy, `np.array(…)`.',
  ],
  [
    /^TypeError: only (?:length-1|size-1|0-dimensional) arrays can be converted to Python scalars/,
    () =>
      'Les fonctions de `math` ne prennent qu’un nombre\u00a0: pour un vecteur, utilise celles de NumPy, comme `np.sqrt(x)`.',
  ],
  [
    /^TypeError: must be real number, not Dual/,
    () =>
      'Les fonctions de `math` ne connaissent pas les nombres duaux\u00a0: utilise celles de NumPy, comme `np.cos`.',
  ],
  [
    /^TypeError: unsupported operand type\(s\) for (.+?): '(.+?)' and '(.+?)'/,
    ([, op, a = '', b = ''], source) =>
      `\`${op}\` ne s’applique pas à ${type(a)} et ${type(b)}.` + hint(source.code, a, b),
  ],
  [
    /^TypeError: bad operand type for unary (.+?): '(.+?)'/,
    ([, op, a = ''], source) => `\`${op}\` ne s’applique pas à ${type(a)}.` + hint(source.code, a),
  ],
  [
    /^TypeError: '(.+?)' not supported between instances of '(.+?)' and '(.+?)'/,
    ([, op, a = '', b = ''], source) =>
      `\`${op}\` ne compare pas ${type(a)} et ${type(b)}.` + hint(source.code, a, b),
  ],
  [
    /^TypeError: object of type '(.+?)' has no len\(\)/,
    ([, a = ''], source) =>
      `\`len\` donne la longueur d’une liste ou d’un texte, pas ${ofType(a)}.` +
      hint(source.code, a),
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
    ([, a = ''], { line }) => {
      const product = /(\d|\))\s*\(/.exec(line)
      if (product)
        return `Il manque \`*\` devant la parenthèse : la multiplication s’écrit toujours, \`2 * (x + 1)\`.`
      const builtin = BUILTINS.find((name) => new RegExp(`(?<![\\w.])${name}\\s*\\(`).test(line))
      if (builtin)
        return `Une variable s’appelle \`${builtin}\` plus haut, \`${builtin} = …\`, et cache la fonction \`${builtin}\` : donne-lui un autre nom.`
      return a === 'int' || a === 'float'
        ? `Des parenthèses après ${type(a)} l’appellent comme une fonction : pour multiplier, écris \`*\` devant la parenthèse.`
        : `Des parenthèses après ${type(a)} l’appellent comme une fonction : retire-les.`
    },
  ],
  [
    /^TypeError: '(.+?)' object is not subscriptable/,
    ([, a = ''], source) =>
      `Les crochets \`[…]\` lisent un élément d’une liste, d’un texte ou d’un dictionnaire, pas ${ofType(a)}.` +
      hint(source.code, a),
  ],
  [
    /^TypeError: '(.+?)' object is not iterable/,
    ([, a = ''], source) =>
      `\`for\` parcourt une liste, un texte ou un \`range(…)\`, pas ${type(a)}. Pour répéter \`n\` fois, écris \`for i in range(n):\`.` +
      hint(source.code, a),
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
    ([, a = ''], source) =>
      `La position d’un élément est un nombre entier, pas ${type(a)}.` +
      (a === 'float' ? ' `/` donne toujours un nombre décimal : `//` divise en entiers.' : '') +
      hint(source.code, a),
  ],
  [
    /^TypeError: .*not '(.+?)'$/,
    ([, a = ''], source) =>
      `Une fonction reçoit ${type(a)}, qu’elle n’accepte pas.` + hint(source.code, a),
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
    (_, { line }) => {
      if (/\bsqrt\(/.test(line))
        return '`sqrt` reçoit un nombre négatif : la racine carrée n’est définie que pour les nombres positifs ou nuls.'
      if (/\blog\w*\(/.test(line))
        return 'Le logarithme reçoit un nombre négatif ou nul : il n’est défini que pour les nombres strictement positifs.'
      if (/\ba(?:cos|sin)\(/.test(line))
        return '`acos` et `asin` ne sont définis qu’entre `-1` et `1`, et la valeur reçue en sort.'
      return 'Une fonction de `math` reçoit une valeur où elle n’est pas définie.'
    },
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
    (match, source) =>
      `${capitalize(type(match[1] ?? ''))} n’a pas de \`.${match[2]}\`.` +
      suggestion(match.input) +
      hint(source.code, match[1] ?? ''),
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

/** Functions a student may hide by naming a variable after them. */
const BUILTINS =
  'abs dict float input int len list max min print range round set str sum tuple'.split(' ')

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

/**
 * Explains a Python error, as `formatError` writes it, for a student who doesn't read English:
 * what went wrong, and what to try, from the error's last line, and the line of the code it happened on.
 * It reads the line of the error, and the code when given, to name one cause, as a beginner knows few others.
 * Gives nothing for an error it doesn't know, or for a message that isn't a Python traceback.
 *
 * @example
 * explainError('Traceback (most recent call last):\n  File "<exec>", line 1, in <module>\n    print(y)\nNameError: name \'y\' is not defined')
 * // { line: 1, text: 'Python ne connaît pas `y`…' }
 */
export function explainError(error: string, code = ''): ErrorExplanation | undefined {
  if (!error.startsWith('Traceback')) return undefined
  const last = error.trimEnd().split('\n').at(-1) ?? ''
  const line = errorLine(error)
  const source = readSource(error, code)
  for (const [pattern, explain] of RULES) {
    const match = pattern.exec(last)
    if (match) return { ...(line ? { line } : {}), text: explain(match, source) }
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
