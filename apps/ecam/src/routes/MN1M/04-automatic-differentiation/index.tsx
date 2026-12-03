import { SessionPage, sessionRoute } from '../sessions.meta'
import Page from './_content.mdx'

export const route = sessionRoute('04-automatic-differentiation')

export default () => (
  <SessionPage link="04-automatic-differentiation">
    <Page />
  </SessionPage>
)
