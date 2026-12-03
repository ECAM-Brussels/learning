import { SessionPage, sessionRoute } from '../sessions.meta'
import Page from './_content.mdx'

export const route = sessionRoute('06-integration')

export default () => (
  <SessionPage link="06-integration">
    <Page />
  </SessionPage>
)
