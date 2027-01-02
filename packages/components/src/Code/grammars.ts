import type { LanguageRegistration } from 'shiki/core'

/**
 * What the site's MDX adds to MDX's grammar, which knows neither formulas nor directives,
 * and LaTeX in `` tex`…` `` templates:
 * the site's highlighter (`highlighter.ts`) and the VS Code extension (`packages/vscode`) both inject them.
 * Their scopes are those that themes colour: LaTeX's own, tags, attributes and strings.
 */

/** Where an injection into MDX applies: its prose, not its code, formulas or strings. */
const mdxProse =
  'L:source.mdx -markup.math -markup.raw -markup.code -meta.embedded -string -comment'

/**
 * Formulas, `$…$` and `$$…$$`, read as LaTeX.
 * Not inside a formula, where the rule would take the closing `$$` for an opening one.
 */
export const mdxMath: LanguageRegistration = {
  name: 'mdx-math',
  scopeName: 'text.mdx.math',
  injectTo: ['source.mdx'],
  injectionSelector: mdxProse,
  repository: {},
  patterns: (
    [
      ['\\$\\$', '\\$\\$', 'block'],
      ['(?<![\\\\$])\\$(?!\\$)', '\\$', 'inline'],
    ] as const
  ).map(([begin, end, kind]) => ({
    begin,
    end,
    name: `markup.math.${kind}.mdx`,
    contentName: 'meta.embedded.math.mdx',
    beginCaptures: { 0: { name: 'constant.character.math.tex' } },
    endCaptures: { 0: { name: 'constant.character.math.tex' } },
    patterns: [{ include: 'text.tex.latex' }],
  })),
}

const directiveAttributes = {
  name: 'meta.attributes.directive.mdx',
  begin: '\\{',
  end: '\\}',
  beginCaptures: { 0: { name: 'punctuation.definition.attributes.begin.mdx' } },
  endCaptures: { 0: { name: 'punctuation.definition.attributes.end.mdx' } },
  patterns: [
    {
      match: '([\\w:-]+)\\s*(=)\\s*("[^"]*"|\'[^\']*\'|[^\\s}]+)',
      captures: {
        1: { name: 'entity.other.attribute-name.directive.mdx' },
        2: { name: 'keyword.operator.assignment.mdx' },
        3: { name: 'string.quoted.directive.mdx' },
      },
    },
    { match: '[#.][\\w-]+', name: 'entity.other.attribute-name.directive.mdx' },
  ],
}

/**
 * Directives: a box or a block on lines of its own, `:::definition[Title]{#id}`, and its closing `:::`,
 * and one in a line, `:abbr[HTML]{title="…"}`, which needs brackets or braces after its name,
 * so that `suivant :` or an address's `https:` stay prose.
 */
export const mdxDirectives: LanguageRegistration = {
  name: 'mdx-directives',
  scopeName: 'text.mdx.directives',
  injectTo: ['source.mdx'],
  injectionSelector: mdxProse,
  repository: { attributes: directiveAttributes },
  patterns: [
    {
      begin: '^\\s*(:{2,})([a-zA-Z][\\w-]*)?(?:(\\[)([^\\]]*)(\\]))?',
      end: '$',
      beginCaptures: {
        1: { name: 'punctuation.definition.tag.directive.mdx' },
        2: { name: 'entity.name.tag.directive.mdx' },
        3: { name: 'punctuation.definition.label.begin.mdx' },
        4: { name: 'string.other.label.directive.mdx' },
        5: { name: 'punctuation.definition.label.end.mdx' },
      },
      patterns: [{ include: '#attributes' }],
    },
    {
      begin: '(?<![\\w:])(:)([a-zA-Z][\\w-]*)(?=[\\[{])(?:(\\[)([^\\]]*)(\\]))?',
      end: '(?!\\{)',
      beginCaptures: {
        1: { name: 'punctuation.definition.tag.directive.mdx' },
        2: { name: 'entity.name.tag.directive.mdx' },
        3: { name: 'punctuation.definition.label.begin.mdx' },
        4: { name: 'string.other.label.directive.mdx' },
        5: { name: 'punctuation.definition.label.end.mdx' },
      },
      patterns: [{ include: '#attributes' }],
    },
  ],
}

