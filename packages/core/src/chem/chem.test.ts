import { describe, expect, test } from 'bun:test'
import {
  describeFormulaIssue,
  describeReactionIssue,
  describeSyntaxIssue,
  element,
  formula,
  parseFormula,
  parseReaction,
  reaction,
} from '.'

describe('formula', () => {
  test('counts atoms through groups and hydrates', () => {
    expect(formula('Fe2(SO4)3').elements).toEqual({ O: 12, S: 3, Fe: 2 })
    expect(formula('CuSO4·5H2O').elements).toEqual({ H: 10, O: 9, S: 1, Cu: 1 })
    expect(formula('K4[Fe(CN)6]').elements).toEqual({ C: 6, N: 6, K: 4, Fe: 1 })
  })

  test('reads charges and states in every notation', () => {
    for (const written of ['SO4^2-', 'SO4^{2-}', 'SO₄²⁻', 'SO_4^{2-}']) {
      expect(formula(written).charge).toBe(-2)
      expect(formula(written).toString()).toBe('SO4^2-')
    }
    expect(formula('Na+').charge).toBe(1)
    expect(formula('Fe^3+').charge).toBe(3)
    expect(formula('NaCl(aq)').state).toBe('aq')
    expect(formula('e-').isElectron).toBe(true)
    expect(formula('e-').charge).toBe(-1)
  })

  test('tells two-letter symbols from pairs of elements', () => {
    expect(formula('Co').elements).toEqual({ Co: 1 })
    expect(formula('CO').elements).toEqual({ C: 1, O: 1 })
  })

  test('computes molar masses, amounts and masses', async () => {
    expect(formula('H2O').molarMass().magnitude.N()).toBeCloseTo(18.015, 3)
    expect(await formula('H2O').amount(['36.03', 'g']).isEqual(['2', 'mol'])).toBe(true)
    expect(
      await formula('NaCl').mass(['500', 'mmol']).isEqual(['29.22', 'g'], { tolerance: 0.01 }),
    ).toBe(true)
  })

  test('compares writings and compositions', () => {
    expect(formula('SO4^{2-}').isEqual('SO₄²⁻')).toBe(true)
    expect(formula('CH3COOH').isEqual('C2H4O2')).toBe(false)
    expect(formula('CH3COOH').hasSameComposition('C2H4O2')).toBe(true)
    expect(formula('Na+').hasSameComposition('Na')).toBe(false)
    expect(formula('H2O(l)').isEqual('H2O')).toBe(true)
    expect(formula('H2O(l)').isEqual('H2O(g)')).toBe(false)
  })

  test('writes LaTeX', () => {
    expect(formula('SO4^2-').latex()).toBe('\\mathrm{SO_{4}^{2-}}')
    expect(formula('CuSO4·5H2O').latex()).toBe('\\mathrm{CuSO_{4}\\cdot 5H_{2}O}')
  })

  test('says why a formula cannot be read', () => {
    expect(parseFormula('Xy2')).toEqual({
      success: false,
      issue: { code: 'unknown-element', symbol: 'Xy' },
    })
    expect(parseFormula('J')).toEqual({
      success: false,
      issue: { code: 'unknown-element', symbol: 'J' },
    })
    expect(parseFormula('co2')).toEqual({
      success: false,
      issue: { code: 'lowercase', text: 'co', suggestions: ['Co', 'CO', 'C'] },
    })
    expect(parseFormula('Fe2(SO4')).toEqual({ success: false, issue: { code: 'brackets' } })
    expect(parseFormula('2H2O')).toEqual({ success: false, issue: { code: 'leading-number' } })
    expect(parseFormula('H2O!')).toEqual({
      success: false,
      issue: { code: 'unexpected', character: '!' },
    })
    expect(parseFormula('')).toEqual({ success: false, issue: { code: 'empty' } })
    expect(parseFormula('S04^2-')).toEqual({ success: false, issue: { code: 'zero' } })
  })

  test('diagnoses the usual mistakes', () => {
    expect(formula('CO').diagnose('Co')).toEqual([{ code: 'case', expected: 'Co' }])
    expect(formula('Fe3+').diagnose('Fe^3+')).toEqual([
      { code: 'charge-without-caret', expected: 'Fe^3+' },
    ])
    expect(formula('C2H4O2').diagnose('CH3COOH')).toEqual([
      { code: 'writing', expected: 'CH3COOH' },
    ])
    expect(formula('FeO3').diagnose('Fe2O3')).toEqual([
      { code: 'composition', differences: { Fe: { written: 1, expected: 2 } } },
    ])
    expect(formula('SO4').diagnose('SO4^2-')).toEqual([
      { code: 'charge', written: 0, expected: -2 },
    ])
    expect(formula('NaCl').diagnose('NaCl(aq)')).toEqual([
      { code: 'state', written: undefined, expected: 'aq' },
    ])
    expect(formula('H2O').diagnose('H₂O')).toEqual([])
  })

  test('is checked by the compiler when written in the code', () => {
    // @ts-expect-error: no element Xy
    expect(() => formula('Xy2')).toThrow()
    // @ts-expect-error: symbols start with a capital
    expect(() => formula('co2')).toThrow()
    // @ts-expect-error: a coefficient belongs in a reaction
    expect(() => formula('2H2O')).toThrow()
    // @ts-expect-error: the digit 0 for the letter O
    expect(() => formula('C02')).toThrow()
    expect(formula('C10H22').elements.C).toBe(10)
    const water = formula('H2O')
    expect(water.elements.H + water.elements.O).toBe(3)
    // @ts-expect-error: water has no sodium
    expect(water.elements.Na).toBeUndefined()
    // @ts-expect-error: not an element
    expect(element('Xx').mass).toBeUndefined()
    expect(element('Fe')).toEqual({ symbol: 'Fe', number: 26, name: 'fer', mass: 55.845 })
  })
})

