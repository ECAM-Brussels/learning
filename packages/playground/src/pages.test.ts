import { describe, expect, test } from 'bun:test'
import { answersAddress, createStepPage, deleteAnswers, findTitle } from './pages'

describe("A page's name", () => {
  test('is the title of its frontmatter or of its deck, else its first heading', () => {
    expect(findTitle('---\ntitle: "Dérivées"\n---\n\n# Autre')).toBe('Dérivées')
    expect(findTitle(':::::deck[title="Les limites" subtitle="Analyse"]\n\n# Définition')).toBe(
      'Les limites',
    )
    expect(findTitle('Texte\n\n## Les *limites* ##\n')).toBe('Les limites')
    expect(findTitle('Rien')).toBe('Page sans titre')
  })
})

describe("Deleting a page's answers", () => {
  test("leaves those of the other pages, whose addresses start alike, and the site's", () => {
    localStorage.clear()
    localStorage.setItem(`${answersAddress('ab')}:qcm:0`, '[]')
    localStorage.setItem(`${answersAddress('abc')}:qcm:0`, '[]')
    localStorage.setItem('/MN1M/limits:qcm:0', '[]')
    deleteAnswers('ab')
    expect(Object.keys(localStorage).sort()).toEqual([
      '/MN1M/limits:qcm:0',
      '/playground/abc:qcm:0',
    ])
  })
})

describe('A .step file of the step playground, which this one took the place of', () => {
  test('opens as a page that imports it and shows its examples', () => {
    const step = '/**\n * @example\n * <Double id="d" n={2} />\n */\nstep Double\n\nstep Half\n'
    const page = createStepPage(step)
    expect(page.files).toEqual([{ name: 'Double.step', source: step }])
    expect(page.source).toBe(
      'import { Double, Half } from \'./Double.step\'\n\n# Double\n\n<Double id="d" n={2} />\n',
    )
  })
})