/**
 * LaTeX in a `` tex`…` `` template, wherever TypeScript, JavaScript or MDX's code has one,
 * its `${…}` read as code again. The tag may be `tex.display` or `tex.inline`.
 */
export const texTemplate: LanguageRegistration = {
  name: 'tex-template',
  scopeName: 'text.tex.template',
  injectTo: ['source.ts', 'source.tsx', 'source.js', 'source.js.jsx', 'source.mdx'],
  injectionSelector: 'L:source -comment -string',
  repository: {},
  patterns: [
    {
      begin: '\\b(tex(?:\\.(?:display|inline))?)(`)',
      end: '`',
      beginCaptures: {
        1: { name: 'entity.name.function.tagged-template.ts' },
        2: { name: 'punctuation.definition.string.template.begin.ts' },
      },
      endCaptures: { 0: { name: 'punctuation.definition.string.template.end.ts' } },
      name: 'string.template.tex.ts',
      contentName: 'meta.embedded.math.tex',
      patterns: [
        {
          begin: '\\$\\{',
          end: '\\}',
          beginCaptures: { 0: { name: 'punctuation.definition.template-expression.begin.ts' } },
          endCaptures: { 0: { name: 'punctuation.definition.template-expression.end.ts' } },
          name: 'meta.template.expression.ts',
          contentName: 'meta.embedded.line.ts',
          patterns: [{ include: 'source.tsx' }],
        },
        { include: 'text.tex.latex' },
      ],
    },
  ],
}

/**
 * A value, read as TypeScript, in prose as in a formula: `#names`, `#P.coordinates()`, `#(a + b)`,
 * as `readValue` in `packages/step` reads one, brackets nested one level deep.
 */
const stepValue = {
  match:
    '(#)(\\((?:[^()]|\\([^()]*\\))*\\)|[A-Za-z_]\\w*(?:\\??\\.[A-Za-z_]\\w*|\\[(?:[^\\[\\]]|\\[[^\\[\\]]*\\])*\\]|\\((?:[^()]|\\([^()]*\\))*\\))*)',
  captures: {
    1: { name: 'punctuation.section.embedded.begin.step' },
    2: { name: 'meta.embedded.expression.step', patterns: [{ include: 'source.tsx' }] },
  },
}

const stepEscape = { match: '\\\\#', name: 'constant.character.escape.step' }

/** JSX's braces, in a tag's attributes. */
const stepAttribute = {
  begin: '\\{',
  end: '\\}',
  beginCaptures: { 0: { name: 'punctuation.section.embedded.begin.step' } },
  endCaptures: { 0: { name: 'punctuation.section.embedded.end.step' } },
  contentName: 'meta.embedded.expression.step',
  patterns: [{ include: 'source.tsx' }],
}

/** A clause whose rest is TypeScript, to the end of its line. */
const stepCode = (keywords: string, name = 'keyword.control.step') => ({
  begin: `^\\s+(${keywords})\\b`,
  end: '$',
  beginCaptures: { 1: { name } },
  contentName: 'meta.embedded.expression.step',
  patterns: [{ include: 'source.tsx' }],
})

type Rule = LanguageRegistration['patterns'][number]

/**
 * A command that ends a path of a feedback, `go back`, `move on` or `mistake`, as `return` ends a function:
 * coloured as a tag, unlike the other keywords, so that a reader sees where each path stops.
 */
const closingCommand = 'keyword.control.step entity.name.tag.closing.step'

/** A value inserted into Python, `#{n + 1}`, and `\#{`, which writes the sign. */
const pythonValue = {
  begin: '#\\{',
  end: '\\}',
  beginCaptures: { 0: { name: 'punctuation.section.embedded.begin.step' } },
  endCaptures: { 0: { name: 'punctuation.section.embedded.end.step' } },
  contentName: 'meta.embedded.expression.step',
  patterns: [{ include: 'source.tsx' }],
}
const python: Rule[] = [
  { match: '\\\\#\\{', name: 'constant.character.escape.step' },
  pythonValue,
  { include: 'source.python' },
]

