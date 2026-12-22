import {
  boolean,
  index,
  integer,
  jsonb,
  real,
  snakeCase,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core'
import { sql } from 'drizzle-orm/sql/sql'
import { user } from './auth'
export * from './auth'

export const steps = snakeCase.table(
  'steps',
  {
    id: uuid().defaultRandom().primaryKey(),
    userEmail: text()
      .notNull()
      .references(() => user.email),
    url: text().notNull(),
    sequenceId: text().notNull(),
    sequencePosition: integer().notNull().default(0),
    position: integer().notNull().default(0),

    /** The step's name, such as `math/algebra/factor`, in answers saved before `skill`: kept, but no longer written. */
    name: text(),
    /** The id of the skill practised, in `@learning/skills`. */
    skill: text(),
    /** The name the step that saved it gives itself (`name`), such as `math/algebra/Factor`: an answer under another name is to another exercise. */
    stepName: text(),
    /** The version of the step that saved it (`migrations`): null before versions were, which reads as 1. */
    version: integer(),
    data: jsonb().$type<Record<string, unknown>>().notNull(),
    state: jsonb().$type<Record<string, unknown>>().notNull(),
    submitted: boolean().notNull().default(false),
    correct: boolean(),

    created: timestamp().defaultNow().notNull(),
    deleted: boolean().notNull().default(false),
  },
  (table) => [
    uniqueIndex('steps_active_unique')
      .on(table.userEmail, table.url, table.sequenceId, table.sequencePosition, table.position)
      .where(sql`${table.deleted} = false`),
    index('steps_skill').on(table.skill, table.userEmail),
  ],
)

/** A time a deck was presented and drawn on, such as one group's lecture. */
export const annotationSessions = snakeCase.table(
  'annotation_sessions',
  {
    id: uuid().defaultRandom().primaryKey(),
    url: text().notNull(),
    /** The deck's `id` on its page, `''` without one. */
    deck: text().notNull(),
    name: text().notNull(),
    createdBy: text()
      .notNull()
      .references(() => user.email),
    created: timestamp().defaultNow().notNull(),
    /** Who presents the session while it is live, which students follow; null once it has ended. */
    presenter: text().references(() => user.email),
    /** The presenter's slide: `{ h, v, f }` as reveal.js gives it. */
    slide: jsonb(),
  },
  (table) => [index('annotation_sessions_deck').on(table.url, table.deck)],
)

export const strokes = snakeCase.table(
  'strokes',
  {
    /** Chosen by the browser that draws it, so that undo can refer to it before it is saved. */
    id: uuid().primaryKey(),
    sessionId: uuid()
      .notNull()
      .references(() => annotationSessions.id, { onDelete: 'cascade' }),
    /** The slide's reveal.js indices, `h.v`. */
    slide: text().notNull(),
    userEmail: text()
      .notNull()
      .references(() => user.email),
    tool: text().notNull(),
    color: text().notNull(),
    width: real().notNull(),
    /** `[x, y, pressure]` in the slide's coordinates, 1280 by 720. */
    points: jsonb().notNull(),
    created: timestamp().defaultNow().notNull(),
    /** Erased or undone: kept, so that undo can bring it back. */
    deleted: boolean().notNull().default(false),
  },
  (table) => [index('strokes_session').on(table.sessionId)],
)

/** A regrade of every saved answer to a step, by one of its course's teachers, after its grading was fixed. */
export const regrades = snakeCase.table(
  'regrades',
  {
    id: uuid().defaultRandom().primaryKey(),
    url: text().notNull(),
    sequenceId: text().notNull(),
    /** Null in a generated sequence, where the same question is asked at different positions. */
    sequencePosition: integer(),
    position: integer().notNull(),
    teacherEmail: text()
      .notNull()
      .references(() => user.email),
    /** Each grade changed, `{ userEmail, sequencePosition, from, to }`: enough to undo it. */
    changes: jsonb().notNull(),
    created: timestamp().defaultNow().notNull(),
  },
  (table) => [index('regrades_step').on(table.url, table.sequenceId)],
)

/** A student's claim that an answer was graded wrongly, with the answer as it was graded. */
export const gradingReports = snakeCase.table(
  'grading_reports',
  {
    id: uuid().defaultRandom().primaryKey(),
    userEmail: text()
      .notNull()
      .references(() => user.email),
    url: text().notNull(),
    sequenceId: text().notNull(),
    sequencePosition: integer().notNull(),
    position: integer().notNull(),
    // A copy rather than a reference: resetting or resubmitting an exercise deletes its rows.
    stepName: text(),
    version: integer(),
    data: jsonb().$type<Record<string, unknown>>().notNull(),
    state: jsonb().$type<Record<string, unknown>>().notNull(),
    correct: boolean(),
    comment: text().notNull().default(''),
    status: text({ enum: ['open', 'regraded', 'rejected'] })
      .notNull()
      .default('open'),
    /** The teacher's answer to a rejected report. */
    reply: text(),
    /** The grade the regrade that closed the report gave. */
    regradedTo: boolean(),
    regradeId: uuid().references(() => regrades.id),
    resolvedBy: text().references(() => user.email),
    resolved: timestamp(),
    created: timestamp().defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('grading_reports_open_unique')
      .on(table.userEmail, table.url, table.sequenceId, table.sequencePosition, table.position)
      .where(sql`${table.status} = 'open'`),
    index('grading_reports_step').on(table.url, table.sequenceId, table.status),
  ],
)
