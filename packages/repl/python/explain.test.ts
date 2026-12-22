import { describe, expect, setDefaultTimeout, test } from 'bun:test'
import { dedent } from 'es-toolkit/string'
import type { FinalOutput } from '../types'
import { createExecutor } from './execute'
import { explainError } from './explain'
import { helpers, loadTestPyodide } from './testing'

setDefaultTimeout(120_000)

const execute = createExecutor(loadTestPyodide, helpers)

/** The error Pyodide gives the code, as the page shows it: the messages change with Python's versions. */
const captureError = (code: string) =>
  new Promise<string>((resolve) => {
    void execute({ id: code, code }, (output) => {
      if (output.status === 'done') resolve((output as FinalOutput).error ?? '')
    })
  })

const explain = async (code: string) => explainError(await captureError(dedent(code)), dedent(code))
const readExplanation = async (code: string) => (await explain(code))?.text

describe('explainError', () => {
  test('explains the mistakes students make most, from what Python says of them', async () => {
    const mistakes = [
      'print("a"',
      'if x > 2\n    print(x)',
      'print("abc)',
      'for i in range(3):\nprint(i)',
      'x = 1\n    y = 2',
      'if True:\n        a = 1\n    b = 2',
      'print "a"',
      'if x = 3:\n    pass',
      'print(1))',
      'return 3',
      'y = 2x',
      'print(«a»)',
      'a = 1 +',
      'print(y)',
      'x = 0\ndef f():\n    x = x + 1\nf()',
      'x = "a" + 1',
      'x = 1 + "a"',
      'len(5)',
      'def f(x):\n    return x\nf()',
      'def f(x):\n    return x\nf(1, 2)',
      'x = 2\nx(3)',
      'x = None\nx[0]',
      'for i in 5:\n    pass',
      '[1][1.5]',
      '"a" < 1',
      's = "ab"\ns[0] = "c"',
      'l = [1]\nl[3]',
      'l = []\nl[0] = 1',
      'd = {}\nd["a"]',
      'int("abc")',
      'int("2.5")',
      'float("2,5")',
      'import math\nmath.sqrt(-1)',
      'import math\nmath.log(0)',
      'import math\nmath.acos(2)',
      'import math\nmath.pow(-1, 0.5)',
      'a, b = [1, 2, 3]',
      '1 / 0',
      '[].push(1)',
      'import maths',
      'def f(n):\n    return f(n)\nf(1)',
      'input()',
    ]
    const unexplained: string[] = []
    for (const code of mistakes) {
      if (!(await explain(code))) unexplained.push(`${code}\n${await captureError(code)}`)
    }
    expect(unexplained).toEqual([])
  })

  test('gives the line of the code the error happened on, in a function rather than its call', async () => {
    expect(
      await explain(`
        def moyenne(l):
            return sum(l) / len(l)
        moyenne([])
      `),
    ).toEqual({
      line: 2,
      text: 'Le code divise par zéro : le diviseur vaut `0` ici. Affiche sa valeur avec `print` pour voir d’où il vient, ou vérifie qu’il n’est pas nul avant de diviser.',
    })
  })

  test('gives the import a module needs, or a function that comes from one', async () => {
    expect((await explain('math.sqrt(2)'))?.text).toBe(
      '`math` n’est pas encore importé\u00a0: ajoute `import math` en haut du programme.',
    )
    expect((await explain('np.sqrt(2)'))?.text).toContain('`import numpy as np`')
    expect((await explain('plt.plot([1, 2])'))?.text).toContain('`import matplotlib.pyplot as plt`')
    expect((await explain('sqrt(2)'))?.text).toBe(
      '`sqrt` vient du module `math`\u00a0: ajoute `import math` en haut du programme et écris `math.sqrt`, ou ajoute `from math import sqrt`.',
    )
    expect((await explain('randint(1, 6)'))?.text).toContain('`import random`')
    expect((await explain('x = atan2(1, 2)'))?.text).toContain('`math.atan2`')
    expect((await explain('print(e)'))?.text).toContain('`from math import e`')
    expect((await explain('uniform(0, 1)'))?.text).toContain('`random.uniform`')
    expect((await explain('mathematiques = 1\nmaths'))?.text).toStartWith('Python ne connaît pas')
  })

  test('says which name Python suggests', async () => {
    expect((await explain('prnt(1)'))?.text).toEndWith('Voulais-tu écrire `print` ?')
  })

  test('says where a None comes from', async () => {
    expect((await explain('l = [3, 1].sort()\nl[0]'))?.text).toContain('`.sort()`')
  })

  test('names the one cause the line shows, rather than every possible one', async () => {
    expect(await readExplanation('def f(x)\n    pass')).toContain('commence par `def` se termine')
    expect(await readExplanation('if x > 2 print(x)')).toStartWith(
      'Il manque `:` à la fin de la ligne du `if`',
    )
    expect(await readExplanation('print(1))')).toContain('est de trop')
    expect(await readExplanation('print 1)')).toContain('ajoute le `(`')
    expect(await readExplanation('x = 3 × 2')).toContain('écris `*` à sa place')
    expect(await readExplanation('print(“a”)')).toContain('écris `"` à sa place')
    expect(await readExplanation('y = 2.5x')).toContain('`2.5 * x`')
    expect(await readExplanation('1er = 3')).toStartWith(
      'Un nom de variable ne commence pas par un chiffre',
    )
    expect(await readExplanation('x = [1 2]')).toContain('virgule entre `1` et `2`')
    expect(await readExplanation('f(2 x)')).toContain('Il manque `*` entre `2` et `x`')
    expect(await readExplanation('x = 1 +')).toContain('se termine par `+`')
    expect(await readExplanation('a b = 3')).toContain('écris `a_b`')
    expect(await readExplanation('x + 1 = 3')).toStartWith('À gauche d’un `=`')
    expect(await readExplanation('if x = 3:\n    pass')).toStartWith('Pour comparer')
    expect(await readExplanation("print('abc)")).toContain("le même guillemet, `'`")
    expect(await readExplanation('x = 2(3 + 1)')).toContain('Il manque `*` devant la parenthèse')
    expect(await readExplanation('max = 3\nmax(1, 2)')).toContain('cache la fonction `max`')
    expect(await readExplanation('print(Bonjour)')).toContain('`"Bonjour"`')
    expect(await readExplanation('print(Vive Python)')).toContain('`print("Vive Python")`')
    expect(await readExplanation('(3 + 2i)**5')).toContain('`2j`')
    expect(await readExplanation('print(y)')).toContain('`y = …`')
    expect(await readExplanation('prnt(1)')).toBe(
      'Python ne connaît pas `prnt`. Voulais-tu écrire `print`\u202f?',
    )
    expect(await readExplanation('import math\nmath.log(0)')).toStartWith('Le logarithme')
    expect(await readExplanation('def f():\n    pass\nf() + 1')).toContain('faute de `return`')
    expect(await readExplanation('def f():\n    pass\nf() + 1')).not.toContain('.append')
  })

  test('tells decimals with a comma from other text', async () => {
    expect((await explain('float("2,5")'))?.text).toContain('`2.5` plutôt que `2,5`')
    expect((await explain('float("deux")'))?.text).toBe(
      "`float(…)` ne convertit que l’écriture d’un nombre, et `'deux'` n’en est pas une.",
    )
  })

  test('tells to compute with NumPy where lists, math or dual numbers fail', async () => {
    expect((await explain('[1, 2] - [3, 4]'))?.text).toContain('`np.array(…)`')
    expect((await explain('2 ** range(3)'))?.text).toContain('`np.array(…)`')
    expect(
      (await explain('import math\nimport numpy as np\nmath.sqrt(np.array([1, 4]))'))?.text,
    ).toContain('Les fonctions de `math` ne prennent qu’un nombre')
  })

  test('leaves alone what is no traceback, or an error it does not know', () => {
    expect(explainError('Le code a été arrêté après 10 secondes')).toBeUndefined()
    expect(
      explainError('Traceback (most recent call last):\n  File "<exec>", line 1\nFooError: bar'),
    ).toBeUndefined()
  })
})
