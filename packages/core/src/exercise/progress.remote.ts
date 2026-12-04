import type { ExerciseStatus } from '@learning/components'
import { db } from '@learning/db'
import { query } from '@solidjs/router'
import { getRequestEvent } from '@solidjs/web'
import { eq } from 'drizzle-orm'
import { normalizeUrl, openPages } from '../pages'
import { ensurePermissions } from '../permissions'
import { exercise } from './exercises'

export type PageProgress = {
  url: string
  title: string
  course?: string
  /** When the user last worked on the page; absent if they never opened it. */
  lastActive?: Date
  exercises: {
    sequenceId: string
    sequencePosition: number
    /** A generated sequence, which counts as one exercise. */
    generated?: boolean
    status: ExerciseStatus
  }[]
}

type Row = { correct: boolean | null; submitted: boolean; lastActive: Date }

function statusOf(row: Row | undefined): ExerciseStatus {
  if (!row?.submitted) return 'todo'
  if (row.correct === null) return 'started'
  return row.correct ? 'correct' : 'incorrect'
}

/**
 * The logged-in user's progress on every published exercise, by page, as the app lists them (`pages.json`):
 * answers to exercises that are no longer on their page, or not yet published, are left out.
 * A generated sequence has no end: it counts as one exercise, as its last answer went.
 * `course`, such as `/MN1M`, keeps only the pages under it.
 * Null for a guest.
 */
export const getMyProgress = query(async (course?: string): Promise<PageProgress[] | null> => {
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
  const saved = Map.groupBy(rows, (row) => `${normalizeUrl(row.url)}\n${row.sequenceId}`)
  const pages = openPages().filter(
    ([url]) => course === undefined || `${url}/`.startsWith(`${normalizeUrl(course)}/`),
  )
  return pages.map(([url, page]) => {
    let lastActive: Date | undefined
    const exercises = page.sequences.flatMap((sequence) => {
      const answered = saved.get(`${url}\n${sequence.id}`) ?? []
      const counted = answered.filter(
        (row) => sequence.generated || row.sequencePosition < sequence.exercises,
      )
      for (const row of counted) {
        if (!lastActive || row.lastActive > lastActive) lastActive = row.lastActive
      }
      if (sequence.generated) {
        const last = counted
          .filter((row) => row.submitted)
          .toSorted((a, b) => b.sequencePosition - a.sequencePosition)[0]
        return [
          {
            sequenceId: sequence.id,
            sequencePosition: 0,
            generated: true as const,
            status: statusOf(last),
          },
        ]
      }
      return Array.from({ length: sequence.exercises }, (_, sequencePosition) => ({
        sequenceId: sequence.id,
        sequencePosition,
        status: statusOf(counted.find((row) => row.sequencePosition === sequencePosition)),
      }))
    })
    return { url, title: page.title, course: page.course, lastActive, exercises }
  })
}, 'getMyProgress')
