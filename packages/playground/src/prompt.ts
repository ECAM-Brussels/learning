import { uniqBy } from 'es-toolkit'
import type { EditorError } from './editorErrors'
import type { Issue, StepFile } from './tree'

/** A page of the playground, as its author asks an assistant about it. */
export type AskedPage = { source: string; files: readonly StepFile[] }

/** A fence longer than any the code holds. */
function fence(language: string, code: string) {
  const longest = Math.max(3, ...(code.match(/`{3,}/g) ?? []).map((ticks) => ticks.length))
  const ticks = '`'.repeat(longest + 1)
  return `${ticks}${language}\n${code.trimEnd()}\n${ticks}`
}

const writePage = ({ source, files }: AskedPage) =>
  [
    `La page\u00a0:\n\n${fence('mdx', source)}`,
    ...files.map((file) => `Le fichier ${file.name}\u00a0:\n\n${fence('step', file.source)}`),
  ].join('\n\n')

const writeIssues = (issues: readonly Issue[]) =>
  issues
    .map(
      ({ file, position, message }) =>
        `- ${file ?? 'La page'}, ligne ${position.line}\u00a0: ${message}`,
    )
    .join('\n')

const answerRules = `Réponds avec le contenu complet de la page, et de chaque fichier \`.step\` que tu changes ou ajoutes, chacun dans un bloc de code à lui, précédé de son nom\u00a0: je les collerai à la place des miens.`

/**
 * The errors of a page and its files, those the server found (`issues`) and those each editor found itself, once each:
 * the language server of `.step` files finds the compiler's too.
 */
export function listErrors(
  issues: readonly Issue[],
  page: readonly EditorError[],
  files: readonly { name: string; errors: readonly EditorError[] }[],
): Issue[] {
  const all: Issue[] = [
    ...issues.filter(({ severity }) => severity === 'error'),
    ...page.map((error) => ({ ...error, severity: 'error' as const })),
    ...files.flatMap(({ name, errors }) =>
      errors.map((error) => ({ ...error, severity: 'error' as const, file: name })),
    ),
  ]
  return uniqBy(all, ({ file, position, message }) =>
    JSON.stringify([file, position.line, message]),
  )
}

/**
 * What « Demander à une IA » copies, for any assistant: how pages are written (`guide`, `writeGuide`),
 * the page as it is, and, last, where its author writes what they want.
 */
export const writePrompt = (guide: string, page: AskedPage) =>
  [
    `Aide-moi à écrire une page de cours et ses exercices. Voici d'abord comment ils s'écrivent, puis ma page, et enfin ma demande.`,
    `<guide>\n${guide.trim()}\n</guide>`,
    writePage(page),
    `${answerRules} N'emploie que ce que montre le guide. Écris en français, sauf si ma page ou ma demande est dans une autre langue, avec l'écriture inclusive (« étudiant·e »). Si ma demande n'est pas claire, pose-moi d'abord une question.`,
    `Ma demande\u00a0: `,
  ].join('\n\n')

/**
 * What « Copier les erreurs pour l'IA » copies, to paste in the same conversation:
 * what is wrong in the page (`listErrors`), and what it says when it fails as it runs.
 */
export const writeErrors = (
  page: AskedPage,
  errors: readonly Issue[],
  runError: string | undefined,
) =>
  [
    'La page a des erreurs\u00a0:',
    ...(errors.length > 0 ? [writeIssues(errors)] : []),
    ...(runError === undefined ? [] : [`Quand elle s'affiche\u00a0: ${runError}`]),
    writePage(page),
    `Corrige-les. ${answerRules}`,
  ].join('\n\n')
