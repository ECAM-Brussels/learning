import { SessionPage, sessionRoute } from '../sessions.meta'
import Page from './_content.mdx'

export const route = sessionRoute('05-optimisation')

export default () => (
  <SessionPage link="05-optimisation">
    <Page />
  </SessionPage>
)
