import { type Quantity, quantity } from './quantity'

/**
 * Physical constants, with their exact or CODATA 2018 values, in SI units,
 * and `g` rounded to 9.81 m/s², as in exercises.
 * Avogadro's constant is missing: Compute Engine has no unit for mol⁻¹.
 */
export const CONSTANTS = {
  c: { value: '299792458', unit: 'm/s', name: 'vitesse de la lumière dans le vide' },
  h: { value: '6.62607015\\times10^{-34}', unit: 'J*s', name: 'constante de Planck' },
  hbar: { value: '1.054571817\\times10^{-34}', unit: 'J*s', name: 'constante de Planck réduite' },
  e: { value: '1.602176634\\times10^{-19}', unit: 'C', name: 'charge élémentaire' },
  k_B: { value: '1.380649\\times10^{-23}', unit: 'J/K', name: 'constante de Boltzmann' },
  R: { value: '8.314462618', unit: 'J/(mol*K)', name: 'constante des gaz parfaits' },
  G: { value: '6.67430\\times10^{-11}', unit: 'm^3/(kg*s^2)', name: 'constante gravitationnelle' },
  epsilon_0: { value: '8.8541878128\\times10^{-12}', unit: 'F/m', name: 'permittivité du vide' },
  mu_0: { value: '1.25663706212\\times10^{-6}', unit: 'H/m', name: 'perméabilité du vide' },
  m_e: { value: '9.1093837015\\times10^{-31}', unit: 'kg', name: "masse de l'électron" },
  m_p: { value: '1.67262192369\\times10^{-27}', unit: 'kg', name: 'masse du proton' },
  g: { value: '9.81', unit: 'm/s^2', name: 'accélération de la pesanteur' },
} as const

export type ConstantName = keyof typeof CONSTANTS

/**
 * A physical constant, as a quantity, by a name the compiler checks.
 *
 * @example
 * constant('c').convert('km/s') // 299 792.458 km/s
 */
export function constant(name: ConstantName): Quantity {
  const { value, unit } = CONSTANTS[name]
  return quantity(value, unit)
}
