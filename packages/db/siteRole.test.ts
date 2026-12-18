import { PGlite } from '@electric-sql/pglite'
import { beforeAll, describe, expect, test } from 'bun:test'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'
import { siteRoleSql } from './siteRole'
import { migrationsFolder } from './testing'

const url = "postgres://site:it's%40secret@postgres:5432/learning"
const client = new PGlite()

beforeAll(async () => {
  await migrate(drizzle({ client }), { migrationsFolder })
  await client.exec(siteRoleSql(url))
}, 30_000)

/** Runs a statement as the site does. */
async function asSite(statement: string) {
  await client.exec('set role site')
  try {
    return (await client.query(statement)).rows
  } finally {
    await client.exec('reset role')
  }
}

describe('the site', () => {
  test('reads and writes rows', async () => {
    await asSite(`insert into "user" (id, name, email) values ('a', 'Alice', 'a@example.com')`)
    await asSite(`update "user" set name = 'Alix' where id = 'a'`)
    expect(await asSite(`select name from "user"`)).toEqual([{ name: 'Alix' }])
    await asSite(`delete from "user"`)
    expect(await asSite(`select name from "user"`)).toEqual([])
  })

  test.each([
    ['drop a table', 'drop table steps'],
    ['empty a table at once', 'truncate steps'],
    ['create a table', 'create table other (id int)'],
    ['create a role', 'create role other'],
    ['run a program on the database server', `copy steps to program 'true'`],
    ['read the files of the database server', `select pg_read_file('postgresql.conf')`],
    ['read the passwords of the roles', 'select * from pg_authid'],
    ['change the migrations applied', 'delete from drizzle.__drizzle_migrations'],
  ])("can't %s", async (_, statement) => {
    const error = await asSite(statement).then(
      () => undefined,
      (error: unknown) => (error as Error).message,
    )
    expect(error).toMatch(/permission denied|must be owner/)
  })
})

test('each deployment gives the site the tables added since', async () => {
  await client.exec('create table added (id int)')
  await client.exec(siteRoleSql(url))
  expect(await asSite('select * from added')).toEqual([])
})

test('the role that migrates is refused, rather than losing its rights', () => {
  return expect(
    client.exec(siteRoleSql('postgres://postgres:secret@postgres/learning')),
  ).rejects.toThrow('give the site its own')
})

test('an address without a password is refused', () => {
  expect(() => siteRoleSql('postgres://site@postgres/learning')).toThrow('a user and a password')
})
