import { defineView, domains } from '@learning/skills'
import { cleanup, configure, fireEvent, render, screen, waitFor } from '@solidjs/testing-library'
import { expect, mock, setDefaultTimeout, test } from 'bun:test'

// Laying out the first graph can take over a second, the default, on a busy machine such as CI's.
configure({ asyncUtilTimeout: 10_000 })
setDefaultTimeout(30_000)

await mock.module('@solidjs/router', () => ({
  useLocation: () => ({ pathname: '/course/page' }),
}))

const { Meta } = await import('./Meta')
const { SkillConnections, SkillDomains, SkillMap } = await import('./SkillMap')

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

test('a skill expands and collapses its subgraph', async () => {
  const view = defineView({ skills: ['algebra/factoring'] })
  render(() => (
    <Meta href="/" title="Test" lang="en">
      <SkillMap view={view} href={(id) => `/skills/${id}`} />
    </Meta>
  ))
  const inside = () => document.querySelector('a[href="/skills/algebra/factoring/common-factor"]')
  fireEvent.click(await screen.findByRole('button', { name: 'Expand Factoring a polynomial' }))
  await waitFor(() => expect(inside() !== null).toBe(true))
  fireEvent.click(screen.getByRole('button', { name: 'Collapse Factoring a polynomial' }))
  await waitFor(() => expect(inside() === null).toBe(true))
})

test('each domain has a card, with its number of skills', async () => {
  const { container } = render(() => (
    <Meta href="/" title="Test" lang="en">
      <SkillDomains href={(id) => `/skills/${id}`} />
    </Meta>
  ))
  await waitFor(() =>
    expect(container.querySelectorAll('svg[role="group"]').length).toBe(domains.length),
  )
  for (const { id, label, view } of domains) {
    const card = container.querySelector(`a[href="/skills/${id}"]`)
    expect(card?.textContent).toContain(label.en)
    expect(card?.textContent).toContain(`${view.size} skill${view.size > 1 ? 's' : ''}`)
  }
})

test('a spinner holds the place of the skill map until it is drawn', async () => {
  render(() => (
    <Meta href="/" title="Test" lang="en">
      <SkillMap
        view={defineView({ skills: ['algebra/factoring'] })}
        href={(id) => `/skills/${id}`}
      />
    </Meta>
  ))
  expect(screen.getByRole('status', { name: 'Loading' })).toBeTruthy()
  await screen.findByRole('group', { name: 'Skill graph' })
  expect(screen.queryByRole('status')).toBeNull()
})

test("a skill's connections link to its prerequisites and to the skills that need it", async () => {
  const { container } = render(() => (
    <Meta href="/" title="Test" lang="en">
      <SkillConnections id="algebra/factoring" href={(id) => `/skills/${id}`} />
    </Meta>
  ))
  await screen.findByRole('group', { name: 'Skill graph' })
  const links = Array.from(container.querySelectorAll<HTMLAnchorElement>('a'), (a) =>
    a.getAttribute('href'),
  )
  expect(links.toSorted()).toEqual(['/skills/algebra/expanding', '/skills/algebra/factoring'])
  cleanup()
  const { container: identities } = render(() => (
    <Meta href="/" title="Test" lang="en">
      <SkillConnections id="algebra/remarkable-identities" href={(id) => `/skills/${id}`} />
    </Meta>
  ))
  await waitFor(() => expect(identities.querySelectorAll('a').length).toBe(4))
})
