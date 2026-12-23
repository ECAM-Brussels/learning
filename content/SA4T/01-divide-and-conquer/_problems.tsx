import { Sequence, tex } from '@learning/core'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'
import { PythonCode } from '@learning/exercises/python/Code'
import { dedent } from 'es-toolkit/string'

const MAXIMUM_MODEL = dedent /* python */ `
  def maximum(nums):
      if len(nums) == 1:
          return nums[0]
      mid = len(nums) // 2
      return max(maximum(nums[:mid]), maximum(nums[mid:]))
`

// Recursion that peels off one number at a time goes past Python's 1000 nested calls
// on 10 000 numbers, whereas halving needs 14.
const LONG = '[i * 7919 % 10_007 for i in range(10_000)]'

/** The exercise, then its complexity. */
export const Maximum = () => (
  <Sequence id="dc-maximum">
    <PythonCode
      skill="algorithms/divide-and-conquer/design"
      prompt={() => (
        <>
          <p>
            Write <code>maximum(nums)</code>, the largest number of the non-empty list{' '}
            <code>nums</code>, by divide and conquer.
          </p>
          <p>
            <strong>Example</strong>: <code>maximum([3, 8, 1, 5])</code> is 8.
          </p>
        </>
      )}
      initialCode={dedent /* python */ `
        def maximum(nums):
            pass
      `}
      tests={(expect) => ({
        '`maximum` calls itself': expect.code.toCall('maximum'),
        'The example': expect
          .function('maximum')
          .toBehaveLike(MAXIMUM_MODEL, ['maximum([3, 8, 1, 5])']),
        'A single number': expect.function('maximum').toBehaveLike(MAXIMUM_MODEL, ['maximum([7])']),
        'Negative numbers and odd lengths': expect
          .function('maximum')
          .toBehaveLike(MAXIMUM_MODEL, [
            'maximum([-4, -2, -9])',
            'maximum([5, 3, 8, 8, 2, 7, 1, 0, 6])',
          ]),
        'A list of 10 000 numbers': expect
          .function('maximum')
          .toBehaveLike(MAXIMUM_MODEL, [`maximum(${LONG})`]),
      })}
      solution={{
        code: dedent /* python */ `
          def maximum(nums):
              if len(nums) == 1:
                  return nums[0]
              left = maximum(nums[: len(nums) // 2])
              right = maximum(nums[len(nums) // 2 :])
              return left if left > right else right
        `,
      }}
    />
    <MultipleChoice
      skill="algorithms/complexity/divide-and-conquer"
      prompt={() => (
        <p>
          How does the running time of <code>maximum</code> grow with the number {tex`n`} of
          numbers, neglecting the copies made by the slices?
        </p>
      )}
      choices={{
        A: () => tex`O(\log n)`,
        B: () => tex`O(n)`,
        C: () => tex`O(n \log n)`,
        D: () => tex`O(n^2)`,
      }}
      answer={'B'}
    />
  </Sequence>
)

const CONTAINS_MODEL = dedent /* python */ `
  def contains(nums, x):
      if not nums:
          return False
      mid = len(nums) // 2
      if nums[mid] == x:
          return True
      if nums[mid] < x:
          return contains(nums[mid + 1:], x)
      return contains(nums[:mid], x)
`