/** A clause whose code, Python, is on the lines below it, more indented. */
const pythonBlock = (keywords: string) => ({
  begin: `^(\\s+)(${keywords})\\s*$`,
  end: '^(?!\\1\\s+\\S)(?=\\s*\\S)',
  beginCaptures: { 2: { name: 'keyword.control.step' } },
  contentName: 'meta.embedded.python.step',
  patterns: python,
})

/**
 * The lines of a Python exercise's `check`: calls of the student's function, in Python,
 * or a phrase, `f(2) returns 4`, `shows 21`, `output equals …`, `code doesn't call min`, each followed by its settings.
 */
const pythonCheck: Rule = {
  begin: '^(\\s+)(check)\\b',
  end: '^(?!\\1\\s+\\S)(?=\\s*\\S)',
  beginCaptures: { 2: { name: 'keyword.control.step' } },
  patterns: [
    { begin: '\\G', end: '$', patterns: [{ include: '#sentence' }] },
    { include: '#comment' },
    pythonBlock('reference|checker|given'),
    { include: '#mistakeFrom' },
    // A check written in TypeScript.
    {
      begin: '^\\s+(?=(?:expect|code)\\.)',
      end: '$',
      contentName: 'meta.embedded.expression.step',
      patterns: [{ include: 'source.tsx' }],
    },
    {
      begin: '^\\s+(mistake)\\b',
      end: '$',
      beginCaptures: { 1: { name: 'keyword.control.step' } },
      patterns: [{ include: '#sentence' }],
    },
    stepCode('within|points'),
    // `each other in listOtherMethods(method)` and `if average`: the mistakes below them, for each value or when it holds.
    stepCode('each|if|else if|else'),
    { include: '#codeCheck' },
    {
      match: '^\\s+(shows|prints)\\b(.*)$',
      captures: {
        1: { name: 'keyword.control.step' },
        2: { name: 'meta.embedded.expression.step', patterns: [{ include: 'source.tsx' }] },
      },
    },
    {
      match: '^\\s+(axes named)\\b',
      captures: { 1: { name: 'keyword.control.step' } },
    },
    {
      // `f(2) returns 4` compares with a value, `f(2) equals g(2)` with Python, `prim with NETWORK` calls with values.
      begin: '^\\s+(?=\\S)',
      end: '$',
      contentName: 'meta.embedded.python.step',
      patterns: [
        {
          match: '\\b(returns|with)\\b(.*)$',
          captures: {
            1: { name: 'keyword.control.step' },
            2: { name: 'meta.embedded.expression.step', patterns: [{ include: 'source.tsx' }] },
          },
        },
        {
          match: '^(output|result)\\b|\\b(of|equals|raises|exists|plots|on)\\b',
          name: 'keyword.control.step',
        },
        ...python,
      ],
    },
  ],
}

/**
 * A page's `step` blocks, `step` and `step example`, its `exercise` and `sequence` blocks, read as a `.step` file.
 * As Markdown's own fenced blocks, the code is a `while` rule, which the closing fence ends whatever is open:
 * the step's `helpers` run to the end of the file.
 */
