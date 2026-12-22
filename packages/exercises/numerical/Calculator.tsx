import { Attempt, Boundary, CheckMark, Question } from '@learning/components'
import { createDerivedStep, Exercise, expr, omitFromJSON, tex } from '@learning/core'
import { python } from '@learning/repl'
import { createMemo, For, Show } from 'solid-js'
import * as v from 'valibot'
import { PythonCode, PythonMistake } from '../python/Code'
import { writes, type CodeChecks, type Expect, type Mistakes } from '../python/mistakes'

/** The very float Python computes, returned or printed: the exercise is about how floats are rounded. */
const result = (
  expect: Expect,
  data: { answer: number | string; mistakes?: Record<string, number | string> | undefined },
) => expect.toShow(data.answer, { error: 0, mistakes: data.mistakes })

/** What students get wrong in typing a calculation, from the data of the question: `prompt`, in LaTeX, and `answer`. */
const calculatorMistakes = (
  data: { prompt: string; answer: number | string; inexact?: string[]; rounded?: boolean },
  checks: CodeChecks,
): Mistakes => {
  const code = (regex: RegExp) => writes(checks, regex)
  const complex = typeof data.answer === 'string' && data.answer.includes('j')
  return {
    ...(complex
      ? {
          'Le nombre imaginaire `i` s’écrit `1j` en Python, le chiffre collé à `j`\u00a0: `2j` pour 2i.':
            code(/(?<![\w.])(\d+(\.\d+)?)?i(?![\w(])|(?<![\w.])j(?![\w(])/),
          'Fais faire le calcul à Python avec le nombre imaginaire, qui s’écrit `1j`.':
            code(/^[^j]*$/),
          'Sans parenthèses, `**` ne s’applique qu’au dernier terme\u00a0: mets la somme entre parenthèses, `(3 + 2j)**5`.':
            code(/[\dj]\s*[-+]\s*[\d.]*j\s*\*\*/),
        }
      : {}),
    '`**` passe avant `/`\u00a0: `5**1/3` calcule 5¹ ÷ 3. Mets l’exposant entre parenthèses, `5**(1/3)`.':
      code(/\*\*\s*1\s*\/\s*\d/),
    ...(data.prompt.includes('log_{10}')
      ? {
          '`math.log` calcule le logarithme naturel ln\u00a0: le logarithme en base 10 s’écrit `math.log10`.':
            code(/\blog\s*\(/),
        }
      : {}),
    ...(data.inexact !== undefined || data.rounded
      ? {
          'Écris le calcul lui-même\u00a0: c’est Python qui doit le faire, même s’il ne tombe pas juste.':
            code(/^[^-+*/]*$/),
        }
      : {}),
  }
}

/**
 * Exact decimal value of the double closest to `number`,
 * formatted like Python's `str(Decimal(number))`.
 *
 * Every finite double is `m * 2^e` with integer `m` and `e`.
 * When `e < 0`, this equals `m * 5^-e / 10^-e`, which has a finite decimal expansion.
 */
export function getRep(number: string | number) {
  const x = typeof number === 'number' ? number : Number.parseFloat(number)
  if (!Number.isFinite(x)) return Number.isNaN(x) ? 'NaN' : x > 0 ? 'Infinity' : '-Infinity'
  const view = new DataView(new ArrayBuffer(8))
  view.setFloat64(0, x)
  const bits = view.getBigUint64(0)
  const sign = bits >> 63n ? '-' : ''
  const biasedExponent = Number((bits >> 52n) & 0x7ffn)
  const fraction = bits & ((1n << 52n) - 1n)
  let mantissa = biasedExponent === 0 ? fraction : fraction | (1n << 52n)
  let exponent = (biasedExponent === 0 ? 1 : biasedExponent) - 1075
  if (mantissa === 0n) return `${sign}0`
  while (exponent < 0 && (mantissa & 1n) === 0n) {
    mantissa >>= 1n
    exponent++
  }
  // Decimal coefficient and exponent: value = digits * 10^exp10
  const digits =
    exponent >= 0
      ? (mantissa << BigInt(exponent)).toString()
      : (mantissa * 5n ** BigInt(-exponent)).toString()
  const exp10 = exponent >= 0 ? 0 : exponent
  // Python's Decimal.__str__: plain notation unless the number is very small
  const leftDigits = exp10 + digits.length
  const dotPlace = exp10 <= 0 && leftDigits > -6 ? leftDigits : 1
  let rep: string
  if (dotPlace <= 0) rep = `0.${'0'.repeat(-dotPlace)}${digits}`
  else if (dotPlace >= digits.length) rep = digits + '0'.repeat(dotPlace - digits.length)
  else rep = `${digits.slice(0, dotPlace)}.${digits.slice(dotPlace)}`
  const shownExponent = leftDigits - dotPlace
  return (
    sign + rep + (shownExponent !== 0 ? `E${shownExponent > 0 ? '+' : ''}${shownExponent}` : '')
  )
}

export const Calculator = createDerivedStep(PythonCode, {
  schema: {
    prompt: v.string(),
    answer: v.union([v.number(), v.string()]),
    inexact: v.optional(v.array(v.string())),
    rounded: v.optional(v.boolean()),
    /**
     * The frequent mistakes of this calculation, from the most frequent, before those of any calculation:
     * what the coach says, keyed to the wrong answer that makes it, written as `answer` is.
     */
    mistakes: omitFromJSON(v.optional(v.record(v.string(), v.union([v.number(), v.string()])))),
  },
  data: (props) => ({
    prompt: <p>Utilisez Python pour calculer {tex`${props.prompt}`}</p>,
    tests: (expect) => ({ 'Résultat final': result(expect, props) }),
  }),
  skill: (data) =>
    data.inexact !== undefined || data.rounded ? 'python/floating-point' : 'python/expressions',
  children: (props) => (
    <Show when={props.data.inexact !== undefined || props.data.rounded}>
      <Exercise
        schema={{ data: {}, inputs: { attempt: 'expr' } }}
        data={{}}
        prompt={(ctx) => (
          <>
            <p>Quel aurait dû être le résultat{'\u202f'}?</p>
            <Attempt>
              {tex`${props.data.prompt} =`} {ctx.fields.attempt}
            </Attempt>
          </>
        )}
        grade={(ctx) => ctx.inputs.attempt.isEqual(props.data.prompt)}
        feedback={(ctx) => {
          return (
            <>
              <Show when={!ctx.correct}>
                <p>On vérifie que</p>
                {tex`${props.data.prompt} = ${expr(props.data.prompt).simplify()}`}
              </Show>
              <Question>Pourquoi la réponse de Python est-elle incorrecte{'\u202f'}?</Question>
              <Show when={props.data.rounded}>
                <p>
                  Pour les nombres <strong>non entiers</strong>, Python travaille avec une précision
                  d'environ <strong>15 chiffres significatifs</strong>.
                </p>
              </Show>
              <Show when={props.data.inexact?.length}>
                <p>
                  Puisque l'ordinateur utilise le <strong>binaire</strong>, certains des nombres du
                  code ont été remplacés par des <strong>approximations</strong>. Dans ce cas-ci
                  {'\u00a0'}:
                </p>
                <table class="mx-auto my-4">
                  <thead>
                    <tr class="border-b border-gray-200">
                      <th class="px-4 text-right">Nombre entré</th>
                      <th class="px-4 text-left">
                        Nombre réellement utilisé par <code>Python</code>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    <Boundary>
                      <For each={props.data.inexact}>
                        {(n) => (
                          <tr>
                            <td class="px-4 py-2">{tex`${n}`}</td>
                            <td class="px-4 py-2">
                              <code>{getRep(n)}</code>
                            </td>
                          </tr>
                        )}
                      </For>
                    </Boundary>
                  </tbody>
                </table>
                <p>
                  {props.data.inexact!.length > 1
                    ? 'Ces approximations se propagent'
                    : 'Cette approximation se propage'}{' '}
                  ensuite dans les calculs. Nous verrons cela plus en détail plus tard.
                </p>
              </Show>
            </>
          )
        }}
      />
    </Show>
  ),
  feedback: (ctx) => {
    const verdict = createMemo(async () => result(python.expect(ctx.inputs.code), ctx.data)(), {
      name: 'calculator-verdict',
    })
    return (
      <Show
        when={!ctx.correct}
        fallback={
          <p>
            Correct{'\u202f'}! <CheckMark value={true} />
          </p>
        }
      >
        <p>
          La réponse est incorrecte. <CheckMark value={false} />
        </p>
        <PythonMistake
          code={ctx.inputs.code}
          tests={[verdict()]}
          mistakes={(code) => calculatorMistakes(ctx.data, code)}
        />
      </Show>
    )
  },
  name: 'numerical/Calculator',
})
