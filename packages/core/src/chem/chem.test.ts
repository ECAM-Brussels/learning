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
    expect(formula('NaCl(s)').diagnose('NaCl(aq)')).toEqual([
      { code: 'state', written: 's', expected: 'aq' },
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
      { code: 'state', species: 'Ag+', written: undefined, expected: 'aq' },
      { code: 'state', species: 'Cl-', written: undefined, expected: 'aq' },
      { code: 'state', species: 'AgCl', written: undefined, expected: 's' },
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

describe('what a student reads', () => {
  const unreadable = (input: string) => {
    const parsed = parseFormula(input)
    return parsed.success ? undefined : describeSyntaxIssue(parsed.issue)
  }
  const unreadableReaction = (input: string) => {
    const parsed = parseReaction(input)
    return parsed.success ? undefined : describeSyntaxIssue(parsed.issue)
  }
  const formulaFeedback = (written: string, expected: string) =>
    formula(written as 'H2O')
      .diagnose(expected as 'H2O')
      .map(describeFormulaIssue)
  const reactionFeedback = (written: string, expected: string) =>
    reaction(written as 'H2 -> H2')
      .diagnose(expected as 'H2 -> H2')
      .map(describeReactionIssue)

  test('why a formula it typed cannot be read', () => {
    expect(unreadable('')).toBe('La formule est vide.')
    expect(unreadable('xq')).toBe(
      "Un symbole d'élément commence par une majuscule, pas par «\u00a0xq\u00a0».",
    )
    expect(unreadable('H2O!')).toBe('Le caractère «\u00a0!\u00a0» est inattendu.')
    expect(unreadable('Fe2(SO4')).toBe('Les parenthèses ou les crochets ne se referment pas.')
    expect(unreadable('2H2O')).toBe(
      "Une formule ne commence pas par un nombre\u00a0: le coefficient appartient à l'équation.",
    )
    expect(unreadable('S04^2-')).toBe(
      "Un nombre d'atomes ne commence pas par 0, le chiffre zéro\u00a0: vouliez-vous écrire la lettre O\u202f?",
    )
  })

  test('why a reaction it typed cannot be read', () => {
    expect(unreadableReaction('H2 + O2')).toBe(
      'Il faut une seule flèche, ->, entre les réactifs et les produits.',
    )
    expect(unreadableReaction(' -> H2O')).toBe('Il manque les réactifs.')
    expect(unreadableReaction('H2 -> ')).toBe('Il manque les produits.')
    expect(unreadableReaction('0.5 O2 -> O')).toBe(
      'Le coefficient de «\u00a00.5 O2\u00a0» doit être un nombre entier positif, ou une fraction.',
    )
    expect(unreadableReaction('H2 + Xy -> H2Xy')).toBe(
      "Dans «\u00a0Xy\u00a0»\u00a0: «\u00a0Xy\u00a0» n'est pas un élément.",
    )
  })

  test('what is wrong with a formula, without the expected one', () => {
    expect(formulaFeedback('Co', 'CO')).toEqual([
      'Attention aux majuscules et aux minuscules\u00a0: elles changent les éléments.',
    ])
    expect(formulaFeedback('Fe3+', 'Fe^3+')).toEqual([
      'Écrivez la charge après un ^, comme dans Fe^3+\u00a0: sans lui, le nombre est lu comme un indice.',
    ])
    expect(formulaFeedback('C2H4O2', 'CH3COOH')).toEqual([
      "Les atomes sont les bons, mais la formule ne s'écrit pas ainsi.",
    ])
    expect(formulaFeedback('NaCl', 'NaClO')).toEqual(["Il manque l'élément oxygène."])
    expect(formulaFeedback('NaClO', 'NaCl')).toEqual([
      "L'élément oxygène ne devrait pas y figurer.",
    ])
    expect(formulaFeedback('SO4', 'SO4^2-')).toEqual(['Il manque la charge.'])
    expect(formulaFeedback('SO4^2-', 'SO4')).toEqual(["Cette espèce n'est pas chargée."])
    expect(formulaFeedback('SO4^3-', 'SO4^2-')).toEqual(["La charge n'est pas la bonne."])
  })

  test('that the state of a formula is missing or wrong', () => {
    expect(formulaFeedback('NaCl', 'NaCl(aq)')).toEqual(["Il manque l'état physique, comme (aq)."])
    expect(formulaFeedback('NaCl(s)', 'NaCl(aq)')).toEqual(["L'état physique n'est pas le bon."])
  })

  test('what is wrong with a reaction, without the expected one', () => {
    const rust = '4Fe + 3O2 -> 2Fe2O3'
    expect(reactionFeedback('Fe -> Fe2O3', rust)).toEqual([
      'Il manque une espèce parmi les réactifs.',
    ])
    expect(reactionFeedback('4Fe + 3O2 + H2O -> 2Fe2O3', rust)).toEqual([
      'H2O ne participe pas à la réaction.',
    ])
    expect(reactionFeedback('2Fe2O3 -> 4Fe + 3O2', rust)).toContain(
      "Fe2O3 n'est pas du bon côté de la flèche.",
    )
    expect(reactionFeedback('Fe + O2 -> FeO2', rust)).toEqual([
      "On équilibre avec les coefficients, sans changer les formules\u00a0: FeO2 n'est pas la bonne formule.",
    ])
    expect(reactionFeedback('C2H4O2 + 2O2 -> 2CO2 + 2H2O', 'CH3COOH + 2O2 -> 2CO2 + 2H2O')).toEqual(
      ["C2H4O2 contient les bons atomes, mais ne s'écrit pas ainsi."],
    )
  })

  test('how its coefficients are wrong', () => {
    const rust = '4Fe + 3O2 -> 2Fe2O3'
    expect(reactionFeedback('2Fe + O2 -> Fe2O3', rust)).toEqual([
      "Il y a 2 atomes d'oxygène à gauche, mais 3 à droite.",
    ])
    expect(reactionFeedback('Fe^3+ + 2e- -> Fe^2+', 'Fe^3+ + e- -> Fe^2+')).toEqual([
      'La charge totale vaut 1 à gauche, mais 2 à droite.',
    ])
    expect(reactionFeedback('4H2 + 3O2 -> 2H2O + 2H2O2', '3H2 + 2O2 -> 2H2O + H2O2')).toEqual([
      "L'équation est équilibrée, mais pas avec les coefficients attendus.",
    ])
    expect(reactionFeedback('2Fe + 3/2 O2 -> Fe2O3', rust)).toEqual([
      'Les coefficients doivent être des nombres entiers.',
    ])
    expect(reactionFeedback('8Fe + 6O2 -> 4Fe2O3', rust)).toEqual([
      'Les coefficients peuvent encore être divisés par 2.',
    ])
  })

  test('that the states of a reaction are missing or wrong, without giving them away', () => {
    const precipitation = 'Ag+(aq) + Cl-(aq) -> AgCl(s)'
    expect(reactionFeedback('Ag+ + Cl-(aq) -> AgCl(s)', precipitation)).toEqual([
      "Il manque l'état physique de Ag+.",
    ])
    expect(reactionFeedback('Ag+(s) + Cl-(aq) -> AgCl(s)', precipitation)).toEqual([
      "L'état physique de Ag+(s) n'est pas le bon.",
    ])
  })
})
