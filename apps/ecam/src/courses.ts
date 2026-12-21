import pages from './pages.json'

export type Course = {
  /** Its folder in `content`, such as `MN1M`. */
  code: string
  url: string
  /** Its name without its code. */
  title: string
  banner?: string
}

const banners = import.meta.glob<string>('../../../content/*/banner.*', {
  eager: true,
  query: '?url',
  import: 'default',
})

const titles = new Map(
  Object.entries(pages).map(([url, page]) => [url, page.title.replace(/^[A-Z\d]+\s*:\s*/, '')]),
)

const findCode = (path: string) => /(?:^|\/)([A-Z][A-Z\d]+)(?:\/banner\.\w+)?$/.exec(path)?.[1]

const bannerByCode = new Map(
  Object.entries(banners).map(([file, banner]) => [findCode(file), banner]),
)

/**
 * Every course: the folders of `content` named in capitals, unlike `doc` and `skills`.
 * One with a banner shows before `pages.test.tsx` has listed its home page, by its code alone.
 */
export const courses: Course[] = [
  ...new Set([...titles.keys(), ...Object.keys(banners)].map(findCode)),
]
  .filter((code) => code !== undefined)
  .toSorted((a, b) => a.localeCompare(b, 'fr'))
  .map((code) => ({
    code,
    url: `/${code}`,
    title: titles.get(`/${code}`) ?? code,
    banner: bannerByCode.get(code),
  }))

const courseUrls = new Set(courses.map((course) => course.url))

/** Whether a page, such as `/MN1M/01-python`, belongs to a course, unlike the pages of `doc` and `skills`. */
export const isCoursePage = (url: string) => courseUrls.has(`/${url.split('/')[1]}`)
