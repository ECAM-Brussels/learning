import { fireEvent, render, screen, waitFor } from '@solidjs/testing-library'
import { describe, expect, test } from 'bun:test'
import { createSignal, Loading } from 'solid-js'
import SkillGraph, { type SkillGraphNode } from './SkillGraph'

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
})
