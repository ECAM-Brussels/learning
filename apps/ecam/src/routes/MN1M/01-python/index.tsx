import { SessionPage, sessionRoute } from '../sessions.meta'
import Page from './_content.mdx'

export const route = sessionRoute('01-python')

export default () => (
  <SessionPage link="01-python">
    <Page />
  </SessionPage>
)
