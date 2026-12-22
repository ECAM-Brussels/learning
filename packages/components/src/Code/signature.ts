/** A call's signature, as the bar above the code shows it, the argument being typed apart. */
export type SignatureParts = { before: string; argument: string; after: string }

/**
 * Splits a signature from Jedi, `print(*values, sep=' ', end='\n')`, around its parameter `index`,
 * which is `null` when the cursor is on none, such as after the last one.
 */
export function splitSignature(signature: {
  label: string
  params: string[]
  index: number | null
}): SignatureParts {
  const { label, params, index } = signature
  const param = index === null ? undefined : params[index]
  // From the parenthesis: the function's name may contain the parameter's text, as `x` in `max`.
  const start = param ? label.indexOf(param, label.indexOf('(') + 1) : -1
  if (!param || start < 0) return { before: label, argument: '', after: '' }
  return {
    before: label.slice(0, start),
    argument: param,
    after: label.slice(start + param.length),
  }
}
