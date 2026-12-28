import { listStepFences } from '@learning/mdx/fence'

/**
 * The `step` blocks of an MDX page as the `.step` file they make together, every other character a space:
 * each mistake and each line of the compiled code keeps its place in the page.
 * A block's fence, ```` ```step SineDerivative ````, stands for its `step` line (`parseLines`).
 */
export function readPageSteps(page: string) {
  let steps = page.replaceAll(/[^\n]/g, ' ')
  for (const { start, end, nested } of listStepFences(page))
    if (!nested) steps = steps.slice(0, start) + page.slice(start, end) + steps.slice(end)
  return steps
}
