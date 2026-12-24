import { describe, expect, test } from 'bun:test'
import { findLineAt, findScrollTop } from './scrollToLine'

describe("the place of VS Code's preview, as the editor scrolls", () => {
  const blocks = [
    { line: 3, top: 100 },
    { line: 5, top: 200 },
    { line: 10, top: 700 },
  ]
  const end = { line: 21, top: 1800 }

  test("is a block's top when the editor starts at its line", () => {
    expect(findScrollTop(blocks, 5, end)).toBe(200)
  })

  test('moves on between two blocks, through what has no line, such as an exercise', () => {
    expect(findScrollTop(blocks, 7.5, end)).toBe(450)
  })

  test('is the top of the page before the first block, and its bottom at the end of the source', () => {
    expect(findScrollTop(blocks, 1, end)).toBe(0)
    expect(findScrollTop(blocks, 21, end)).toBe(1800)
  })

  test('takes the first of blocks on the same line, a list before its first item', () => {
    expect(
      findScrollTop(
        [
          { line: 4, top: 300 },
          { line: 4, top: 310 },
        ],
        4,
        end,
      ),
    ).toBe(300)
  })

  test('leaves out a block far down the page for its line, without the blocks after it', () => {
    const moved = [
      { line: 3, top: 100 },
      { line: 4, top: 1500 },
      { line: 5, top: 200 },
      { line: 10, top: 700 },
    ]
    expect(findScrollTop(moved, 5, end)).toBe(200)
    expect(findScrollTop(moved, 7.5, end)).toBe(450)
  })
})

describe('the line of the editor, as the preview scrolls', () => {
  const blocks = [
    { line: 3, top: 100 },
    { line: 5, top: 200 },
    { line: 10, top: 700 },
  ]
  const end = { line: 21, top: 1800 }

  test("is a block's line when the page starts at its top", () => {
    expect(findLineAt(blocks, 200, end)).toBe(5)
  })

  test('moves on between two blocks, a whole line at a time', () => {
    expect(findLineAt(blocks, 450, end)).toBe(7)
  })

  test('is the first line at the top of the page, and the last at its bottom', () => {
    expect(findLineAt(blocks, 0, end)).toBe(1)
    expect(findLineAt(blocks, 1800, end)).toBe(20)
  })

  test('comes back to the line the preview scrolled to', () => {
    for (const line of [3, 4, 8, 15])
      expect(findLineAt(blocks, findScrollTop(blocks, line, end), end)).toBe(line)
  })
})
