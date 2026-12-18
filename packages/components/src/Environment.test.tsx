import { render, screen } from '@solidjs/testing-library'
import { describe, expect, test } from 'bun:test'
import {
  Definition,
  Environment,
  Example,
  Exercise,
  Info,
  Proposition,
  Question,
  Remark,
} from './Environment'

describe('Environment', () => {
  test.each([
    ['Definition', Definition, 'Définition', 'bg-sky-50'],
    ['Example', Example, 'Exemple', 'bg-teal-50'],
    ['Exercise', Exercise, 'Exercice', 'bg-indigo-50'],
    ['Remark', Remark, 'Remarque', 'bg-amber-50'],
    ['Question', Question, 'Question', 'bg-fuchsia-50'],
    ['Info', Info, 'Info', 'bg-slate-50'],
    ['Proposition', Proposition, 'Proposition', 'bg-violet-50'],
  ] as const)('%s is labelled and coloured', (_, Box, label, colour) => {
    render(() => <Box>Contenu</Box>)
    expect(screen.getByRole('heading', { level: 3 })).toHaveTextContent(new RegExp(`^${label}$`))
    expect(screen.getByRole('heading', { level: 3 })).toHaveClass(colour)
    expect(screen.getByText('Contenu')).toBeInTheDocument()
  })

  test('shows its title after the label', () => {
    render(() => (
      <Environment type="definition" title={<em>Limite</em>}>
        Contenu
      </Environment>
    ))
    expect(screen.getByRole('heading', { level: 3 })).toHaveTextContent('Définition (Limite)')
    expect(screen.getByText('Limite').tagName).toBe('EM')
  })
})
