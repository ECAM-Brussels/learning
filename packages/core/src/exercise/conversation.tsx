import { fireEvent, render, waitFor } from '@solidjs/testing-library'
import type { JSX } from '@solidjs/web'
import { flush, Loading } from 'solid-js'
import { symapiIdle } from '../../symapi.replay'
import { findStep } from './base'

/**
 * Text compared as written, spaces and braces left out:
 * formulas show as their LaTeX, which varies in them, `x^{2} - 81` as `x^2-81`.
 */
export const squeeze = (text: string | null) => (text ?? '').replace(/[\s{}]+/g, '')

/** An answer's values: one per field, in order, or by the names of the step's inputs. */
type Values = string[] | Record<string, string>
type Field =
  | HTMLInputElement
  | { name: string; choices: HTMLInputElement[] }
  | { name: string; parts: HTMLInputElement[] }
const asValues = (values: string[] | [Record<string, string>]): Values =>
  typeof values[0] === 'object' ? values[0] : (values as string[])

/**
 * Drives a step and its remediation in a test, as a student would:
 * answer the step waiting for an answer, then check which step comes next and what the page says.
 * Load `test.mocks` first, for the fields and the server functions,
 * whose mock shows a formula as its LaTeX.
 * SymAPI's answers come from the package's contract (`bun run test:record`):
 * every method first waits for SymAPI to answer what it was asked,
 * so that recording and replaying make the same requests.
 *
 * It hands back steps and text, never elements, and its errors show the page's text, not its DOM:
 * a failing matcher on a happy-dom element, or a dump of a large DOM, can exhaust memory.
 *
 * @example
 * const student = converse(() => <Factor id="factor" expr="x^2 - 5x + 6" />)
 * await student.answer('(x + 2)(x + 3)')
 * expect(await student.waiting()).toBe(Root)
 * await student.sees('Détermine une racine de x^2 - 5x + 6')
 */
