// What the prose rules look for in French text, apart from ESLint, Node and the site's files:
// the playground's editor checks a page's text with them too (`lint.ts`), and the site's image copies them with this package.

export const NARROW = '\u202F'
export const NBSP = '\u00A0'

// Only the space before the mark is checked, and only when the mark ends a word (followed by a
// space or the end of the text), so that URLs, times and `a:b` in JSX text are left alone.
export const frenchSpace = () =>
  /([\p{L}\p{N}).»*_]?)(?<![ \t\n\u00A0\u202F])([ \t\n\u00A0\u202F]*)([?!;:])(?=\s|$)/gu

/** The space a mark takes before it. */
export const expectedSpace = (mark) => (mark === ':' ? NBSP : NARROW)

export const spaceNames = {
  [NBSP]: 'no-break space (U+00A0)',
  [NARROW]: 'narrow no-break space (U+202F)',
}

export const describeSpace = (space) =>
  !space
    ? 'no space'
    : space === NBSP
      ? 'a no-break space'
      : space === NARROW
        ? 'a narrow no-break space'
        : 'a normal space'

/**
 * The words for people that French text on the site names most, and their inclusive ending.
 * Words that also name a thing or a set phrase, such as `lecteur` (a player) or `nom d'utilisateur`, are left out.
 */
const endings = { étudiant: 'e', enseignant: 'e', professeur: 'e', administrateur: 'rice' }

// Followed by a middle dot, the word is inclusive already; by `@`, it is an address.
const masculineWord = () =>
  new RegExp(
    `(?<![\\p{L}\\p{N}_@#./-])(${Object.keys(endings).join('|')})(s?)(?![\\p{L}\\p{N}_·@])`,
    'giu',
  )

/** The feminine beside the masculine, as in `une enseignante ou un enseignant`, is inclusive too. */
const feminine = {
  étudiant: /étudiantes?/i,
  enseignant: /enseignantes?/i,
  professeur: /professeures?/i,
  administrateur: /administratrices?/i,
}

/**
 * The masculine words of a text that names people, each where it is and what to write instead.
 * @param {string} text
 * @returns {Generator<{ index: number, found: string, inclusive: string }>}
 */
export function* findMasculine(text) {
  for (const match of text.matchAll(masculineWord())) {
    const [found, word, plural] = match
    const key = word.toLowerCase()
    if (feminine[key].test(text)) continue
    yield { index: match.index, found, inclusive: `${word}·${endings[key]}${plural}` }
  }
}
