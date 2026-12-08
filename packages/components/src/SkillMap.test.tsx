import { defineView } from '@learning/skills'
import { render, screen } from '@solidjs/testing-library'
import { expect, mock, test } from 'bun:test'

await mock.module('@solidjs/router', () => ({
  useLocation: () => ({ pathname: '/course/page' }),
}))

const { Meta } = await import('./Meta')
const { SkillMap } = await import('./SkillMap')

test("the skill map is in the page's language", async () => {
  const view = defineView({ skills: ['algebra/factoring'] })
  const map = (lang?: 'en') => (
    <Meta href="/" title="Test" lang={lang}>
      <SkillMap view={view} href={(id) => `/skills/${id}`} />
    </Meta>
  )
  const { unmount } = render(() => map())
  expect(await screen.findByRole('button', { name: 'Déplier Factoriser un polynôme' })).toBeTruthy()
  unmount()
  render(() => map('en'))
  expect(await screen.findByRole('button', { name: 'Expand Factoring a polynomial' })).toBeTruthy()
})