describe('reaction', () => {
  test('reads coefficients, fractions, states and both kinds of arrows', () => {
    const r = reaction('2H2(g) + O2(g) -> 2H2O(l)')
    expect(r.reactants.map((t) => [t.coefficient, t.species])).toEqual([
      [2, 'H2(g)'],
      [1, 'O2(g)'],
    ])
    expect(r.coefficient('H2O(l)')).toBe(2)
    expect(reaction('H2 + 1/2 O2 -> H2O').coefficient('O2')).toBe(0.5)
    expect(reaction('N2 + 3H2 <=> 2NH3').isReversible).toBe(true)
    expect(parseReaction('N2+3H2→2NH3').success).toBe(true)
  })

  test('tells the + between species from charges', () => {
    const ions = parseReaction('Na++Cl-->NaCl')
    expect(ions.success && ions.reaction.reactants.map((t) => t.species)).toEqual(['Na+', 'Cl-'])
    const iron = parseReaction('Fe^2++Ce^4+->Fe^3++Ce^3+')
    expect(iron.success && iron.reaction.products.map((t) => t.species)).toEqual(['Fe^3+', 'Ce^3+'])
  })

  test('checks the balance of atoms and charges', () => {
    expect(reaction('2H2 + O2 -> 2H2O').isBalanced()).toBe(true)
    expect(reaction('Fe + O2 -> Fe2O3').imbalance()).toEqual({
      elements: { Fe: { reactants: 1, products: 2 }, O: { reactants: 2, products: 3 } },
    })
    expect(reaction('Fe^3+ + e- -> Fe^2+').isBalanced()).toBe(true)
    expect(reaction('Fe^3+ -> Fe^2+').imbalance()).toEqual({
      elements: {},
      charge: { reactants: 3, products: 2 },
    })
  })

  test('balances reactions', () => {
    expect(reaction('Fe + O2 -> Fe2O3').balance().toString()).toBe('4Fe + 3O2 -> 2Fe2O3')
    expect(reaction('C3H8 + O2 -> CO2 + H2O').balance().toString()).toBe(
      'C3H8 + 5O2 -> 3CO2 + 4H2O',
    )
    expect(reaction('MnO4^- + Fe^2+ + H^+ -> Mn^2+ + Fe^3+ + H2O').balance().toString()).toBe(
      'MnO4^- + 5Fe^2+ + 8H^+ -> Mn^2+ + 5Fe^3+ + 4H2O',
    )
    expect(() => reaction('H2 -> O2').balance()).toThrow()
  })

  test('compares reactions', () => {
    expect(reaction('H2 + 1/2 O2 -> H2O').isEquivalent('2H2 + O2 -> 2H2O')).toBe(true)
    expect(reaction('O2 + 2H2 -> 2H2O').isEquivalent('2H2 + O2 -> 2H2O')).toBe(true)
    expect(reaction('2H2 + O2 -> 2H2O').isEquivalent('4H2 + O2 -> 2H2O')).toBe(false)
    expect(reaction('4H2 + 2O2 -> 4H2O').isSimplest()).toBe(false)
  })

  test('diagnoses the usual mistakes', () => {
    const expected = '4Fe + 3O2 -> 2Fe2O3'
    expect(reaction('Fe + O2 -> FeO2').diagnose(expected)).toEqual([
      { code: 'changed-formula', side: 'products', written: 'FeO2', expected: 'Fe2O3' },
    ])
    expect(reaction('2Fe + O2 -> Fe2O3').diagnose(expected)).toEqual([
      {
        code: 'unbalanced',
        imbalance: { elements: { O: { reactants: 2, products: 3 } } },
      },
    ])
    expect(reaction('8Fe + 6O2 -> 4Fe2O3').diagnose(expected)).toEqual([
      { code: 'not-simplest', factor: 2 },
    ])
    expect(reaction('2Fe + 3/2 O2 -> Fe2O3').diagnose(expected)).toEqual([{ code: 'fractional' }])
    expect(reaction('2Fe2O3 -> 4Fe + 3O2').diagnose(expected)).toEqual([
      { code: 'wrong-side', species: 'Fe2O3', expected: 'products' },
      { code: 'wrong-side', species: 'Fe', expected: 'reactants' },
      { code: 'wrong-side', species: 'O2', expected: 'reactants' },
    ])
    expect(reaction('4Fe + 3O2 -> 2Fe2O3').diagnose(expected)).toEqual([])
    expect(reaction('Ag+ + Cl- -> AgCl').diagnose('Ag+(aq) + Cl-(aq) -> AgCl(s)')).toEqual([
      { code: 'state', species: 'Ag+(aq)', written: undefined, expected: 'aq' },
      { code: 'state', species: 'Cl-(aq)', written: undefined, expected: 'aq' },
      { code: 'state', species: 'AgCl(s)', written: undefined, expected: 's' },
    ])
  })

  test('says why a reaction cannot be read', () => {
    expect(parseReaction('H2 + O2')).toEqual({ success: false, issue: { code: 'arrow' } })
    expect(parseReaction(' -> H2O')).toEqual({
      success: false,
      issue: { code: 'empty-side', side: 'reactants' },
    })
    expect(parseReaction('0.5 O2 -> O')).toEqual({
      success: false,
      issue: { code: 'coefficient', term: '0.5 O2' },
    })
    expect(parseReaction('H2 + Xy -> H2Xy')).toEqual({
      success: false,
      issue: { code: 'formula', term: 'Xy', issue: { code: 'unknown-element', symbol: 'Xy' } },
    })
  })

  test('computes masses and amounts from the coefficients', async () => {
    const rust = reaction('4Fe + 3O2 -> 2Fe2O3')
    const mass = rust.stoichiometry({ given: ['Fe', ['5.585', 'g']], find: 'Fe2O3', unit: 'g' })
    expect(await mass.isEqual(['7.985', 'g'], { tolerance: 0.001 })).toBe(true)
    const oxygen = rust.stoichiometry({ given: ['Fe', ['4', 'mol']], find: 'O2' })
    expect(await oxygen.isEqual(['3', 'mol'])).toBe(true)
    expect(() =>
      reaction('Fe + O2 -> Fe2O3').stoichiometry({ given: ['Fe', ['1', 'mol']], find: 'O2' }),
    ).toThrow()
  })

  test('writes LaTeX', () => {
    expect(reaction('2H2 + O2 -> 2H2O').latex()).toBe(
      '2\\,\\mathrm{H_{2}} + \\mathrm{O_{2}} \\longrightarrow 2\\,\\mathrm{H_{2}O}',
    )
  })

  test('is checked by the compiler when written in the code', () => {
    // @ts-expect-error: no element Xy
    expect(() => reaction('H2 + Xy -> H2Xy')).toThrow()
    // @ts-expect-error: no arrow
    expect(() => reaction('H2 + O2')).toThrow()
    // @ts-expect-error: write " + " with spaces, or the species can't be told apart
    reaction('2H2+O2 -> 2H2O')
    const water = reaction('2H2 + O2 -> 2H2O')
    // @ts-expect-error: CO2 is not a species of this reaction
    expect(() => water.coefficient('CO2')).toThrow()
    expect(water.coefficient('O2')).toBe(1)
  })
})

describe('feedback', () => {
  test('describes every issue in French, with no-break spaces', () => {
    expect(describeSyntaxIssue({ code: 'unknown-element', symbol: 'Xy' })).toBe(
      "« Xy » n'est pas un élément.",
    )
    expect(
      describeFormulaIssue({
        code: 'composition',
        differences: { O: { written: 2, expected: 3 } },
      }),
    ).toBe("Le nombre d'atomes d'oxygène n'est pas le bon.")
    expect(
      describeReactionIssue({
        code: 'unbalanced',
        imbalance: { elements: { Fe: { reactants: 1, products: 2 } } },
      }),
    ).toBe('Il y a 1 atome de fer à gauche, mais 2 à droite.')
    expect(describeSyntaxIssue({ code: 'lowercase', text: 'co', suggestions: ['Co', 'CO'] })).toBe(
      "Un symbole d'élément commence par une majuscule : vouliez-vous écrire Co ou CO ?",
    )
  })
})
