import { SessionPage, sessionRoute } from '../sessions.meta'
import Page from './_content.mdx'

export const route = sessionRoute('02-plots')

export default () => (
  <SessionPage link="02-plots">
    <Page />
  </SessionPage>
)
