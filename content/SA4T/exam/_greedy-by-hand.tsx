import { Highlight } from '@learning/components'
import { defineQuestion } from '@learning/core'
import { For } from 'solid-js'
import { ByHand } from './_by-hand'
import { seeded } from './_seeded'

/**
 * The number of bits Huffman's code takes for the whole text: each merge adds its weight once per letter below it,
 * which, unlike the code itself, doesn't depend on how ties are broken.
 */
export function huffmanBits(frequencies: number[]) {
  const queue = [...frequencies]
  let bits = 0
  while (queue.length > 1) {
    queue.sort((a, b) => a - b)
    const merged = queue.shift()! + queue.shift()!
    bits += merged
    queue.push(merged)
  }
  return bits
}

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F']

export const huffmanByHand = defineQuestion('algorithms/exam/huffman', {
  skill: 'algorithms/greedy/huffman',
  step: ByHand,
  ...seeded(
    (random) => ({
      frequencies: Array.from({ length: random.int(5, 7) }, () => random.int(1, 21)),
    }),
    (data) => ({
      prompt: (
        <>
          <p>A text contains these letters, as many times as shown:</p>
          <table class="my-4 border-collapse text-center">
            <tbody>
              <tr>
                <th class="border border-slate-300 px-3 py-1">Letter</th>
                <For each={data.frequencies}>
                  {(_, i) => <th class="border border-slate-300 px-3 py-1">{LETTERS[i()]}</th>}
                </For>
              </tr>
              <tr>
                <th class="border border-slate-300 px-3 py-1">Count</th>
                <For each={data.frequencies}>
                  {(count) => <td class="border border-slate-300 px-3 py-1">{count}</td>}
                </For>
              </tr>
            </tbody>
          </table>
          <p>Build Huffman's tree on paper. How many bits does its code take for the whole text?</p>
        </>
      ),
      answer: String(huffmanBits(data.frequencies)),
      mode: 'numbers' as const,
      example: '42',
    }),
  ),
})

export function heapPush(heap: number[], value: number) {
  heap.push(value)
  let i = heap.length - 1
  while (i > 0 && heap[(i - 1) >> 1]! > heap[i]!) {
    const parent = (i - 1) >> 1
    ;[heap[i], heap[parent]] = [heap[parent]!, heap[i]!]
    i = parent
  }
}

export function heapPop(heap: number[]) {
  const last = heap.pop()!
  if (heap.length === 0) return
  heap[0] = last
  let i = 0
  while (true) {
    const smallest = [2 * i + 1, 2 * i + 2]
      .filter((child) => child < heap.length)
      .reduce((best, child) => (heap[child]! < heap[best]! ? child : best), i)
    if (smallest === i) return
    ;[heap[i], heap[smallest]] = [heap[smallest]!, heap[i]!]
    i = smallest
  }
}

export function heapAfter(values: number[], pops: number) {
  const heap: number[] = []
  for (const value of values) heapPush(heap, value)
  for (let i = 0; i < pops; i++) heapPop(heap)
  return heap
}

export const heapByHand = defineQuestion('algorithms/exam/heap', {
  skill: 'algorithms/heap',
  step: ByHand,
  ...seeded(
    (random) => ({
      values: random
        .shuffle(Array.from({ length: 20 }, (_, i) => i + 1))
        .slice(0, random.int(6, 8)),
      pops: random.int(0, 3),
    }),
    (data) => ({
      prompt: (
        <>
          <Highlight
            lang="python"
            code={[
              'from heapq import heappop, heappush',
              '',
              'heap = []',
              `for x in [${data.values.join(', ')}]:`,
              '    heappush(heap, x)',
              ...Array.from({ length: data.pops }, () => 'heappop(heap)'),
              'print(heap)',
            ].join('\n')}
          />
          <p>What does this code print?</p>
        </>
      ),
      answer: heapAfter(data.values, data.pops).join(', '),
      mode: 'numbers' as const,
      example: '1, 2, 3',
    }),
  ),
})

type Activity = [start: number, end: number]

/** The activities greedy selects, earliest end first; ends are distinct, so the selection is unique. */
export function selectActivities(activities: Activity[]) {
  const selected: string[] = []
  let free = -Infinity
  for (const i of activities
    .map((_, i) => i)
    .sort((a, b) => activities[a]![1] - activities[b]![1])) {
    if (activities[i]![0] >= free) {
      selected.push(LETTERS[i]!)
      free = activities[i]![1]
    }
  }
  return selected
}

export const activitiesByHand = defineQuestion('algorithms/exam/activity-selection', {
  skill: 'algorithms/greedy/activity-selection',
  step: ByHand,
  ...seeded(
    (random) => {
      const ends = random.shuffle(Array.from({ length: 12 }, (_, i) => i + 3)).slice(0, 6)
      return {
        activities: ends.map((end): Activity => [Math.max(0, end - random.int(2, 6)), end]),
      }
    },
    (data) => ({
      prompt: (
        <>
          <p>
            Each activity takes the room from its start to its end, and the next may start when it
            ends. Greedy selects as many activities as possible, earliest end first: which does it
            select?
          </p>
          <table class="my-4 border-collapse text-center">
            <tbody>
              <tr>
                <th class="border border-slate-300 px-3 py-1">Activity</th>
                <For each={data.activities}>
                  {(_, i) => <th class="border border-slate-300 px-3 py-1">{LETTERS[i()]}</th>}
                </For>
              </tr>
              <For each={['Start', 'End']}>
                {(row, r) => (
                  <tr>
                    <th class="border border-slate-300 px-3 py-1">{row}</th>
                    <For each={data.activities}>
                      {(activity) => (
                        <td class="border border-slate-300 px-3 py-1">{activity[r()]}</td>
                      )}
                    </For>
                  </tr>
                )}
              </For>
            </tbody>
          </table>
        </>
      ),
      answer: selectActivities(data.activities).join(', '),
      mode: 'set' as const,
      example: 'A, C, F',
    }),
  ),
})
