import { parse } from 'acorn'
import { allowed, isAllowed, isDeckPart } from './components'
import { readLiteral } from './literal'
import { wholeFirstLine, type Issue, type Node, type Position } from './tree'

/** What a page may import, besides the components it may use: `tex`, for formulas written `` {tex`…`} ``. */
const importable = new Set(['@learning/core:tex'])

const listAllowed = () =>
  Object.keys(allowed)
    .filter((name) => !name.includes('.') && allowed[name]!.snippet)
    .join(', ')

/** What a line of `import` or `export` brings that the playground refuses, as a message, or none. */
function checkEsm(code: string): string | undefined {
  let program
  try {
    program = parse(code, { ecmaVersion: 'latest', sourceType: 'module' })
  } catch {
    return 'Cette ligne ne peut pas être lue comme un import.'
  }
  for (const statement of program.body) {
    if (statement.type !== 'ImportDeclaration') {
      return 'Une page du bac à sable ne définit rien en JavaScript\u00a0: écrivez-la en Markdown, avec les composants de la plateforme.'
    }
    const module = String(statement.source.value)
    for (const specifier of statement.specifiers) {
      const imported =
        specifier.type === 'ImportSpecifier' && specifier.imported.type === 'Identifier'
          ? specifier.imported.name
          : undefined
      const name = specifier.local.name
      const entry = imported === name && isAllowed(name) ? allowed[name] : undefined
      if (entry?.module === module || importable.has(`${module}:${name}`)) continue
      return `Le bac à sable n'importe que les composants de la plateforme sous leur nom (${name} de ${module} ne l'est pas).`
    }
  }
  return undefined
}

/**
 * What a page of the playground holds that it can't show, as messages at their place:
 * `{…}` expressions, `export`, components it doesn't know and attributes that aren't values written as they are.
 * The renderer refuses them too (`Render.tsx`): this only says why, in the editor.
 */
export function checkPage(nodes: readonly Node[]): Issue[] {
  const issues: Issue[] = []
  const report = (
    message: string,
    position: Position | undefined,
    severity: Issue['severity'] = 'error',
  ) => issues.push({ message, position: position ?? wholeFirstLine, severity })
  // An id names the answers of an exercise in its page: two exercises with one id would share them.
  const ids = new Set<string>()

  const visit = (node: Node, insideExercise: boolean) => {
    switch (node.type) {
      case 'text':
        return
      case 'element':
        for (const child of node.children) visit(child, insideExercise)
        return
      case 'expression':
        report(
          "Le bac à sable ne calcule pas d'expressions {…}\u00a0: écrivez une formule entre $…$, ou tex`…` sans ${…}.",
          node.position,
        )
        return
      case 'esm': {
        const message = checkEsm(node.value)
        if (message) report(message, node.position)
        return
      }
      case 'component':
        break
    }
    if (!node.written || isDeckPart(node.name)) {
      for (const child of node.children) visit(child, insideExercise)
      return
    }
    const entry = isAllowed(node.name) ? allowed[node.name] : undefined
    if (!entry) {
      report(
        /^[a-z]/.test(node.name) || node.name === ''
          ? `Le bac à sable n'accepte pas de balise HTML (<${node.name}>)\u00a0: mettez en page en Markdown, ou avec :::div[…].`
          : `${node.name} n'est pas un composant du bac à sable. Vous pouvez utiliser\u00a0: ${listAllowed()}.`,
        node.position,
      )
      return
    }
    for (const attribute of node.attributes) {
      if (attribute.name === undefined) {
        report(
          "Le bac à sable ne prend pas d'attributs {...…}\u00a0: écrivez chacun.",
          node.position,
        )
      } else if (attribute.expression !== undefined) {
        const read = readLiteral(attribute.expression)
        if ('error' in read) report(`${attribute.name}\u00a0: ${read.error}`, node.position)
      }
    }
    const id = node.attributes.find((attribute) => attribute.name === 'id')
    const named = node.name === 'Sequence' ? 'la série' : "l'exercice"
    if ((entry.step && !insideExercise) || node.name === 'Sequence') {
      if (!id) {
        report(
          `Donnez un id à ${named} (id="…"), qui nomme ses réponses dans la page.`,
          node.position,
        )
      } else if (id.text !== undefined && ids.has(id.text)) {
        report(
          `Un autre exercice de la page a déjà l'id « ${id.text} »\u00a0: donnez-en un autre à ${named}, ou ils partageront leurs réponses.`,
          node.position,
        )
      } else if (id.text !== undefined) {
        ids.add(id.text)
      }
    }
    const exercise = insideExercise || entry.step === true || node.name === 'Sequence'
    for (const child of node.children) visit(child, exercise)
  }
  for (const node of nodes) visit(node, false)
  return issues
}

/** The written components of a page, each with the attributes it is given. */
function* findComponents(nodes: readonly Node[]): Generator<Extract<Node, { type: 'component' }>> {
  for (const node of nodes) {
    if (node.type === 'component' && node.written) yield node
    if (node.type === 'component' || node.type === 'element') yield* findComponents(node.children)
  }
}

/** Attributes that the components a page uses don't take, once loaded, as warnings. */
export async function checkProps(nodes: readonly Node[]): Promise<Issue[]> {
  const issues: Issue[] = []
  for (const node of findComponents(nodes)) {
    if (!isAllowed(node.name)) continue
    const props = await allowed[node.name]!.props()
    if (!props) continue
    for (const { name } of node.attributes) {
      if (name === undefined || props.includes(name)) continue
      issues.push({
        message: `${node.name} ne prend pas ${name}${props.length ? `\u00a0; il prend ${props.join(', ')}` : ''}.`,
        position: node.position ?? wholeFirstLine,
        severity: 'warning',
      })
    }
  }
  return issues
}
