import { describe, expect, test } from 'bun:test'
import { findAddress } from './address'

describe('the page a file previews', () => {
  test("is the page's own address", () => {
    expect(findAddress('content/MN1M/limits.mdx')).toBe('/MN1M/limits')
    expect(findAddress('content/MN1M/index.mdx')).toBe('/MN1M')
    expect(findAddress('apps/ecam/src/routes/playground/index.tsx')).toBe('/playground')
  })

  test('is the page that imports it, for its exercises, its demo or its layout', () => {
    expect(findAddress('content/IA1M/matrices/exercises-2.exercises.tsx')).toBe(
      '/IA1M/matrices/exercises-2',
    )
    expect(findAddress('content/doc/steps/_demo.tsx')).toBe('/doc/steps')
    expect(findAddress('content/MN1M/_layout.tsx')).toBe('/MN1M')
  })

  test('is none for a file outside the pages, or an address that needs parameters', () => {
    expect(findAddress('packages/components/src/Page.tsx')).toBeUndefined()
    expect(findAddress('content/MN1M/banner.png')).toBeUndefined()
    expect(findAddress('apps/ecam/src/routes/students/[id].tsx')).toBeUndefined()
  })
})
