import { SessionPage, sessionRoute } from '../sessions.meta'
import Page from './_content.mdx'

export const route = sessionRoute('03-diff')

export default () => (
  <SessionPage link="03-diff">
    <Page />
  </SessionPage>
)
