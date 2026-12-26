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
 * A value, read as TypeScript, in prose as in a formula: `#fields.length`, `#P.coordinates()`, `#(a + b)`,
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

/**
 * `.step` files (`packages/step`): TypeScript, with `step` and `fragment` blocks whose clauses are
 * TypeScript (`grade`, `when`, `example`…), names (`mistake`, `guide`) or prose (`say`, a prompt's lines),
 * and prose holds formulas, `$…$`, values, `#name`, in them as in the text, and JSX tags.
 */
export const stepLanguage: LanguageRegistration = {
  name: 'step',
  scopeName: 'source.step',
  fileTypes: ['step'],
  patterns: [
    { include: '#comment' },
    {
      // `fragment breakDown: { … }` gives the type of the scope it reads.
      begin: '^(step|fragment)\\b\\s*(\\w+)?(.*)$',
      end: '^(?=\\S)',
      beginCaptures: {
        1: { name: 'storage.type.step' },
        2: { name: 'entity.name.type.step' },
        3: { patterns: [{ include: 'source.tsx' }] },
      },
      patterns: [
        { include: '#comment' },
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
          match: '^\\s+(name|skill)\\s+(\\S+)',
          captures: { 1: { name: 'keyword.control.step' }, 2: { name: 'string.unquoted.step' } },
        },
        {
          // `mistake trig-sign from comesFrom` names the case that the helper makes;
          // `mistake from distance.lengths` takes a case as it is.
          match:
            '^\\s+(mistake|guide|branch|explain)(?:\\s+(?!from\\b)([\\w-]+))?(?:\\s+(from)\\s+([\\w.]+))?\\s*$',
          captures: {
            1: { name: 'keyword.control.step' },
            2: { name: 'entity.name.function.step' },
            3: { name: 'keyword.control.step' },
            4: { name: 'entity.name.function.step' },
          },
        },
        {
          match: '^\\s+(prompt|feedback|scaffold|choose|move on)\\s*$',
          captures: { 1: { name: 'keyword.control.step' } },
        },
        stepCode(
          'data|inputs|options|grade|answer|accept|given|when|possible if|if|else|example|migration|again|use|each',
        ),
        // `ask Root { expr } as root` asks a step; `ask Tu avais…` is the feedback's question.
        stepCode('ask(?=\\s+[A-Z]\\w*\\s*(?:[{(]|$))'),
        {
          begin: '^\\s+(say|show|tell again|tell|hint|choice|tip|ask|attempt)\\b',
          end: '$',
          beginCaptures: { 1: { name: 'keyword.control.step' } },
          patterns: [{ include: '#prose' }],
        },
        { begin: '^\\s+(?=\\S)', end: '$', patterns: [{ include: '#prose' }] },
      ],
    },
    { include: 'source.tsx' },
  ],
  repository: {
    comment: { match: '^\\s*//.*$', name: 'comment.line.double-slash.step' },
    prose: {
      patterns: [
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