export const mdxStep: LanguageRegistration = {
  name: 'mdx-step',
  scopeName: 'text.mdx.step',
  injectTo: ['source.mdx'],
  injectionSelector: mdxProse,
  repository: {},
  patterns: [
    {
      // ```` ```step SineDerivative id="derivee" ````: the block is the step it names, its clauses from the first column;
      // ```` ```exercise ZeroToTen from PythonCode ````, the exercise it names, its props from the first column.
      begin:
        '(^|\\G)(\\s*)(`{3,}|~{3,})\\s*(step|exercise)\\b(?:[ \\t]+([A-Z]\\w*)(?:[ \\t]+(from)[ \\t]+([A-Z][\\w.]*))?)?([^`\\n]*)$',
      end: '(^|\\G)(\\2|\\s{0,3})(\\3)\\s*$',
      name: 'markup.fenced_code.block.mdx',
      beginCaptures: {
        3: { name: 'punctuation.definition.markdown' },
        4: { name: 'fenced_code.block.language.markdown' },
        5: { name: 'entity.name.type.step' },
        6: { name: 'storage.modifier.step' },
        7: { name: 'entity.name.type.step' },
        8: { name: 'fenced_code.block.language.attributes.markdown' },
      },
      endCaptures: { 3: { name: 'punctuation.definition.markdown' } },
      patterns: [
        {
          begin: '(^|\\G)(\\s*)(.*)',
          while: '(^|\\G)(?!\\s*([`~]{3,})\\s*$)',
          contentName: 'meta.embedded.block.step',
          patterns: [
            { include: 'source.step#comment' },
            { include: 'source.step#pageDeclaration' },
            { include: 'source.step#pageBody' },
          ],
        },
      ],
    },
    {
      // ```` ```sequence python-as-calculator ````: its exercises from the first column, `Calculator`, their props indented below.
      begin:
        '(^|\\G)(\\s*)(`{3,}|~{3,})\\s*(sequence)\\b(?:[ \\t]+([A-Za-z\\d][\\w/-]*))?([^`\\n]*)$',
      end: '(^|\\G)(\\2|\\s{0,3})(\\3)\\s*$',
      name: 'markup.fenced_code.block.mdx',
      beginCaptures: {
        3: { name: 'punctuation.definition.markdown' },
        4: { name: 'fenced_code.block.language.markdown' },
        5: { name: 'string.unquoted.id.step' },
        6: { name: 'fenced_code.block.language.attributes.markdown' },
      },
      endCaptures: { 3: { name: 'punctuation.definition.markdown' } },
      patterns: [
        {
          begin: '(^|\\G)(\\s*)(.*)',
          while: '(^|\\G)(?!\\s*([`~]{3,})\\s*$)',
          contentName: 'meta.embedded.block.step',
          patterns: [
            { include: 'source.step#comment' },
            { include: 'source.step#sequenceEntry' },
            { include: 'source.step#pageBody' },
          ],
        },
      ],
    },
  ],
}

