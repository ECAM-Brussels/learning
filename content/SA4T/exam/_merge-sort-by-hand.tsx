import { Highlight } from '@learning/components'
import { defineQuestion } from '@learning/core'
import { dedent } from 'es-toolkit/string'
import { ByHand } from './_by-hand'
import { seeded } from './_seeded'

const MERGE_SORT = dedent /* python */ `
  def merge_sort(nums):
      if len(nums) <= 1:
          return nums
      mid = len(nums) // 2
      left = merge_sort(nums[:mid])
      right = merge_sort(nums[mid:])
      print(left, right)
      return merge(left, right)
`

/** The pairs of sorted halves merge_sort prints, in the order of its calls: left subtree, right subtree, then itself. */
export function mergePrints(nums: number[]): string[] {
  if (nums.length <= 1) return []
  const mid = nums.length >> 1
  const left = nums.slice(0, mid)
  const right = nums.slice(mid)
  return [
    ...mergePrints(left),
    ...mergePrints(right),
    `[${left.toSorted((a, b) => a - b).join(', ')}] [${right.toSorted((a, b) => a - b).join(', ')}]`,
  ]
}

export const mergeSortByHand = defineQuestion('algorithms/exam/merge-sort', {
  skill: 'algorithms/merge-sort',
  step: ByHand,
  ...seeded(
    (random) => ({
      nums: random.shuffle(Array.from({ length: 20 }, (_, i) => i + 1)).slice(0, random.int(6, 9)),
      line: random.int(2, 4),
    }),
    (data) => {
      const prints = mergePrints(data.nums)
      const index = Math.min(data.line, prints.length) - 1
      return {
        prompt: () => (
          <>
            <Highlight
              lang="python"
              code={dedent /* python */ `
                ${MERGE_SORT}

                merge_sort([${data.nums.join(', ')}])
              `}
            />
            <p>
              <code>merge</code> merges two sorted lists, as in session 1. What is line {index + 1}{' '}
              printed by this code, the two halves about to be merged?
            </p>
          </>
        ),
        answer: prints[index]!,
        mode: 'numbers' as const,
        example: '[2, 5] [1, 3, 4]',
      }
    },
  ),
})
