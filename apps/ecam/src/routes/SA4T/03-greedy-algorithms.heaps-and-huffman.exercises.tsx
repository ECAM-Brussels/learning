import { Sequence, tex } from '@learning/core'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'
import { PythonCode } from '@learning/exercises/python/Code'
import { dedent } from 'es-toolkit/string'
import { For } from 'solid-js'

export const HeapSwaps = () => (
  <MultipleChoice
    id="greedy-heap-swaps"
    prompt={<p>At most, how many swaps does a push take in a min heap of 1000 elements?</p>}
    choices={{ A: '1', B: 'About 10', C: 'About 500', D: '999' }}
    answer={'B'}
  />
)

// A common deadline halfway makes half the jobs search through half the slots,
// far beyond the 10 seconds a run may last, whereas a heap takes a fraction of a second.
const JOBS_HEAP_MODEL = dedent /* python */ `
  from heapq import heappop, heappush
  def job_sequencing(deadlines, profits):
      heap = []
      for d, p in sorted(zip(deadlines, profits)):
          heappush(heap, p)
          if len(heap) > d:
              heappop(heap)
      return sum(heap)
`

const MANY_JOBS = '[50_000] * 100_000, [i * 7919 % 100_003 for i in range(100_000)]'

export const JobsWithHeap = () => (
  <PythonCode
    id="greedy-jobs-heap"
    prompt={
      <>
        <p>
          <strong>Job sequencing, faster.</strong> Write{' '}
          <code>job_sequencing(deadlines, profits)</code> again, in {tex`O(n \log n)`}: take the
          jobs by increasing deadline, and keep the profits of the jobs chosen so far in a min heap.
          When a job doesn't fit before its deadline, the least profitable job chosen so far is
          dropped, at the top of the heap.
        </p>
        <p>
          <strong>Example</strong>:{' '}
          <code>job_sequencing([2, 1, 2, 1, 3], [100, 19, 27, 25, 15])</code> is still 142.
        </p>
      </>
    }
    initialCode={dedent /* python */ `
      from heapq import heappop, heappush
      def job_sequencing(deadlines, profits):
          pass
    `}
    tests={(expect) => ({
      'job_sequencing is correct': expect.function('job_sequencing').toBehaveLike(JOBS_HEAP_MODEL, [
        [
          [2, 1, 2, 1, 3],
          [100, 19, 27, 25, 15],
        ],
        [[], []],
        [[5], [10]],
        [
          [4, 1, 1, 1],
          [20, 10, 40, 30],
        ],
        [
          [3, 1, 2, 4, 2, 3, 1, 5, 4, 2],
          [35, 30, 25, 20, 15, 12, 10, 8, 5, 3],
        ],
      ]),
      'Fast enough on 100 000 jobs (does it use a heap?)': expect
        .function('job_sequencing')
        .toBehaveLike(JOBS_HEAP_MODEL, [MANY_JOBS]),
    })}
  />
)

export const PrefixCode = () => (
  <MultipleChoice
    id="greedy-prefix-code"
    prompt={<p>Which of these codes is a prefix code, where no code is the start of another?</p>}
    choices={{
      A: <code>a = 0, b = 01, c = 11</code>,
      B: <code>a = 0, b = 10, c = 11</code>,
      C: <code>a = 1, b = 10, c = 0</code>,
      D: <code>a = 00, b = 0, c = 1</code>,
    }}
    answer={'B'}
  />
)

export const HuffmanEncode = () => (
  <MultipleChoice
    id="greedy-huffman-encode"
    prompt={
      <p>
        With the code of <code>abracadabra</code>, <code>a = 0</code>, <code>c = 100</code>,{' '}
        <code>d = 101</code>, <code>b = 110</code> and <code>r = 111</code>, how is <code>cab</code>{' '}
        written?
      </p>
    }
    choices={{
      A: <code>1001100</code>,
      B: <code>1000110</code>,
      C: <code>0100110</code>,
      D: <code>100110</code>,
    }}
    answer={'B'}
  />
)

export const HuffmanDecode = () => (
  <MultipleChoice
    id="greedy-huffman-decode"
    prompt={
      <p>
        With the same code, which word is <code>1100111101</code>?
      </p>
    }
    choices={{ A: 'brad', B: 'bard', C: 'abra', D: 'drab' }}
    answer={'B'}
  />
)

export const HuffmanMississippi = () => (
  <MultipleChoice
    id="greedy-huffman-mississippi"
    prompt={
      <p>
        On paper, build Huffman's tree for <code>mississippi</code>. How many bits does the text
        take with its code?
      </p>
    }
    choices={{ A: '11', B: '18', C: '21', D: '22' }}
    answer={'C'}
  />
)

export const HuffmanFrequencies = () => (
  <MultipleChoice
    id="greedy-huffman-frequencies"
    prompt={
      <>
        <p>On paper, build Huffman's tree for a text of 20 letters, with these frequencies:</p>
        <table class="mx-auto">
          <tbody>
            <tr>
              <th class="px-3">Letter</th>
              <For each={['e', 't', 'a', 'o', 'n']}>
                {(letter) => <td class="px-3">{letter}</td>}
              </For>
            </tr>
            <tr>
              <th class="px-3">Frequency</th>
              <For each={[8, 5, 3, 2, 2]}>{(frequency) => <td class="px-3">{frequency}</td>}</For>
            </tr>
          </tbody>
        </table>
        <p>How many bits does the text take with its code?</p>
      </>
    }
    choices={{ A: '40', B: '43', C: '47', D: '60' }}
    answer={'B'}
  />
)

/** The number of merges, then the time with and without a heap. */
export const HuffmanComplexity = () => (
  <Sequence id="greedy-huffman-complexity">
    <MultipleChoice
      prompt={
        <p>
          With {tex`n`} distinct letters, how many times does the <code>while</code> loop of{' '}
          <code>huffman</code> run?
        </p>
      }
      choices={{
        A: tex`\log_2 n`,
        B: tex`n - 1`,
        C: tex`n`,
        D: tex`2n`,
      }}
      answer={'B'}
    />
    <MultipleChoice
      prompt={
        <p>
          How does the running time of <code>huffman</code> grow with the number {tex`n`} of
          distinct letters, leaving out the counting of the letters?
        </p>
      }
      choices={{
        A: tex`O(n)`,
        B: tex`O(n \log n)`,
        C: tex`O(n^2)`,
        D: tex`O(2^n)`,
      }}
      answer={'B'}
    />
    <MultipleChoice
      prompt={
        <p>
          Without a heap, the "letters" are kept in an ordinary list, and the two least frequent are
          found by going through it. How does the running time grow then?
        </p>
      }
      choices={{
        A: tex`O(n)`,
        B: tex`O(n \log n)`,
        C: tex`O(n^2)`,
        D: tex`O(n^3)`,
      }}
      answer={'C'}
    />
  </Sequence>
)