/** The clauses of a `step`, `fragment` or `exercise` block, each indented below it. */
const stepClauses: LanguageRegistration['patterns'] = [
  { include: '#comment' },
  {
    // A doc above a data block or a field, `/** The coordinates of A. */`, which prose would read as bold.
    begin: '^\\s+/\\*\\*',
    end: '\\*/',
    name: 'comment.block.documentation.step',
  },
  {
    // A value, `expected = to.subtract(from).norm()`, before `name` takes one named so for a step's name.
    begin: '^\\s+([A-Za-z_]\\w*)\\s*(=)(?!=)',
    end: '$',
    beginCaptures: {
      1: { name: 'variable.other.constant.step' },
      2: { name: 'keyword.operator.assignment.step' },
    },
    contentName: 'meta.embedded.expression.step',
    patterns: [{ include: 'source.tsx' }],
  },
  // `skill #technique` finds the skill: TypeScript, as a value in prose.
  stepCode('skill(?=\\s+#)'),
  {
    match: '^\\s+(name|skill|id)\\s+(\\S+)',
    captures: { 1: { name: 'keyword.control.step' }, 2: { name: 'string.unquoted.step' } },
  },
  {
    // `if [lengths] from distance.lengths`, a mistake that a helper finds.
    match: '^\\s+(if|else if)\\s+(\\[)([\\w-]+)(\\])\\s+(from)\\s+([A-Za-z_][\\w.]*)\\s*$',
    captures: {
      1: { name: 'keyword.control.step' },
      2: { name: 'punctuation.definition.tag.begin.step' },
      3: { name: 'entity.name.function.step' },
      4: { name: 'punctuation.definition.tag.end.step' },
      5: { name: 'keyword.control.step' },
      6: { name: 'entity.name.function.step' },
    },
  },
  {
    // `if [chain-rule] condition` names its branch.
    begin: '^\\s+(if|else if|else)\\s+(\\[)([\\w-]+)(\\])',
    end: '$',
    beginCaptures: {
      1: { name: 'keyword.control.step' },
      2: { name: 'punctuation.definition.tag.begin.step' },
      3: { name: 'entity.name.function.step' },
      4: { name: 'punctuation.definition.tag.end.step' },
    },
    contentName: 'meta.embedded.expression.step',
    patterns: [{ include: 'source.tsx' }],
  },
  {
    // `with { part, factor: times } from diagnose(…)`: what the coach's words read of the data of the cases below it.
    begin: '^\\s+(with)\\b(?:\\s+(?:(\\{[^}]*\\})|([A-Za-z_]\\w*))\\s+(from)\\b)?',
    end: '$',
    beginCaptures: {
      1: { name: 'keyword.control.step' },
      2: {
        patterns: [
          { match: '[{},:]', name: 'punctuation.definition.block.step' },
          { match: '[A-Za-z_]\\w*', name: 'variable.other.constant.step' },
        ],
      },
      3: { name: 'variable.other.constant.step' },
      4: { name: 'keyword.control.step' },
    },
    contentName: 'meta.embedded.expression.step',
    patterns: [{ include: 'source.tsx' }],
  },
  {
    // Below `with`, a mistake of the diagnosis.
    match: '^\\s+(case)\\s+([\\w-]+)\\s*$',
    captures: {
      1: { name: 'keyword.control.step' },
      2: { name: 'entity.name.function.step' },
    },
  },
  // A Python exercise: its code, its checks, and the mistakes read in its code.
  pythonBlock('initialCode|reference|checker|given|solution|accept|refuse|example'),
  {
    // `initialCode #{initialCode ?? ''}`, a program the exercise computes.
    begin: '^\\s+(initialCode|reference|checker|given|solution)\\s+(?=#\\{)',
    end: '$',
    beginCaptures: { 1: { name: 'keyword.control.step' } },
    contentName: 'meta.embedded.expression.step',
    patterns: [{ include: 'source.tsx' }],
  },
  {
    // `accept 4 ** 3`, a program of one line.
    begin: '^\\s+(accept|refuse|example)\\s+(?=[^\\s{])',
    end: '$',
    beginCaptures: { 1: { name: 'keyword.control.step' } },
    contentName: 'meta.embedded.python.step',
    patterns: python,
  },
  {
    // `accept { a: 2 }`, its data, then the program below it.
    begin: '^(\\s+)(accept|refuse|example)\\s+(?=\\{.*\\}\\s*$)',
    end: '^(?!\\1\\s+\\S)(?=\\s*\\S)',
    beginCaptures: { 2: { name: 'keyword.control.step' } },
    patterns: [
      {
        begin: '\\G',
        end: '$',
        contentName: 'meta.embedded.expression.step',
        patterns: [{ include: 'source.tsx#expression' }],
      },
      {
        begin: '^(?=\\s+\\S)',
        end: '$',
        contentName: 'meta.embedded.python.step',
        patterns: python,
      },
    ],
  },
  pythonCheck,
  { include: '#mistakeFrom' },
  {
    begin: '^\\s+(when)\\s+(?=code\\b)',
    end: '$',
    beginCaptures: { 1: { name: 'keyword.control.step' } },
    patterns: [{ include: '#codeCheck' }, { include: 'source.tsx' }],
  },
  {
    match: '^\\s+(go back|move on|mistake)\\s*$',
    captures: { 1: { name: closingCommand } },
  },
  {
    match: '^\\s+(prompt|next|help|feedback|correct|math)\\s*$',
    captures: { 1: { name: 'keyword.control.step' } },
  },
  {
    // A grade alone on its line, its verdict below it: TypeScript, chosen by `if`, `else if` and `else`.
    begin: '^(\\s+)(grade)\\s*$',
    end: '^(?!\\1\\s)(?=\\s*\\S)',
    beginCaptures: { 2: { name: 'keyword.control.step' } },
    patterns: [
      { include: '#comment' },
      {
        match: '^\\s+(if|else if|else)\\b',
        captures: { 1: { name: 'keyword.control.step' } },
      },
      {
        begin: '(?=\\S)',
        end: '$',
        contentName: 'meta.embedded.expression.step',
        patterns: [{ include: 'source.tsx' }],
      },
    ],
  },
  stepCode(
    'data|inputs|options|require|complete|default|grade|answer|accept|refuse|exampleData|when|possible if|if|else|example|migration|each|mode|layout|explainErrors',
  ),
  // `prompt prompt`, in a step from another: the base step's prop, given a value of the data.
  stepCode('prompt(?=\\s+\\S)'),
  {
    // `fragment compareSides { side }` in a feedback, and `use compareSides { side: 'AB' }`, which plays it.
    begin: '^\\s+(?:(fragment)|(use))\\b(?:\\s+(\\w+))?',
    end: '$',
    beginCaptures: {
      1: { name: 'storage.type.step' },
      2: { name: 'keyword.control.step' },
      3: { name: 'entity.name.type.step' },
    },
    contentName: 'meta.embedded.expression.step',
    // An object, whose names a statement's braces would show as labels.
    patterns: [{ include: 'source.tsx#expression' }],
  },
  // `ask Root { expr } as root` asks a step.
  stepCode('ask(?=\\s+[A-Z])'),
  {
    // The answer's line, whose `[attempt]` is the box of an input.
    begin: '^\\s+(attempt)\\b',
    end: '$',
    beginCaptures: { 1: { name: 'keyword.control.step' } },
    patterns: [
      {
        match: '(\\[)([A-Za-z_]\\w*)(\\])',
        captures: {
          1: { name: 'punctuation.section.embedded.begin.step' },
          2: { name: 'variable.other.property.step' },
          3: { name: 'punctuation.section.embedded.end.step' },
        },
      },
      { include: '#prose' },
    ],
  },
  {
    begin: '^\\s+(say|show|description|tip|question|mistake)\\b',
    end: '$',
    beginCaptures: { 1: { name: 'keyword.control.step' } },
    patterns: [{ include: '#prose' }],
  },
  { begin: '^\\s+(?=\\S)', end: '$', patterns: [{ include: '#prose' }] },
]

