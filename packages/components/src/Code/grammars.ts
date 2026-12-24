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
