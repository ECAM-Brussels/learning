import { ComputeEngine, type MathJsonExpression } from '@cortex-js/compute-engine'
import { Boundary } from './Boundary'
import Dot from './Dot'

const ce = new ComputeEngine()

// Array.isArray narrows MathJSON's readonly lists to any[].
const isFunction = (json: MathJsonExpression): json is readonly [string, ...MathJsonExpression[]] =>
  Array.isArray(json)

function mathjsonToDot(expr: MathJsonExpression) {
  let nodeId = 0
  const nodes: string[] = []
  const edges: string[] = []
  function walk(node: MathJsonExpression, parentId: string | null = null) {
    const currentId = `n${nodeId++}`
    if (isFunction(node)) {
      const operator = node[0]
      nodes.push(`${currentId} [label="${operator}"]`)
      if (parentId !== null) {
        edges.push(`${parentId} -> ${currentId}`)
      }
      for (const child of node.slice(1)) walk(child, currentId)
    } else {
      nodes.push(`${currentId} [label="${typeof node === 'object' ? JSON.stringify(node) : node}"]`)
      if (parentId !== null) {
        edges.push(`${parentId} -> ${currentId}`)
      }
    }
    return currentId
  }
  walk(expr)
  return `
    digraph MathAST {
      node [shape=box];
      ${nodes.join('\n')}
      ${edges.join('\n')}
    }`
}

type Props = {
  class?: string
  expr: string | MathJsonExpression
}

export function SymbolicRepresentation(props: Props) {
  const dot = () =>
    mathjsonToDot(
      typeof props.expr === 'string' ? ce.parse(props.expr, { form: 'raw' }).json : props.expr,
    )
  return (
    <Boundary>
      <Dot class={props.class} value={dot()} />
    </Boundary>
  )
}
