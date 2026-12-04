import { db } from '@learning/db'
import { query } from '@solidjs/router'
import { getRequestEvent } from '@solidjs/web'
import { asc, desc, eq } from 'drizzle-orm'
import { titlesOf } from '../pageSources'
import { ensurePermissions } from '../permissions'
import { exercise } from './exercises'

export type PageProgress = {
  url: string
  /** Absent when the page's title is not a literal string, or the page no longer exists. */
  title?: string
  course?: string
  lastActive: Date
  exercises: {
    sequenceId: string
    sequencePosition: number
    correct: boolean | null
    submitted: boolean
    lastActive: Date
  }[]
}

/** The logged-in user's exercises, by page, the page they worked on last first; null for a guest. */
export const getMyProgress = query(async (): Promise<PageProgress[] | null> => {
  'use server'
  const user = getRequestEvent()?.locals.user
  if (!user) return null
  await ensurePermissions(['exercise:readOwn'])
  const rows = await db
    .select({
      url: exercise.url,
      sequenceId: exercise.sequenceId,
      sequencePosition: exercise.sequencePosition,
      correct: exercise.correct,
      submitted: exercise.submitted,
      lastActive: exercise.lastActive,
    })
    .from(exercise)
    .where(eq(exercise.userEmail, user.email))
    .orderBy(desc(exercise.lastActive), asc(exercise.sequenceId), asc(exercise.sequencePosition))
  const pages = new Map<string, PageProgress>()
  for (const { url, ...row } of rows) {
    let page = pages.get(url)
    if (!page) {
      page = { url, lastActive: row.lastActive, exercises: [] }
      pages.set(url, page)
    }
    page.exercises.push(row)
  }
  return await Promise.all(
    [...pages.values()].map(async (page) => {
      const { page: title, course } = await titlesOf(page.url)
      return { ...page, title, course }
    }),
  )
}, 'getMyProgress')
