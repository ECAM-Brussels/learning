import { fireEvent, render, waitFor } from '@solidjs/testing-library'
import type { JSX } from '@solidjs/web'
import { symapiIdle } from '../../symapi.replay'

/**
 * Drives a step and its remediation in a test, as a student would:
 * answer the step waiting for an answer, then check which step comes next.
 * Load `test.mocks` first, for the fields and the server functions.
 * SymAPI's answers come from the package's contract (`bun run test:record`).
 *
 * It only ever hands back text, never elements, and its errors show the page's text, not its DOM:
 * a failing matcher on a happy-dom element, or a dump of a large DOM, can exhaust memory.
 *
 * @example
 * const student = converse(() => <Factor id="factor" expr="x^2 - 5x + 6" />)
 * await student.answer('(x + 2)(x + 3)')
 * expect(await student.waiting()).toContain('Détermine une racine')
 */
export function converse(ui: () => JSX.Element, options: { timeout?: number } = {}) {
  const timeout = options.timeout ?? 5000
  render(ui)

  const fields = (form: HTMLFormElement): HTMLInputElement[] =>
    Array.from(form.querySelectorAll('input')).filter((input) => !input.readOnly && !input.disabled)
  const submit = (form: HTMLFormElement): HTMLButtonElement | undefined =>
    Array.from(form.querySelectorAll('button')).find((b) => b.textContent === 'Soumettre')

  /**
   * The forms of the steps still waiting for an answer, in the order of the page:
   * those with fields to fill, as an answered step's are read-only.
   * Not their submit button, which a check that doesn't hold hides.
   */
  const open = (): HTMLFormElement[] =>
    Array.from(document.querySelectorAll('form')).filter((form) => fields(form).length > 0)

  const last = async (): Promise<HTMLFormElement> => {
    await waitFor(
      () => {
        if (!open().length)
          throw new Error(`No step is waiting for an answer: ${document.body.textContent}`)
      },
      { timeout, onTimeout: (error) => error },
    )
    return open().at(-1)!
  }

  // Solid applies what is typed to the step's state, and starts its checks, after the event:
  // a click in the same tick would submit what was there before.
  const typed = () => new Promise((resolve) => setTimeout(resolve, 20))

  return {
    /** The text of the step waiting for an answer: the last one with fields to fill. */
    async waiting() {
      await symapiIdle()
      return (await last()).textContent
    },
    /**
     * Fills the fields of the step waiting for an answer, in order, and submits it,
     * once its checks hold: the submit button is enabled.
     * It resolves when the answer is graded, the step no longer waiting:
     * a step that allows resubmissions keeps waiting, and is not for this helper.
     */
    async answer(...values: string[]) {
      const form = await last()
      const inputs = fields(form)
      if (inputs.length !== values.length) {
        throw new Error(`The step waiting has ${inputs.length} fields, not ${values.length}`)
      }
      inputs.forEach((input, i) => {
        input.value = values[i]!
        fireEvent.input(input)
      })
      await typed()
      await symapiIdle()
      let button: HTMLButtonElement | undefined
      await waitFor(
        () => {
          button = submit(form)
          if (!button || button.disabled) throw new Error(`Can't submit ${values.join(', ')}`)
        },
        { timeout, onTimeout: (error) => error },
      )
      fireEvent.click(button!)
      await symapiIdle()
      await waitFor(
        () => {
          if (open().includes(form)) throw new Error(`${values.join(', ')} is still being graded`)
        },
        { timeout, onTimeout: (error) => error },
      )
    },
    /**
     * The messages a step's checks show under its fields, after typing these values, without submitting:
     * empty when the values can be submitted.
     */
    async refusal(...values: string[]) {
      const form = await last()
      fields(form).forEach((input, i) => {
        input.value = values[i] ?? ''
        fireEvent.input(input)
      })
      await typed()
      let text = ''
      await waitFor(
        () => {
          const enabled = submit(form)?.disabled === false
          text = Array.from(form.querySelectorAll('[data-check-message]'))
            .map((p) => p.textContent)
            .join('\n')
          if (!enabled && !text) throw new Error('The checks are still running')
        },
        { timeout, onTimeout: (error) => error },
      )
      return text
    },
    /**
     * Waits for the conversation to show this text, as feedback loads after the answer is graded:
     * it fails with what the page shows instead.
     */
    async sees(text: string) {
      await symapiIdle()
      await waitFor(
        () => {
          const shown = document.body.textContent
          if (!shown.includes(text)) throw new Error(`Never showed ${text}, but: ${shown}`)
        },
        { timeout, onTimeout: (error) => error },
      )
      return true
    },
    /** How many steps are waiting for an answer: 0 once the conversation is over. */
    waitingCount: () => open().length,
    /** The text of the whole conversation so far, to check what a remediation says. */
    text: () => document.body.textContent,
  }
}