/** The exercise, then its complexity. */
export const BinarySearch = () => (
  <Sequence id="dc-binary-search">
    <PythonCode
      skill="algorithms/divide-and-conquer/binary-search"
      prompt={() => (
        <>
          <p>
            <code>nums</code> is sorted in increasing order. Write <code>contains(nums, x)</code>,
            which tells whether <code>x</code> is in <code>nums</code>, by divide and conquer.
          </p>
          <p>
            <strong>Example</strong>: <code>contains([1, 3, 4, 8, 9], 8)</code> is <code>True</code>
            , and <code>contains([1, 3, 4, 8, 9], 5)</code> is <code>False</code>.
          </p>
        </>
      )}
      initialCode={dedent /* python */ `
        def contains(nums, x):
            pass
      `}
      tests={(expect) => ({
        '`contains` calls itself': expect.code.toCall('contains'),
        'The examples': expect
          .function('contains')
          .toBehaveLike(CONTAINS_MODEL, [
            'contains([1, 3, 4, 8, 9], 8)',
            'contains([1, 3, 4, 8, 9], 5)',
          ]),
        'An empty list': expect
          .function('contains')
          .toBehaveLike(CONTAINS_MODEL, ['contains([], 3)']),
        'The first and the last': expect
          .function('contains')
          .toBehaveLike(CONTAINS_MODEL, [
            'contains([2, 4, 6, 8, 10, 12], 2)',
            'contains([2, 4, 6, 8, 10, 12], 12)',
            'contains([2, 4, 6, 8, 10, 12], 13)',
            'contains([2, 4, 6, 8, 10, 12], 1)',
          ]),
        'A list of 10 000 numbers': expect
          .function('contains')
          .toBehaveLike(CONTAINS_MODEL, [
            'contains(list(range(0, 20_000, 2)), 13_578)',
            'contains(list(range(0, 20_000, 2)), 13_579)',
          ]),
      })}
      solution={{
        code: dedent /* python */ `
          def contains(nums, x, low=0, high=None):
              if high is None:
                  high = len(nums)
              if low >= high:
                  return False
              mid = (low + high) // 2
              if nums[mid] == x:
                  return True
              if nums[mid] < x:
                  return contains(nums, x, mid + 1, high)
              return contains(nums, x, low, mid)
        `,
      }}
    />
    <MultipleChoice
      skill="algorithms/complexity/divide-and-conquer"
      prompt={() => (
        <p>
          How does the running time of <code>contains</code> grow with the number {tex`n`} of
          numbers, in the worst case, neglecting the copies made by the slices?
        </p>
      )}
      choices={{
        A: () => tex`O(1)`,
        B: () => tex`O(\log n)`,
        C: () => tex`O(n)`,
        D: () => tex`O(n \log n)`,
      }}
      answer={'B'}
    />
  </Sequence>
)

const POWER_MODEL = dedent /* python */ `
  def power(x, n):
      if n == 0:
          return 1
      half = power(x, n // 2)
      if n % 2 == 0:
          return half * half
      return half * half * x
`

