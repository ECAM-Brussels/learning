import { parse } from 'acorn'
import { allowed, isAllowed, isDeckPart } from './components'
import { wholeFirstLine, type Issue, type Node, type Position } from './tree'

/** The modules a page may import from, besides those of its components: the frame has them (`Frame.tsx`). */
const MODULES = new Set(['@learning/core', '@learning/components', 'solid-js'])

const isImportable = (module: string) =>
  MODULES.has(module) || Object.values(allowed).some((entry) => entry.module === module)

/** What an `import` line brings that the frame doesn't have, as a message, or none. */
function checkImports(code: string): string | undefined {
  let program
  try {
    program = parse(code, { ecmaVersion: 'latest', sourceType: 'module' })
  } catch {
    // The compiler says what is wrong in it.
    return undefined
  }
  for (const statement of program.body) {
    if (statement.type !== 'ImportDeclaration') continue
    const module = String(statement.source.value)
    if (!isImportable(module)) {
      return `Le bac à sable n'a pas ${module}\u00a0: expr, vector, matrix, tex, createStep et les composants de la plateforme y sont sans import.`
    }
  }
  return undefined
}

/**
 * What a page of the playground holds that the compiler doesn't refuse, but that wouldn't work, as messages at their place:
 * an exercise without an id, or with another's, and a module the frame doesn't have.
 * The editor reports the rest, as TypeScript reads the page's code (`shadow.ts`).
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
      case 'expression':
        return
      case 'element':
        for (const child of node.children) visit(child, insideExercise)
        return
      case 'esm': {
        const message = checkImports(node.value)
        if (message) report(message, node.position)
        return
      }
      case 'component':
        break
    }
    const entry = isAllowed(node.name) ? allowed[node.name] : undefined
    if (!node.written || isDeckPart(node.name) || !entry) {
      for (const child of node.children) visit(child, insideExercise)
      return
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
