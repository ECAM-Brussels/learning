const gcd = (a: bigint, b: bigint): bigint => {
  a = a < 0n ? -a : a
  b = b < 0n ? -b : b
  while (b) [a, b] = [b, a % b]
  return a
}

/** An exact rational number, so that balancing a reaction never rounds. */
export class Fraction {
  readonly n: bigint
  readonly d: bigint

  constructor(n: bigint | number, d: bigint | number = 1n) {
    let [num, den] = [BigInt(n), BigInt(d)]
    if (den === 0n) throw new Error('A fraction cannot have a zero denominator')
    if (den < 0n) [num, den] = [-num, -den]
    const divisor = gcd(num, den) || 1n
    this.n = num / divisor
    this.d = den / divisor
  }

  /** `'3'` or `'3/2'`. */
  static parse(text: string) {
    const match = /^(\d+)(?:\/(\d+))?$/.exec(text)
    if (!match) return undefined
    return new Fraction(BigInt(match[1]!), BigInt(match[2] ?? 1))
  }

  add = (other: Fraction) => new Fraction(this.n * other.d + other.n * this.d, this.d * other.d)
  subtract = (other: Fraction) =>
    new Fraction(this.n * other.d - other.n * this.d, this.d * other.d)
  multiply = (other: Fraction) => new Fraction(this.n * other.n, this.d * other.d)
  divide = (other: Fraction) => new Fraction(this.n * other.d, this.d * other.n)
  equals = (other: Fraction) => this.n === other.n && this.d === other.d
  isZero = () => this.n === 0n
  isInteger = () => this.d === 1n
  toNumber = () => Number(this.n) / Number(this.d)
  toString = () => (this.d === 1n ? `${this.n}` : `${this.n}/${this.d}`)
}

export const computeGcd = (values: bigint[]) => values.reduce((a, b) => gcd(a, b), 0n)
export const computeLcm = (values: bigint[]) =>
  values.reduce((a, b) => (a * b) / (gcd(a, b) || 1n), 1n)
