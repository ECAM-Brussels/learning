import { tex, type Random } from '@learning/core'
import type { JSX } from '@solidjs/web'
import { range, round, uniq, without } from 'es-toolkit'

// Rounds away binary noise such as 1.5999999999999999, so that keys stay stable.
export const fmt = (x: number) => String(round(x, 10))

export const nonZero = (random: Random, min: number, max: number) =>
  random.sample(without(range(min, max + 1), 0))

export const list = (xs: number[]) => `[${xs.map(fmt).join(', ')}]`

export function numbers(answer: number, distractors: number[]) {
  return texChoices(fmt(answer), distractors.map(fmt))
}

export function texChoices(answer: string, distractors: string[]) {
  return choices(answer, distractors, (key) => tex`${key}`)
}

export function codeChoices(answer: string, distractors: string[]) {
  return choices(answer, distractors, (key) => (key === 'Une erreur' ? key : <code>{key}</code>))
}

export function choices(
  answer: string,
  distractors: string[],
  display: (key: string) => JSX.Element,
) {
  const keys = uniq([answer, ...distractors]).slice(0, 4)
  return {
    answer,
    choices: Object.fromEntries(keys.map((key) => [key, () => display(key)])),
    shuffle: true,
  }
}

export const dual = (real: number, eps: number, symbol = '\\epsilon') =>
  `${fmt(real)} ${eps < 0 ? '-' : '+'} ${fmt(Math.abs(eps))} ${symbol}`
