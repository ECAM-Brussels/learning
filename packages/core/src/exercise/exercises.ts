import { db, tables } from '@learning/db'
import { and, eq, sql } from 'drizzle-orm'
import 'server-only'

/**
 * One row per exercise a student opened, summing up its steps:
 * failed if any step failed, unfinished if any is unanswered.
 * A step's row is created when it appears and never touched again, so `lastActive` is when its last step appeared.
 */
export const exercise = db
  .select({
    userEmail: tables.steps.userEmail,
    url: tables.steps.url,
    sequenceId: tables.steps.sequenceId,
    sequencePosition: tables.steps.sequencePosition,
    correct: sql<boolean | null>`
      case
        when bool_or(${tables.steps.correct} = false) then false
        when bool_or(${tables.steps.correct} is null) then null
        else true
      end
    `.as('correct'),
    submitted: sql<boolean>`bool_or(${tables.steps.submitted})`.as('submitted'),
    lastActive: sql<Date>`max(${tables.steps.created})`
      .mapWith(tables.steps.created)
      .as('last_active'),
  })
  .from(tables.steps)
  .where(and(eq(tables.steps.deleted, false)))
  .groupBy(
    tables.steps.userEmail,
    tables.steps.url,
    tables.steps.sequenceId,
    tables.steps.sequencePosition,
  )
  .as('exercise')
