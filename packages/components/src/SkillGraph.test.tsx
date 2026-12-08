import { configure, fireEvent, render, screen, waitFor } from '@solidjs/testing-library'
import { describe, expect, setDefaultTimeout, test } from 'bun:test'
import { createSignal, Loading } from 'solid-js'
import SkillGraph, { type SkillGraphNode } from './SkillGraph'

// Laying out the first graph can take over a second, the default, on a busy machine such as CI's.
configure({ asyncUtilTimeout: 10_000 })
setDefaultTimeout(30_000)

const collapsed: SkillGraphNode[] = [
  { id: 'a', label: 'Factoriser', expandable: true, expanded: false, boundary: false },
  { id: 'b', label: 'Développer', expandable: false, expanded: false, boundary: true },
]
const expanded: SkillGraphNode[] = [
  { ...collapsed[0]!, expanded: true },
  collapsed[1]!,
  { id: 'c', label: 'Mettre en évidence', container: 'a', ...leaf() },
]

function leaf() {
  return { expandable: false, expanded: false, boundary: false }
}

describe('SkillGraph', () => {
  test('draws the subgraph of a skill once it is expanded', async () => {
    const [nodes, setNodes] = createSignal(collapsed)
    render(() => (
      <Loading>
        <SkillGraph
          nodes={nodes()}
          edges={[{ from: 'b', to: nodes()[0]!.expanded ? 'c' : 'a' }]}
          onToggle={() => setNodes(expanded)}
        />
      </Loading>
    ))
    const button = await screen.findByRole('button', { name: 'Déplier Factoriser' })
    expect(screen.queryByText('Mettre en évidence')).toBeNull()
    fireEvent.click(button)
    await waitFor(() => expect(screen.getByText('Mettre en évidence')).toBeTruthy())
    expect(screen.getByRole('button', { name: 'Replier Factoriser' })).toBeTruthy()
  })

  const chain = ['a', 'b', 'c', 'd'].map((id) => ({ id, label: `Skill ${id}`, ...leaf() }))
  test('pointing at a skill colours the arrows of the path through it, and fades nothing', async () => {
    const { container } = render(() => (
      <Loading>
        <SkillGraph
          nodes={chain.map((node) => ({ ...node, href: `/${node.id}` }))}
          edges={[
            { from: 'a', to: 'b' },
            { from: 'b', to: 'c' },
            { from: 'a', to: 'd' },
          ]}
        />
      </Loading>
    ))
    const thick = () => container.querySelectorAll('path[stroke-width="2.5"]').length
    const link = await screen.findByRole('link', { name: 'Skill b' })
    expect(thick()).toBe(0)
    fireEvent.pointerEnter(link.closest('g')!)
    await waitFor(() => expect(thick()).toBe(2))
    expect(container.querySelectorAll('[opacity]').length).toBe(0)
    fireEvent.pointerLeave(link.closest('g')!)
    await waitFor(() => expect(thick()).toBe(0))
  })

  test('shows how far the student is, with a count on a group', async () => {
    render(() => (
      <Loading>
        <SkillGraph
          nodes={[
            {
              ...collapsed[0]!,
              href: '/a',
              mastery: { state: 'started', mastered: 1, total: 3 },
            },
            { ...chain[1]!, href: '/b', mastery: { state: 'mastered', mastered: 1, total: 1 } },
          ]}
          edges={[]}
          onToggle={() => {}}
        />
      </Loading>
    ))
    expect(await screen.findByRole('link', { name: 'Factoriser, en cours' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Skill b, maîtrisée' })).toBeTruthy()
    expect(screen.getByText('1/3')).toBeTruthy()
  })

  const many = Array.from({ length: 30 }, (_, i) => ({
    id: String(i),
    label: `Skill ${i}`,
    href: `/${i}`,
    ...leaf(),
  }))
  test('skills keep their labels however many they are', async () => {
    render(() => (
      <Loading>
        <SkillGraph nodes={many} edges={[]} />
      </Loading>
    ))
    expect((await screen.findAllByText(/^Skill \d+$/)).length).toBe(30)
  })

  test('a compact graph has dots, whose labels appear when pointed at', async () => {
    render(() => (
      <Loading>
        <SkillGraph nodes={many} edges={[]} compact />
      </Loading>
    ))
    const link = await screen.findByRole('link', { name: 'Skill 7' })
    expect(screen.queryByText('Skill 7')).toBeNull()
    fireEvent.pointerEnter(link.closest('g')!)
    expect(await screen.findByText('Skill 7')).toBeTruthy()
    expect(screen.queryByText('Skill 8')).toBeNull()
  })
})
