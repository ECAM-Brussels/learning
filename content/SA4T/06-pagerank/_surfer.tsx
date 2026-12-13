import { GraphDiagram } from '@learning/components'
import { tex } from '@learning/core'

/** The web of the slides: page 3, linked to by every other page, ranks first, with a PageRank of 3/8. */
export const WEB = {
  1: ['2', '3'],
  2: ['3'],
  3: ['1', '4'],
  4: ['1', '2', '3'],
}

const positions: Record<string, [number, number]> = {
  1: [60, 280],
  2: [260, 40],
  3: [260, 190],
  4: [460, 280],
}

export const Web = () => <GraphDiagram graph={WEB} positions={positions} directed />

export const WebRanks = () => (
  <GraphDiagram
    graph={WEB}
    positions={positions}
    directed
    colors={{ 3: 'orange' }}
    labels={{ 1: '1/4', 2: '3/16', 3: '3/8', 4: '3/16' }}
  />
)

/** Why one click multiplies by T: each step on the left, its reason on the right, on one line each. */
export const OneClickProof = () => (
  <table class="mx-auto" role="presentation">
    <tbody>
      <tr>
        <td class="py-2 pr-12 whitespace-nowrap">{tex`\displaystyle (\vec p_{k+1})_i = P(X_{k+1} = i)`}</td>
        <td class="py-2 text-slate-600">Definition of {tex`\vec p_{k+1}`}</td>
      </tr>
      <tr>
        <td class="py-2 pr-12 whitespace-nowrap">{tex`\displaystyle = \sum_j P(X_{k+1} = i, \, X_k = j)`}</td>
        <td class="py-2 text-slate-600">
          After {tex`k`} clicks, the monkey is on some page {tex`j`}
        </td>
      </tr>
      <tr>
        <td class="py-2 pr-12 whitespace-nowrap">
          {tex`\displaystyle = \sum_j P(X_{k+1} = i \mid X_k = j) \, P(X_k = j)`}
        </td>
        <td class="py-2 text-slate-600">Conditional probability</td>
      </tr>
      <tr>
        <td class="py-2 pr-12 whitespace-nowrap">{tex`\displaystyle = \sum_j T_{ij} \, (\vec p_k)_j`}</td>
        <td class="py-2 text-slate-600">
          Definitions of {tex`T`} and {tex`\vec p_k`}
        </td>
      </tr>
      <tr>
        <td class="py-2 pr-12 whitespace-nowrap">{tex`\displaystyle = (T \vec p_k)_i`}</td>
        <td class="py-2 text-slate-600">Matrix-vector product</td>
      </tr>
    </tbody>
  </table>
)