/**
 * The same clauses from the first column, as in a page's `step` block, whose fence names the step:
 * every rule that wants a line indented takes one that isn't.
 */
const pageClauses = JSON.parse(
  JSON.stringify(stepClauses)
    .replaceAll(String.raw`^\\s+`, String.raw`^\\s*`)
    .replaceAll(String.raw`^(\\s+)`, String.raw`^(\\s*)`),
) as LanguageRegistration['patterns']

/** A `step`, `fragment`… block of a `.step` file, its clauses indented below it. */
function declaration(keywords: string) {
  return {
    // `fragment breakDown { part, f }: Scope` lists what it reads.
    begin: `^(${keywords})\\b\\s*(\\w+)?(.*)$`,
    end: '^(?=\\S)',
    beginCaptures: {
      1: { name: 'storage.type.step' },
      2: { name: 'entity.name.type.step' },
      3: {
        patterns: [
          {
            begin: '(?<=\\})\\s*(:)',
            end: '$',
            beginCaptures: { 1: { name: 'keyword.operator.type.annotation.tsx' } },
            patterns: [{ include: 'source.tsx#type' }],
          },
          { include: 'source.tsx' },
        ],
      },
    },
    patterns: stepClauses,
  }
}

/**
 * A formula in a step's code, `attempt == $\\cos(#a x)$`, a value written in LaTeX (`writeFormulas` in `packages/step`), with the values `#` puts in it,
 * a quantity, `9.81 m/s^2` (`writeQuantities`), a tolerance, `± 1%` (`findMargins`),
 * or the words of a condition, `not a and technique is sum` (`writeWords`), wherever TypeScript's own rules are, as inside a call's parentheses: in a `.step` file as in a page's block.
 */
