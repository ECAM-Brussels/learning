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
