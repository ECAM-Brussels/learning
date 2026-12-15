import { render, screen, waitFor } from '@solidjs/testing-library'
import { describe, test } from 'bun:test'

const { drawsWholeNumbers } = await import('./test.helpers')
const { Sequence } = await import('@learning/core')
const { FeatureVector, PriceEstimate, randomFeatureVector, randomNotAFeature } =
  await import('./_features')

drawsWholeNumbers({ randomFeatureVector, randomNotAFeature })

describe('FeatureVector', () => {
  test('restores the saved numbers', async () => {
    localStorage.setItem(
      '/:IA1M-session-1-preparation:0',
      JSON.stringify([
        {
          data: { areas: [100, 105, 110], rooms: [2, 3, 4], ages: [7, 8, 9], house: 1 },
          state: {},
          submitted: false,
        },
      ]),
    )
    render(() => (
      <Sequence id="IA1M-session-1-preparation">
        <FeatureVector data={randomFeatureVector} />
      </Sequence>
    ))
    await waitFor(() => screen.getByText('105'))
    screen.getByText(/Write house 2 as/)
  })
})

// Answers to these are graded by SymAPI, whose contract only core's tests record:
// these tests check the question, and the grading is tried on the dev server.
describe('PriceEstimate', () => {
  test('shows the prices and the house', async () => {
    render(() => <PriceEstimate id="price" prices={[2800, 12000, -900]} house={[110, 4, 25]} />)
    await waitFor(() => screen.getByText(/vec\{p\}=.*2\\,800.*12\\,000.*-900/))
    screen.getByText(/vec\{x\}=.*110.*4.*25/)
  })
})