export const stepFormula: LanguageRegistration = {
  name: 'step-formula',
  scopeName: 'text.step.formula',
  injectTo: ['source.step', 'source.mdx'],
  injectionSelector: 'L:meta.embedded.expression.step -markup.math -string -comment',
  repository: {},
  patterns: [
    {
      begin: '(?<![\\w$])\\$(?=[^\\s`$][^$`\\n]*\\$)',
      end: '\\$',
      name: 'markup.math.inline.step',
      beginCaptures: { 0: { name: 'constant.character.math.tex' } },
      endCaptures: { 0: { name: 'constant.character.math.tex' } },
      contentName: 'meta.embedded.math.step',
      patterns: [stepEscape, stepValue, { include: 'text.tex.latex' }],
    },
    {
      match:
        '(?<![\\w$.])(\\d{1,3}(?:[ \\u00a0\\u202f]\\d{3})+(?!\\d)|\\d+)((?:\\.\\d+)?(?:e[+-]?\\d+)?)[ \\u00a0\\u202f]+(?!(?:and|as|else|if|in|instanceof|of|or|satisfies)\\b)([A-Za-z]+(?:\\^-?\\d+)?(?:[*/](?:[A-Za-z]+|\\([^()\\s]+\\))(?:\\^-?\\d+)?)*)',
      captures: {
        1: { name: 'constant.numeric.step' },
        2: { name: 'constant.numeric.step' },
        3: { name: 'keyword.other.unit.step' },
      },
    },
    {
      match: '(±)(?:[ \\u00a0\\u202f]*(\\d+(?:\\.\\d+)?)[ \\u00a0\\u202f]*(%)(?!\\s*[\\w$(]))?',
      captures: {
        1: { name: 'keyword.operator.arithmetic.step' },
        2: { name: 'constant.numeric.step' },
        3: { name: 'keyword.other.unit.step' },
      },
    },
    {
      // A value named as a TypeScript keyword is no declaration before a word: `type is dot`.
      match:
        '(?<![\\w$.])(?:type|module|namespace|interface|declare|abstract)(?=\\s+(?:is|and|or)\\b)',
      name: 'variable.other.readwrite.step',
    },
    {
      // `rule needed help`, of an exercise asked `as rule`.
      match: '(?<=[\\w$]\\s+)(needed)\\s+(help)\\b',
      captures: {
        1: { name: 'keyword.control.step' },
        2: { name: 'keyword.control.step' },
      },
    },
    {
      // `mistake again`, any frequent mistake after another, and `is`, before the name it compares with.
      match: '(?<![\\w$.])(mistake)\\s+(again)\\b',
      captures: {
        1: { name: 'variable.other.constant.step' },
        2: { name: 'keyword.control.step' },
      },
    },
    {
      match:
        "(?<=[\\w$)\\]}'\"`]\\s)(is(?:\\s+not)?)\\s+(?:(missing)\\b|([A-Za-z][\\w-]*(?:/[\\w-]+)*)|(?='))",
      captures: {
        1: { name: 'keyword.control.step' },
        2: { name: 'keyword.control.step' },
        3: { name: 'string.unquoted.step' },
      },
    },
    {
      // `zero if product == 0 else positive`, an option right under a condition.
      match:
        "(?<=[\\w$)\\]}'\"]\\s)(else)\\s+(?:([A-Za-z][\\w-]*(?:/[\\w-]+)*)(?![\\w$.(-])|(?='))",
      captures: {
        1: { name: 'keyword.control.step' },
        2: { name: 'string.unquoted.step' },
      },
    },
    {
      match: "(?<=[\\w'-]\\s)if(?=[\\s(])",
      name: 'keyword.control.step',
    },
    {
      match: '(?<![\\w$.])(?:(?:and|or)(?=[\\s(])|not(?=\\s*\\(|\\s+[\\w$\'"`!-]))',
      name: 'keyword.control.step',
    },
  ],
}

/**
 * `.step` files (`packages/step`): TypeScript, with `step` and `fragment` blocks whose clauses are
 * TypeScript (`grade`, `if`, `example`…), names (`if [chain-rule]`) or prose (`say`, a prompt's lines),
 * and prose holds formulas, `$…$`, values, `#name`, in them as in the text, and JSX tags.
 */
