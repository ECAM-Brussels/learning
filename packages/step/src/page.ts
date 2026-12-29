import { listPageImports, listStepFences } from '@learning/mdx/fence'

/**
 * The `step` blocks of an MDX page as the `.step` file they make together, with the page's imports,
 * which they read, every other character a space:
 * each mistake and each line of the compiled code keeps its place in the page.
 * A block's fence, ```` ```step SineDerivative ````, stands for its `step` line (`parseLines`).
 */
export function readPageSteps(page: string) {
  let steps = page.replaceAll(/[^\n]/g, ' ')
  const blocks = listStepFences(page).filter(({ nested }) => !nested)
  // A page without blocks has no steps, whatever it imports.
  const kept = blocks.length === 0 ? [] : [...listPageImports(page), ...blocks]
  for (const { start, end } of kept)
    steps = steps.slice(0, start) + page.slice(start, end) + steps.slice(end)
  return steps
}
