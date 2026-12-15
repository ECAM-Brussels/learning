/**
 * Respellings that make a voice read mathematics right, applied to what it says, never to the captions.
 * They respell words rather than write phonemes, which each voice notes its own way.
 */

const numbers = [
  'zéro',
  'un',
  'une',
  'deux',
  'trois',
  'quatre',
  'cinq',
  'six',
  'sept',
  'huit',
  'neuf',
  'dix',
  'onze',
  'douze',
  'treize',
  'quatorze',
  'quinze',
  'seize',
  'vingt',
  'trente',
  'quarante',
  'cinquante',
  'soixante',
  'cent',
  'mille',
]
/** A term of a sum as said: a letter, a number, or the end of a power, `a carré`. */
const term = String.raw`(?:\p{L}|\d+(?:[.,]\d+)?|${numbers.join('|')}|carré|cube)`
/** The first of the private characters that stand for a sentence's marks while it's respelled, up to U+E7FF. */
export const markStart = 0xe000
const markCharacters = String.raw`\u{E000}-\u{E7FF}`

/**
 * "Plus" between two terms is the sum, /plys/, but voices read it as in "ne… plus", /ply/:
 * « a plus b », « x carré plus trois ». « plus grand », « n'a plus de » don't change.
 */
const sum = new RegExp(
  String.raw`(?<=(?<![\p{L}\p{N}'’])${term}\s+[${markCharacters}]*)plus(?=\s+[${markCharacters}]*${term}(?![\p{L}\p{N}]))`,
  'gu',
)

export const pronounceMath = (speech: string) => speech.replace(sum, 'plusse')
