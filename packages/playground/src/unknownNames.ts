import { blankCode } from '@learning/mdx/language'
import { isAllowed } from './components'
import type { Report } from './lintProse'

/**
 * The components a page shows that it neither has without an import, nor imports or declares, such as `<Facotr />`:
 * TypeScript finds them on a computer, but isn't loaded on a phone.
 * A name written anywhere else in the page is taken for one it declares, rather than reported wrongly.
 */
export function findUnknownComponents(source: string): Report[] {
  return [...blankCode(source).matchAll(/<([A-Z]\w*)(?=[\s/>.])/g)].flatMap((match) => {
    const name = match[1]!
    if (name === 'Deck' || isAllowed(name) || new RegExp(`(?<![</\\w.])${name}\\b`).test(source))
      return []
    const start = match.index + 1
    return [
      {
        start,
        end: start + name.length,
        message: `Aucun composant ne s'appelle «\u00a0${name}\u00a0»\u00a0: tapez < pour voir ceux de la plateforme.`,
        severity: 'error' as const,
      },
    ]
  })
}
