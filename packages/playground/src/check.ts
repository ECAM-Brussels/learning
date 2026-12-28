import { parse } from 'acorn'
import { allowed, isAllowed, isDeckPart } from './components'
import { wholeFirstLine, type Issue, type Node, type Position, type StepFile } from './tree'

/**
 * The modules a page may import from, besides those of its components and its `.step` files:
 * the frame has them (`Frame.tsx`), and `valibot`, which the code of a `.step` file imports.
 */
const MODULES = new Set(['@learning/core', '@learning/components', 'solid-js', 'valibot'])

/**
 * What the frame has no module for, as a message, or none:
 * `files` are the names of the page's `.step` files, which it and they import as `./Factor.step`.
 */
export function checkImport(module: string, files: readonly string[]): string | undefined {
  if (MODULES.has(module) || Object.values(allowed).some((entry) => entry.module === module))
    return undefined
  if (module.startsWith('./')) {
    if (files.includes(module.slice(2))) return undefined
    return module.endsWith('.step')
      ? `La page n'a pas de fichier ${module.slice(2)}\u00a0: ajoutez-le avec «\u00a0+\u00a0», au-dessus de l'éditeur.`
      : `Le bac à sable n'importe que les fichiers .step de la page, comme './Exercice.step'.`
  }
  return `Le bac à sable n'a pas ${module}\u00a0: expr, vector, matrix, tex, createStep et les composants de la plateforme y sont sans import.`
}

/** What an `import` line brings that the frame doesn't have, as a message, or none. */
function checkImports(code: string, files: readonly string[]): string | undefined {
  let program
  try {
    program = parse(code, { ecmaVersion: 'latest', sourceType: 'module' })
  } catch {
    // The compiler says what is wrong in it.
    return undefined
  }
  for (const statement of program.body) {
    if (statement.type !== 'ImportDeclaration') continue
    const message = checkImport(String(statement.source.value), files)
    if (message) return message
  }
  return undefined
}

/**
 * What a page of the playground holds that the compiler doesn't refuse, but that wouldn't work, as messages at their place:
 * an exercise without an id, or with another's, and a module the frame doesn't have,
 * `files` being the names of the page's `.step` files.
 * The editor reports the rest, as TypeScript reads the page's code (`shadow.ts`).
 */
export function checkPage(nodes: readonly Node[], files: readonly string[] = []): Issue[] {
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
        const message = checkImports(node.value, files)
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

/**
 * What a `.step` file of a page imports that the frame doesn't have, at its place:
 * `files` are the names of the page's files, which it may import as the page does.
 */
export function checkStepFile(file: StepFile, files: readonly string[]): Issue[] {
  const issues: Issue[] = []
  for (const match of file.source.matchAll(/^import\s(?:[^'"]*?\sfrom\s*)?(['"])([^'"\n]+)\1/gm)) {
    const module = match[2]!
    const message = checkImport(module, files)
    if (!message) continue
    const end = match.index + match[0].length
    const start = end - module.length - 2
    const before = file.source.slice(0, start).split('\n')
    const line = before.length
    const column = before.at(-1)!.length + 1
    issues.push({
      message,
      position: { line, column, endLine: line, endColumn: column + module.length + 2 },
      severity: 'error',
      file: file.name,
    })
  }
  return issues
}
