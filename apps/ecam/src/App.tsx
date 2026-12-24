import { Layout } from './Layout'
import './reloadAfterDeploy'
import { Router } from './router'
import './sourceLines'
import './style.css'

export default function App() {
  return <Router children={Layout} />
}
