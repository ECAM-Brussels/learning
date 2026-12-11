import { Layout } from './Layout'
import { Router } from './router'
import './style.css'

export default function App() {
  return <Router children={Layout} />
}
