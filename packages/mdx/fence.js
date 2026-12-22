// @ts-check
// JavaScript rather than TypeScript: ESLint imports it (`.remarkrc.js`, through `issues.js`), in whichever Node the editor runs.

/** The fences of a framework's component, and the language `Code` takes for each. */
const jsLangs = /** @type {Record<string, string>} */ ({
  tsx: 'tsx',
  jsx: 'jsx',
  ts: 'typescript',
  typescript: 'typescript',
  js: 'javascript',
  javascript: 'javascript',
})

/**
 * The options a code block takes after its language, `true` for a word and `string` for `name="value"`.
 * `run` is the word that makes a Python block run; a JavaScript block runs with `framework`.
 */
const options = /** @type {Record<'python' | 'js', Record<string, true | string>>} */ ({
  python: { run: true, math: true, highlight: '', manual: true, side: true },
  js: { framework: '', root: '', highlight: '', manual: true, side: true },
})

/**
 * @typedef {object} Fence
 * @property {boolean} runs Whether the block is an editor that runs, rather than highlighted code.
 * @property {Record<string, unknown>} props The props of `Code`, for a block that runs.
 * @property {string[]} issues What is wrong with its options, which the pipeline leaves out and `issues.js` reports.
 */

/**
 * What a code block's options (its `meta`, after the language) ask for.
 *
 * @param {string | null | undefined} lang
 * @param {string | null | undefined} meta
 * @param {string} value The code
 * @returns {Fence}
 */
export function readFence(lang, meta, value) {
  /** @type {string[]} */
  const issues = []
  /** @type {Map<string, string | true>} */
  const given = new Map()
  const pair = /\s*([A-Za-z][\w-]*)(?:="([^"]*)")?\s*/y
  const source = meta ?? ''
  while (pair.lastIndex < source.length) {
    const start = pair.lastIndex
    const match = pair.exec(source)
    if (!match) {
      issues.push(
        `Can't read \`${source.slice(start).trim()}\`: write words, such as \`run\`, or \`name="value"\``,
      )
      break
    }
    const [, name = '', value] = match
    if (given.has(name)) issues.push(`\`${name}\` is given twice`)
    given.set(name, value ?? true)
  }

  const kind = lang === 'python' ? 'python' : lang && lang in jsLangs ? 'js' : undefined
  /** @type {Record<string, true | string>} */
  const allowed = kind ? options[kind] : {}
  for (const [name, value] of given) {
    if (!(name in allowed)) {
      if (name === 'run' && kind === 'js') {
        issues.push(
          'A JavaScript block runs with `framework="solid"` or `framework="react"`, not `run`',
        )
      } else if (name === 'run' && (lang === 'py' || lang === 'python3')) {
        issues.push(`Write \`python run\`: only a \`python\` block runs`)
      } else {
        const names = Object.keys(allowed)
        issues.push(
          `\`${name}\` is not an option of a code block in ${lang ? `\`${lang}\`` : 'no language'}` +
            (names.length
              ? `: it takes ${names.map((n) => `\`${n}\``).join(', ')}`
              : ', which takes none'),
        )
      }
    } else if (allowed[name] === true && value !== true) {
      issues.push(`\`${name}\` is a word, without a value`)
    } else if (allowed[name] !== true && value === true) {
      issues.push(`\`${name}\` takes a value, \`${name}="…"\``)
    }
  }

  const flag = (/** @type {string} */ name) => given.get(name) === true
  const text = (/** @type {string} */ name) => {
    const value = given.get(name)
    return typeof value === 'string' ? value : undefined
  }
  const framework = text('framework')
  if (framework !== undefined && framework !== 'solid' && framework !== 'react') {
    issues.push('`framework` is "solid" or "react"')
  }
  const runs =
    kind === 'python'
      ? flag('run')
      : kind === 'js' && (framework === 'solid' || framework === 'react')
  if (kind && !runs) {
    const needs = kind === 'python' ? '`run`' : '`framework="…"`'
    for (const name of ['math', 'root', 'highlight', 'manual', 'side'].filter((n) =>
      given.has(n),
    )) {
      if (name in allowed)
        issues.push(`\`${name}\` only applies to a block that runs, with ${needs}`)
    }
  }

  // Lines after `#| hidden` run after the student's code but aren't shown.
  const lines = value.split('\n')
  const marker = kind === 'python' ? lines.findIndex((line) => line.trim() === '#| hidden') : -1
  if (kind === 'python' && marker !== -1 && !runs) {
    issues.push('`#| hidden` only hides lines of a block that runs, `python run`: here it is shown')
  }
  const shown = marker === -1 ? value : lines.slice(0, marker).join('\n')
  const hidden = marker === -1 ? undefined : lines.slice(marker + 1).join('\n')

  const highlight = readLines(text('highlight') ?? '', shown.split('\n').length, issues)
  if (!runs) return { runs: false, props: {}, issues }
  const root = text('root')
  const shared = {
    highlight,
    mode: flag('manual') ? 'manual' : 'automatic',
    ...(flag('side') ? { layout: 'side' } : {}),
  }
  return {
    runs: true,
    props:
      kind === 'js'
        ? {
            lang: jsLangs[lang ?? ''],
            children: value,
            run: true,
            framework,
            ...(root ? { root } : {}),
            ...shared,
          }
        : {
            lang,
            children: shown,
            ...(hidden ? { hidden } : {}),
            run: true,
            math: flag('math'),
            ...shared,
          },
    issues,
  }
}

/**
 * The lines `highlight="1,4-6"` lists, each between 1 and `count`.
 *
 * @param {string} list
 * @param {number} count
 * @param {string[]} issues
 */
function readLines(list, count, issues) {
  /** @type {number[]} */
  const lines = []
  if (!list.trim()) return lines
  for (const item of list.split(',')) {
    const [, from, to] = /^\s*(\d+)(?:\s*-\s*(\d+))?\s*$/.exec(item) ?? []
    const start = Number(from)
    const end = to === undefined ? start : Number(to)
    if (!from || start < 1 || end < start || end > count) {
      issues.push(
        `\`highlight\` lists lines between 1 and ${count}, such as "2,4-6": \`${item.trim()}\` is not`,
      )
      continue
    }
    for (let line = start; line <= end; line++) lines.push(line)
  }
  return lines
}