export const stepLanguage: LanguageRegistration = {
  name: 'step',
  scopeName: 'source.step',
  fileTypes: ['step'],
  patterns: [
    { include: '#comment' },
    {
      // Below `helpers`, the rest of the file is TypeScript.
      begin: '^(helpers)[ \\t]*$',
      end: '(?!)',
      beginCaptures: { 1: { name: 'storage.type.step' } },
      contentName: 'meta.embedded.block.tsx',
      patterns: [{ include: 'source.tsx' }],
    },
    declaration('step|fragment|exercise|text|data'),
    { include: 'source.tsx' },
  ],
  // A value in Python, `#{a}`, wherever Python's own rules are: in `f(#{a} + epsilon)`, Python's grammar would read
  // a comment from `#` to the end of the line, and never close the call, nor what follows.
  injections: {
    'L:meta.embedded.python.step': { patterns: [python[0]!, pythonValue] },
  },
  repository: {
    pageBody: { patterns: pageClauses },
    // Below its step's clauses, what a page's block declares, as a `.step` file does.
    pageDeclaration: declaration('step|fragment|text'),
    // An exercise of a page's sequence, `Calculator`, its props indented below.
    sequenceEntry: {
      begin: '^([A-Z][\\w.]*)[ \\t]*$',
      end: '^(?=\\S)',
      beginCaptures: { 1: { name: 'entity.name.type.step' } },
      patterns: stepClauses,
    },
    comment: { match: '^\\s*//.*$', name: 'comment.line.double-slash.step' },
    // `code calls np.arange`, `code doesn't match /for /`: what a mistake or a check reads in the student's code.
    codeCheck: {
      match:
        "(?:^\\s+|\\G)(code)\\s+(doesn't\\s+)?(match(?:es)?|calls?|imports?|uses?|defines?)\\b(.*)$",
      captures: {
        1: { name: 'variable.language.step' },
        2: { name: 'keyword.control.step' },
        3: { name: 'keyword.control.step' },
        4: {
          name: 'meta.embedded.expression.step',
          patterns: [{ include: '#sentence' }, { include: 'source.tsx' }],
        },
      },
    },
    // A check's description or a coach's words: text with values, `#name`, and code.
    sentence: {
      patterns: [
        stepEscape,
        stepValue,
        { begin: '`', end: '`', name: 'markup.inline.raw.step', patterns: [stepEscape, stepValue] },
      ],
    },
    // `mistake from wrongQuotients(kind)`: the mistakes a helper gives.
    mistakeFrom: {
      begin: '^\\s+(mistake)\\s+(from)\\b',
      end: '$',
      beginCaptures: { 1: { name: 'keyword.control.step' }, 2: { name: 'keyword.control.step' } },
      contentName: 'meta.embedded.expression.step',
      patterns: [{ include: 'source.tsx' }],
    },
    prose: {
      patterns: [
        { match: '\\\\[`*]', name: 'constant.character.escape.step' },
        {
          begin: '`',
          end: '`',
          name: 'markup.inline.raw.step',
          patterns: [stepEscape, stepValue],
        },
        {
          begin: '\\*\\*',
          end: '\\*\\*',
          name: 'markup.bold.step',
          patterns: [{ include: '#prose' }],
        },
        {
          begin: '\\$\\$',
          end: '\\$\\$',
          name: 'markup.math.block.step',
          beginCaptures: { 0: { name: 'constant.character.math.tex' } },
          endCaptures: { 0: { name: 'constant.character.math.tex' } },
          contentName: 'meta.embedded.math.step',
          patterns: [stepEscape, stepValue, { include: 'text.tex.latex' }],
        },
        {
          begin: '\\$',
          end: '\\$',
          name: 'markup.math.inline.step',
          beginCaptures: { 0: { name: 'constant.character.math.tex' } },
          endCaptures: { 0: { name: 'constant.character.math.tex' } },
          contentName: 'meta.embedded.math.step',
          patterns: [stepEscape, stepValue, { include: 'text.tex.latex' }],
        },
        stepEscape,
        stepValue,
        {
          begin: '(</?)([A-Za-z][\\w.]*)',
          end: '/?>',
          beginCaptures: {
            1: { name: 'punctuation.definition.tag.begin.step' },
            2: { name: 'entity.name.tag.step' },
          },
          endCaptures: { 0: { name: 'punctuation.definition.tag.end.step' } },
          patterns: [
            stepAttribute,
            { match: '[\\w-]+(?==)', name: 'entity.other.attribute-name.step' },
            { match: '"[^"]*"|\'[^\']*\'', name: 'string.quoted.step' },
          ],
        },
      ],
    },
  },
}