export function converse(ui: () => JSX.Element, options: { timeout?: number } = {}) {
  const timeout = options.timeout ?? 4000
  // Inside a Loading boundary, as on a page: one around steps that wait for data.
  render(() => <Loading>{ui()}</Loading>)
  const page = () => document.body.textContent

  /** The text nodes of the page, with their text, as they were when the last answer was submitted. */
  let before = new Map<Text, string>()
  const textNodes = () => {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    const nodes: Text[] = []
    while (walker.nextNode()) nodes.push(walker.currentNode as Text)
    return nodes
  }
  const markAnswered = () => {
    before = new Map(textNodes().map((node) => [node, node.data]))
  }
  /** What the page shows that it didn't when the last answer was submitted: everything before any. */
  const fresh = () =>
    textNodes()
      .filter((node) => before.get(node) !== node.data)
      .map((node) => node.data)
      .join('')

  /**
   * The fields of a step to fill: its inputs, but its choices (radio buttons, checkboxes) as one field,
   * named by their `data-field` and answered with the keys of those to tick (`data-choice`), separated by commas,
   * or with the text of the one to tick,
   * and the parts of one answer, such as a point's coordinates (`data-part`), as one field answered with them
   * separated by semicolons, `-1 ; 6`.
   */
  const fields = (form: HTMLFormElement): Field[] => {
    const inputs = Array.from(form.querySelectorAll('input')).filter(
      (input) => !input.readOnly && !input.disabled,
    )
    const choices = inputs.filter((input) => input.type === 'radio' || input.type === 'checkbox')
    const others: Field[] = []
    for (const input of inputs.filter((input) => !choices.includes(input))) {
      const name = input.dataset.field ?? ''
      if (input.dataset.part === undefined) others.push(input)
      else {
        const field = others.find((f) => 'parts' in f && f.name === name)
        if (field && 'parts' in field) field.parts.push(input)
        else others.push({ name, parts: [input] })
      }
    }
    return choices.length ? [...others, { name: choices[0]!.dataset.field ?? '', choices }] : others
  }
  const fill = (field: Field, value: string) => {
    if (field instanceof HTMLInputElement) {
      field.value = value
      fireEvent.input(field)
      return
    }
    if ('parts' in field) {
      const values = value.split(';').map((part) => part.trim())
      if (values.length !== field.parts.length) {
        throw new Error(
          `${field.name} takes ${field.parts.length} values separated by ;, not ${value}`,
        )
      }
      field.parts.forEach((part, i) => fill(part, values[i]!))
      return
    }
    // A choice may be named by its text, which can hold commas.
    const byText = field.choices.find(
      (choice) => choice.closest('label')?.textContent.trim() === value.trim(),
    )
    const ticked = byText
      ? [byText.dataset.choice ?? '']
      : value.split(',').map((key) => key.trim())
    const missing = ticked.filter(
      (key) => !field.choices.some((choice) => choice.dataset.choice === key),
    )
    if (missing.length) {
      const keys = field.choices.map((choice) => choice.dataset.choice).join(', ')
      throw new Error(`No choice ${missing.join(', ')} among ${keys}`)
    }
    for (const choice of field.choices) {
      if (choice.checked === ticked.includes(choice.dataset.choice ?? '')) continue
      choice.checked = !choice.checked
      fireEvent.change(choice)
    }
  }
  const button = (form: HTMLFormElement): HTMLButtonElement | undefined =>
    Array.from(form.querySelectorAll('button')).find((b) => b.textContent === 'Soumettre')
  const graded = (form: HTMLFormElement) => Number(form.getAttribute('data-graded'))

  /**
   * The forms of the steps still waiting for an answer, in the order of the page:
   * those with fields to fill, as an answered step's are read-only.
   * Not their submit button, which a check that doesn't hold hides.
   */
  const open = (): HTMLFormElement[] =>
    Array.from(document.querySelectorAll('form')).filter((form) => fields(form).length > 0)

  const until = (check: () => void) => waitFor(check, { timeout, onTimeout: (error) => error })

  const last = async (): Promise<HTMLFormElement> => {
    await symapiIdle()
    await until(() => {
      if (!open().length) throw new Error(`No step is waiting for an answer: ${page()}`)
    })
    return open().at(-1)!
  }

  /**
   * Types the values in the step's fields, in order, or by the names of its inputs,
   * applied at once to its state.
   */
  const type = (form: HTMLFormElement, values: Values) => {
    const inputs = fields(form)
    const named = !Array.isArray(values)
    const entries = named ? Object.entries(values) : values.map((value, i) => [i, value] as const)
    if (inputs.length !== entries.length) {
      const names = inputs.map((input) => input.name).join(', ')
      throw new Error(
        `The step waiting has ${inputs.length} fields (${names}), not ${entries.length}`,
      )
    }
    for (const [key, value] of entries) {
      const input = named ? inputs.find((field) => field.name === key) : inputs[key as number]
      if (!input) {
        const names = inputs.map((field) => field.name).join(', ')
        throw new Error(`The step waiting has no field ${key}, but ${names}`)
      }
      fill(input, value)
    }
    // Solid applies writes after the event: a click before would submit what was there.
    flush()
  }

  return {
    /** The step waiting for an answer, the last one with fields to fill, such as `Root`: compare it with `toBe`. */
    async waiting() {
      return findStep(await last())
    },
    /** The text of the step waiting for an answer, to check its question. */
    async prompt() {
      return (await last()).textContent
    },
    /**
     * Fills the fields of the step waiting for an answer, in order, and submits it,
     * once its checks hold: the submit button is enabled.
     * It resolves when the answer is graded and saved, the step waiting or not after it,
     * as one that allows resubmissions does after a wrong answer.
     */
    async answer(...values: string[] | [Record<string, string>]) {
      const form = await last()
      const typed = asValues(values)
      const said = Object.values(typed).join(', ')
      type(form, typed)
      await symapiIdle()
      let submit: HTMLButtonElement | undefined
      await until(() => {
        submit = button(form)
        if (!submit || submit.disabled) throw new Error(`Can't submit ${said}: ${page()}`)
      })
      const count = graded(form)
      markAnswered()
      fireEvent.click(submit!)
      await until(() => {
        if (form.isConnected && graded(form) === count) {
          throw new Error(`${said} is still being graded: ${page()}`)
        }
      })
      await symapiIdle()
    },
    /**
     * The messages a step's checks show under its fields, after typing these values, without submitting:
     * empty when the values can be submitted.
     */
    async refusal(...values: string[] | [Record<string, string>]) {
      const form = await last()
      type(form, asValues(values))
      await symapiIdle()
      let text = ''
      await until(() => {
        const enabled = button(form)?.disabled === false
        text = Array.from(form.querySelectorAll('[data-check-message]'))
          .map((p) => p.textContent)
          .join('\n')
        if (!enabled && !text) throw new Error('The checks are still running')
      })
      return text
    },
    /**
     * Waits for the page to show this text since the last answer was submitted,
     * as feedback loads after it is graded: text shown before can't satisfy it.
     * Spaces and braces are left out on both sides; it fails with what the page showed since instead.
     */
    async sees(text: string) {
      await symapiIdle()
      await until(() => {
        if (!squeeze(fresh()).includes(squeeze(text))) {
          throw new Error(`Never showed ${text} since the last answer, but: ${fresh()}`)
        }
      })
    },
    /** Asks for the help of the step waiting for an answer, with its button « Aide ». */
    async askHelp() {
      const form = await last()
      let help: HTMLButtonElement | undefined
      await until(() => {
        help = Array.from(form.querySelectorAll('button')).find((b) => b.textContent === 'Aide')
        if (!help) throw new Error(`The step waiting has no help: ${page()}`)
      })
      markAnswered()
      fireEvent.click(help!)
      await symapiIdle()
    },
    /** How many steps are waiting for an answer: 0 once the conversation is over. */
    async waitingCount() {
      await symapiIdle()
      return open().length
    },
  }
}