/** The exercise, its complexity, then the same with two recursive calls. */
export const Power = () => (
  <Sequence id="dc-power">
    <PythonCode
      skill="algorithms/divide-and-conquer/design"
      prompt={() => (
        <>
          <p>
            Write <code>power(x, n)</code>, {tex`x^n`} for an integer {tex`n \geq 0`}, without{' '}
            <code>**</code> or <code>pow</code>, by divide and conquer.
          </p>
          <p>
            <strong>Example</strong>: <code>power(3, 4)</code> is 81, and <code>power(2, 5)</code>{' '}
            is 32.
          </p>
        </>
      )}
      initialCode={dedent /* python */ `
        def power(x, n):
            pass
      `}
      tests={(expect) => ({
        'Neither `**` nor `pow`': expect.code.not.toMatch(/\*\*|\bpow\b/),
        '`power` calls itself': expect.code.toCall('power'),
        'The examples': expect
          .function('power')
          .toBehaveLike(POWER_MODEL, ['power(3, 4)', 'power(2, 5)']),
        '`n = 0` and `n = 1`': expect
          .function('power')
          .toBehaveLike(POWER_MODEL, ['power(7, 0)', 'power(7, 1)']),
        'Odd and even exponents': expect
          .function('power')
          .toBehaveLike(POWER_MODEL, [
            'power(2, 10)',
            'power(3, 13)',
            'power(-2, 7)',
            'power(1.5, 6)',
          ]),
        'Fast enough on `n = 10**18`': expect
          .function('power')
          .toBehaveLike(POWER_MODEL, ['power(1, 10 ** 18)']),
      })}
      solution={{
        code: dedent /* python */ `
          def power(x, n):
              if n == 0:
                  return 1
              if n % 2 == 1:
                  return x * power(x, n - 1)
              half = power(x, n // 2)
              return half * half
        `,
      }}
    />
    <MultipleChoice
      skill="algorithms/complexity/divide-and-conquer"
      prompt={() => (
        <p>
          How does the running time of <code>power(x, n)</code> grow with {tex`n`}, counting each
          multiplication as constant time?
        </p>
      )}
      choices={{
        A: () => tex`O(\log n)`,
        B: () => tex`O(\sqrt n)`,
        C: () => tex`O(n)`,
        D: () => tex`O(n \log n)`,
      }}
      answer={'A'}
    />
    <MultipleChoice
      skill="algorithms/complexity/divide-and-conquer"
      prompt={() => (
        <p>
          Written <code>power(x, n // 2) * power(x, n // 2)</code> instead, with two calls, how does
          it grow?
        </p>
      )}
      choices={{
        A: () => tex`O(\log n)`,
        B: () => tex`O(\sqrt n)`,
        C: () => tex`O(n)`,
        D: () => tex`O(n \log n)`,
      }}
      answer={'C'}
    />
  </Sequence>
)

const INVERSIONS_MODEL = dedent /* python */ `
  def count_inversions(nums):
      return sort_and_count(nums)[1]

  def sort_and_count(nums):
      if len(nums) <= 1:
          return nums, 0
      mid = len(nums) // 2
      left, count_left = sort_and_count(nums[:mid])
      right, count_right = sort_and_count(nums[mid:])
      merged, count = [], count_left + count_right
      while left and right:
          if left[0] <= right[0]:
              merged.append(left.pop(0))
          else:
              merged.append(right.pop(0))
              count += len(left)
      return merged + left + right, count
`

/** The exercise, then its complexity, against comparing every pair. */
export const Inversions = () => (
  <Sequence id="dc-inversions">
    <PythonCode
      skill="algorithms/divide-and-conquer/design"
      prompt={() => (
        <>
          <p>
            An <strong>inversion</strong> of <code>nums</code> is a pair of positions {tex`i < j`}{' '}
            where <code>nums[i] &gt; nums[j]</code>. Write <code>count_inversions(nums)</code>, the
            number of inversions, in {tex`O(n \log n)`}.
          </p>
          <p>
            <strong>Example</strong>: <code>count_inversions([3, 1, 2])</code> is 2: 3 comes before
            1 and before 2.
          </p>
        </>
      )}
      initialCode={dedent /* python */ `
        def count_inversions(nums):
            pass
      `}
      tests={(expect) => ({
        'The example': expect
          .function('count_inversions')
          .toBehaveLike(INVERSIONS_MODEL, ['count_inversions([3, 1, 2])']),
        'Sorted, and in reverse': expect
          .function('count_inversions')
          .toBehaveLike(INVERSIONS_MODEL, [
            'count_inversions([1, 2, 3, 4, 5])',
            'count_inversions([5, 4, 3, 2, 1])',
          ]),
        'Empty, and a single number': expect
          .function('count_inversions')
          .toBehaveLike(INVERSIONS_MODEL, ['count_inversions([])', 'count_inversions([4])']),
        'Equal numbers are not inversions': expect
          .function('count_inversions')
          .toBehaveLike(INVERSIONS_MODEL, [
            'count_inversions([2, 2, 2])',
            'count_inversions([3, 1, 3, 1])',
          ]),
        'Longer lists': expect
          .function('count_inversions')
          .toBehaveLike(INVERSIONS_MODEL, [
            'count_inversions([5, 2, 4, 7, 1, 3, 2, 6])',
            'count_inversions([8, 1, 9, 3, 3, 7, 0, 2, 6, 5])',
          ]),
        'Fast enough on 30 000 numbers': expect
          .function('count_inversions')
          .toBehaveLike(INVERSIONS_MODEL, [
            'count_inversions([i * 7919 % 30_011 for i in range(30_000)])',
          ]),
      })}
      solution={{
        code: dedent /* python */ `
          def count_inversions(nums):
              return sort(nums)[1]

          def sort(nums):
              if len(nums) <= 1:
                  return list(nums), 0
              mid = len(nums) // 2
              left, inversions_left = sort(nums[:mid])
              right, inversions_right = sort(nums[mid:])
              merged, count = [], inversions_left + inversions_right
              i = j = 0
              while i < len(left) and j < len(right):
                  if left[i] <= right[j]:
                      merged.append(left[i])
                      i += 1
                  else:
                      merged.append(right[j])
                      j += 1
                      count += len(left) - i
              return merged + left[i:] + right[j:], count
        `,
      }}
    />
    <MultipleChoice
      skill="algorithms/complexity/iterative"
      prompt={() => (
        <p>
          Comparing every pair of positions also counts the inversions. How does its running time
          grow with the number {tex`n`} of numbers?
        </p>
      )}
      choices={{
        A: () => tex`O(n)`,
        B: () => tex`O(n \log n)`,
        C: () => tex`O(n^2)`,
        D: () => tex`O(2^n)`,
      }}
      answer={'C'}
    />
  </Sequence>
)
